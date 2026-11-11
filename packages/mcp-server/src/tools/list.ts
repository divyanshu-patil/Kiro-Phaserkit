// Read-only catalog tools: list_blocks and describe_block.

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  builtinRules,
  type BlockDef,
  type InteractionRule,
} from 'phaserkit';
import { gridSignature, platformerSignature } from 'phaserkit/testing';
import type { ServerContext } from '../context.js';
import { errorMessage, jsonResult, toolError } from './result.js';

export const LIST_BLOCKS_DESCRIPTION =
  'List every registered PhaserKit block with its id, tags, solid flag, element and effect kinds. Read-only.';

export const DESCRIBE_BLOCK_DESCRIPTION =
  'Describe one PhaserKit block: full definition, interaction rules involving it, and behavior signatures from the grid and platformer adapters. Read-only.';

function catalogEntry(def: BlockDef) {
  return {
    id: def.id,
    tags: def.tags,
    solid: def.solid,
    element: def.element ?? null,
    effects: def.effects.map((effect) => effect.kind),
  };
}

function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const table: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 0)
  );

  for (let y = 0; y < rows; y++) table[y][0] = y;
  for (let x = 0; x < cols; x++) table[0][x] = x;

  for (let y = 1; y < rows; y++) {
    for (let x = 1; x < cols; x++) {
      const cost = a[y - 1] === b[x - 1] ? 0 : 1;
      table[y][x] = Math.min(
        table[y - 1][x] + 1,
        table[y][x - 1] + 1,
        table[y - 1][x - 1] + cost
      );
    }
  }

  return table[a.length][b.length];
}

function closeMatches(id: string, ids: string[]): string[] {
  return ids
    .map((candidate) => ({ id: candidate, distance: distance(id, candidate) }))
    .sort((a, b) =>
      a.distance === b.distance
        ? a.id < b.id
          ? -1
          : 1
        : a.distance - b.distance
    )
    .slice(0, 3)
    .map((entry) => entry.id);
}

function rulesInvolving(def: BlockDef): InteractionRule[] {
  const ids = new Set<string>([def.id]);
  if (def.element) ids.add(def.element);

  return builtinRules.filter(
    (rule) =>
      ids.has(rule.trigger) || ids.has(rule.target) || ids.has(rule.result)
  );
}

export function registerCatalogTools(
  server: McpServer,
  context: ServerContext
): void {
  server.registerTool(
    'list_blocks',
    {
      title: 'List PhaserKit blocks',
      description: LIST_BLOCKS_DESCRIPTION,
      annotations: { readOnlyHint: true },
    },
    async () => {
      const blocks = context.registry
        .list()
        .slice()
        .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
        .map(catalogEntry);

      return jsonResult({ blocks });
    }
  );

  server.registerTool(
    'describe_block',
    {
      title: 'Describe a PhaserKit block',
      description: DESCRIBE_BLOCK_DESCRIPTION,
      inputSchema: { id: z.string().describe('Registered block id') },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const def = context.registry.get(id);
      if (!def) {
        const ids = context.registry.list().map((block) => block.id);
        const matches = closeMatches(id, ids);
        return toolError(
          matches.length > 0
            ? `Unknown block '${id}'. Did you mean: ${matches.join(', ')}?`
            : `Unknown block '${id}'.`,
          { closeMatches: matches, available: ids }
        );
      }

      try {
        return jsonResult({
          def,
          rules: rulesInvolving(def),
          signatures: {
            grid: gridSignature(def, context.registry),
            platformer: platformerSignature(def),
          },
        });
      } catch (error) {
        return toolError(
          `Could not derive behavior signatures for '${id}': ${errorMessage(error)}`
        );
      }
    }
  );
}
