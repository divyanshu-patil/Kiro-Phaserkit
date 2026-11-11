// End-to-end MCP tests using the official client and an in-memory transport.

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createRegistry, parseLevel, type BlockDef } from 'phaserkit';
import {
  SafeWriteError,
  writeBlockToDisk,
} from '../src/safe-write.js';
import { createPhaserKitServer } from '../src/server.js';
import { validateLevel } from '../src/tools/level.js';
import {
  fakeSlideBlock,
  outOfRangeParamBlock,
  signatureMismatchBlock,
  unknownEffectBlock,
} from '../../phaserkit/src/testing/fixtures/broken-blocks.js';

interface TestClient {
  client: Client;
  close: () => Promise<void>;
}

async function connect(options: Parameters<typeof createPhaserKitServer>[0] = {}): Promise<TestClient> {
  const server = createPhaserKitServer(options);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'phaserkit-test', version: '0.0.0' });

  await Promise.all([
    client.connect(clientTransport),
    server.connect(serverTransport),
  ]);

  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
    },
  };
}

interface DecodedResult {
  isError?: boolean;
  data: unknown;
}

async function callTool(
  client: Client,
  name: string,
  args: Record<string, unknown> = {}
): Promise<DecodedResult> {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as Array<{ type: string; text?: string }>;
  const text = content.find((item) => item.type === 'text')?.text;

  return {
    isError: result.isError === true,
    data: text ? JSON.parse(text) : undefined,
  };
}

function makeWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), 'phaserkit-mcp-'));
  const blocks = join(root, 'packages/phaserkit/src/blocks');
  mkdirSync(blocks, { recursive: true });
  writeFileSync(
    join(blocks, 'index.ts'),
    [
      "import type { BlockDef } from '../core/schema.js';",
      '',
      '// phaserkit:exports:end',
      '// phaserkit:imports:end',
      'export const builtins: BlockDef[] = [',
      '  // phaserkit:registry:end',
      '];',
      '',
    ].join('\n'),
    'utf8'
  );
  return root;
}

function snapshot(root: string): Record<string, string> {
  const files: Record<string, string> = {};

  function walk(directory: string): void {
    for (const entry of readdirSync(directory)) {
      const path = join(directory, entry);
      if (statSync(path).isDirectory()) {
        walk(path);
      } else {
        files[relative(root, path)] = readFileSync(path, 'utf8');
      }
    }
  }

  walk(root);
  return files;
}

const validDraft: BlockDef = {
  id: 'mud',
  tags: ['surface'],
  solid: true,
  element: 'ice',
  effects: [{ kind: 'slide', friction: 0.2 }],
};

describe('MCP server: skeleton', () => {
  it('registers eight tools with valid Kiro-safe names and descriptions', async () => {
    const { client, close } = await connect();

    try {
      const { tools } = await client.listTools();
      expect(tools.map((tool) => tool.name).sort()).toEqual([
        'check_block',
        'check_component',
        'describe_block',
        'describe_component',
        'list_blocks',
        'list_components',
        'validate_level',
        'write_block',
      ]);

      for (const tool of tools) {
        expect(tool.name).toMatch(/^[a-zA-Z][a-zA-Z0-9_]*$/);
        expect(tool.name.length).toBeLessThanOrEqual(64);
        expect(tool.description?.trim().length ?? 0).toBeGreaterThan(0);
        expect(tool.description?.length ?? 0).toBeLessThan(10_000);
      }
    } finally {
      await close();
    }
  });
});

describe('MCP server: catalog tools', () => {
  it('lists every registered block with catalog fields', async () => {
    const { client, close } = await connect();
    const registry = createRegistry();

    try {
      const result = await callTool(client, 'list_blocks');
      const blocks = (result.data as { blocks: Array<Record<string, unknown>> }).blocks;

      expect(blocks.map((block) => block.id).sort()).toEqual(
        registry.list().map((def) => def.id).sort()
      );

      const ice = blocks.find((block) => block.id === 'ice');
      expect(ice).toMatchObject({
        solid: true,
        element: 'ice',
        effects: ['slide'],
      });

      const wall = blocks.find((block) => block.id === 'wall');
      expect(wall).toMatchObject({ solid: true, element: null, effects: [] });
    } finally {
      await close();
    }
  });

  it('describes every listed block with signatures and rules', async () => {
    const { client, close } = await connect();

    try {
      const listed = await callTool(client, 'list_blocks');
      const ids = (
        listed.data as { blocks: Array<{ id: string }> }
      ).blocks.map((block) => block.id);

      for (const id of ids) {
        const described = await callTool(client, 'describe_block', { id });
        expect(described.isError, id).toBeFalsy();

        const data = described.data as {
          def: BlockDef;
          rules: Array<{ id: string }>;
          signatures: Record<string, unknown>;
        };

        expect(data.def.id).toBe(id);
        expect(data.signatures).toHaveProperty('grid');
        expect(data.signatures).toHaveProperty('platformer');
        expect(Array.isArray(data.rules)).toBe(true);
      }
    } finally {
      await close();
    }
  });

  it('suggests close matches for an unknown block', async () => {
    const { client, close } = await connect();

    try {
      const result = await callTool(client, 'describe_block', { id: 'ic' });
      const data = result.data as {
        error: string;
        details: { closeMatches: string[] };
      };

      expect(result.isError).toBe(true);
      expect(data.error).toContain('Unknown block');
      expect(data.details.closeMatches).toContain('ice');
    } finally {
      await close();
    }
  });
});

describe('MCP server: validate_level', () => {
  const registry = createRegistry();

  it('replays a grid solution that reaches the goal', async () => {
    const { client, close } = await connect();

    try {
      const result = await callTool(client, 'validate_level', {
        level: {
          version: 1,
          name: 'replay',
          mode: 'grid',
          tiles: ['..', '..'],
          spawn: { x: 0, y: 0 },
          goal: { x: 1, y: 0 },
          solution: 'R',
        },
      });

      const data = result.data as {
        valid: boolean;
        solutionReplay: { reachedGoal: boolean; moves: number };
      };

      expect(data.valid).toBe(true);
      expect(data.solutionReplay.reachedGoal).toBe(true);
      expect(data.solutionReplay.moves).toBe(1);
    } finally {
      await close();
    }
  });

  it('reports the parser error code and position for a bad level', async () => {
    const { client, close } = await connect();

    try {
      const result = await callTool(client, 'validate_level', {
        level: {
          version: 1,
          name: 'ragged',
          mode: 'grid',
          tiles: ['..', '...'],
          spawn: { x: 0, y: 0 },
          goal: { x: 1, y: 0 },
        },
      });

      const data = result.data as {
        valid: boolean;
        errors: Array<{ code: string; row?: number }>;
      };

      expect(data.valid).toBe(false);
      expect(data.errors[0].code).toBe('RAGGED_ROWS');
      expect(data.errors[0].row).toBe(1);
    } finally {
      await close();
    }
  });

  it('reports UNKNOWN_TILE with row and column', async () => {
    const { client, close } = await connect();

    try {
      const result = await callTool(client, 'validate_level', {
        level: {
          version: 1,
          name: 'unknown',
          mode: 'grid',
          tiles: ['..', '.?'],
          spawn: { x: 0, y: 0 },
          goal: { x: 1, y: 0 },
        },
      });

      const data = result.data as {
        valid: boolean;
        errors: Array<{ code: string; row?: number; col?: number }>;
      };

      expect(data.valid).toBe(false);
      expect(data.errors[0]).toMatchObject({
        code: 'UNKNOWN_TILE',
        row: 1,
        col: 1,
      });
    } finally {
      await close();
    }
  });

  it('runs bounded solvability when a grid level has no solution', async () => {
    const { client, close } = await connect();

    try {
      const reachable = await callTool(client, 'validate_level', {
        level: {
          version: 1,
          name: 'reachable',
          mode: 'grid',
          tiles: ['..', '..'],
          spawn: { x: 0, y: 0 },
          goal: { x: 1, y: 0 },
        },
      });
      expect(
        (reachable.data as { solvable: { solvable: unknown } }).solvable.solvable
      ).toBe(true);

      const unreachable = await callTool(client, 'validate_level', {
        level: {
          version: 1,
          name: 'unreachable',
          mode: 'grid',
          tiles: ['.#.', '###', '...'],
          spawn: { x: 0, y: 0 },
          goal: { x: 2, y: 2 },
        },
      });
      expect(
        (unreachable.data as { solvable: { solvable: unknown } }).solvable.solvable
      ).toBe(false);
    } finally {
      await close();
    }
  });

  it('validation agrees with parseLevel', () => {
    const corpus: unknown[] = [
      {
        version: 1,
        name: 'valid-grid',
        mode: 'grid',
        tiles: ['..', '..'],
        spawn: { x: 0, y: 0 },
        goal: { x: 1, y: 0 },
        solution: 'R',
      },
      {
        version: 1,
        name: 'valid-platformer',
        mode: 'platformer',
        tiles: ['...', '...'],
        spawn: { x: 0, y: 1 },
        goal: { x: 2, y: 0 },
      },
      { version: 2, name: 'bad-version', mode: 'grid', tiles: [] },
      { version: 1, name: 'ragged', mode: 'grid', tiles: ['..', '...'] },
      { version: 1, name: 'unknown', mode: 'grid', tiles: ['?'] },
      null,
      'not a level',
    ];

    fc.assert(
      fc.property(fc.constantFrom(...corpus), (level) => {
        let parserOk = true;
        try {
          parseLevel(level, registry);
        } catch {
          parserOk = false;
        }

        // The tool returns the same validation result the parser implies.
        expect(validateLevel(level, registry).valid).toBe(parserOk);
      }),
      { numRuns: 100 }
    );
  });
});

describe('MCP server: check_block and write_block', () => {
  it('returns a full conformance report without writing files', async () => {
    const root = makeWorkspace();
    const { client, close } = await connect({ workspaceRoot: root });

    try {
      const before = snapshot(root);
      const result = await callTool(client, 'check_block', { def: validDraft });
      const report = result.data as {
        passed: boolean;
        checks: Array<{ name: string; passed: boolean }>;
      };

      expect(report.passed).toBe(true);
      expect(report.checks).toHaveLength(8);
      expect(snapshot(root)).toEqual(before);
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('writes a conformant block and registers it in the index', async () => {
    const root = makeWorkspace();
    const { client, close } = await connect({ workspaceRoot: root });

    try {
      const result = await callTool(client, 'write_block', { def: validDraft });
      const data = result.data as {
        id: string;
        created: boolean;
        written: string[];
        registryRegistered: boolean;
      };

      expect(result.isError).toBeFalsy();
      expect(data).toMatchObject({
        id: 'mud',
        created: true,
        registryRegistered: true,
      });
      expect(data.written).toEqual([
        'packages/phaserkit/src/blocks/mud.ts',
        'packages/phaserkit/src/blocks/index.ts',
      ]);

      const source = readFileSync(
        join(root, 'packages/phaserkit/src/blocks/mud.ts'),
        'utf8'
      );
      expect(source).toContain('"id": "mud"');
      expect(source).toContain('"friction": 0.2');
      expect(source).toContain('export const mud: BlockDef');

      const index = readFileSync(
        join(root, 'packages/phaserkit/src/blocks/index.ts'),
        'utf8'
      );
      expect(index).toContain("export { mud } from './mud.js';");
      expect(index).toContain("import { mud } from './mud.js';");
      expect(index).toContain('  mud,');

      const described = await callTool(client, 'describe_block', { id: 'mud' });
      expect(described.isError).toBeFalsy();

      const second = await callTool(client, 'write_block', { def: validDraft });
      expect(second.isError).toBe(true);

      const overwritten = await callTool(client, 'write_block', {
        def: { ...validDraft, tags: ['surface', 'updated'] },
        overwrite: true,
      });
      expect(overwritten.isError).toBeFalsy();
      expect(
        readFileSync(join(root, 'packages/phaserkit/src/blocks/mud.ts'), 'utf8')
      ).toContain('updated');
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('writes nothing when conformance fails', async () => {
    const root = makeWorkspace();
    const { client, close } = await connect({ workspaceRoot: root });
    const broken = [
      unknownEffectBlock,
      outOfRangeParamBlock,
      fakeSlideBlock,
      signatureMismatchBlock,
    ];

    try {
      for (const def of broken) {
        const before = snapshot(root);
        const result = await callTool(client, 'write_block', { def });

        expect(result.isError, def.id).toBe(true);
        expect(snapshot(root), def.id).toEqual(before);
      }
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('rejects hostile ids without writing outside the blocks directory', async () => {
    const root = makeWorkspace();
    const { client, close } = await connect({ workspaceRoot: root });
    const hostile = [
      '../escape',
      '../../../../tmp/escape',
      'a/b',
      '',
      'Index',
      'index',
      'A',
      'with space',
      'héllo',
      'x'.repeat(100),
    ];

    try {
      for (const id of hostile) {
        const before = snapshot(root);
        const result = await callTool(client, 'write_block', {
          def: { ...validDraft, id },
        });

        expect(result.isError, id).toBe(true);
        expect(snapshot(root), id).toEqual(before);
      }

      expect(existsSync(join(root, 'packages/phaserkit/src/escape.ts'))).toBe(false);
    } finally {
      await close();
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('never escapes the blocks directory for any generated id (Property 3)', () => {
    const root = makeWorkspace();

    try {
      fc.assert(
        fc.property(fc.string(), (id) => {
          const def: BlockDef = { ...validDraft, id };

          try {
            const result = writeBlockToDisk(def, { workspaceRoot: root });
            for (const path of result.written) {
              expect(path.startsWith('packages/phaserkit/src/blocks/')).toBe(true);
            }
          } catch (error) {
            expect(error).toBeInstanceOf(SafeWriteError);
          }
        }),
        { numRuns: 100 }
      );
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('MCP server: component tools', () => {
  it('lists, describes and checks components', async () => {
    const { client, close } = await connect();
    try {
      const text = (r: unknown) => JSON.parse(((r as { content: { text: string }[] }).content[0]).text);
      const list = text(await client.callTool({ name: 'list_components', arguments: {} }));
      expect(list.map((c: { id: string }) => c.id)).toContain('charged-crystal');
      const d = text(await client.callTool({ name: 'describe_component', arguments: { id: 'explosive-barrel' } }));
      expect(d.behaviors.map((b: { kind: string }) => b.kind)).toContain('explosive');
      const bad = text(await client.callTool({ name: 'check_component', arguments: { component: { id: 'x', name: 'x', category: 'object', kind: 'object', tags: [], visual: { asset: 'x' }, collision: { solid: false }, behaviors: [{ kind: 'nope' }] } } }));
      expect(bad).toMatchObject({ ok: false, code: 'UNKNOWN_BEHAVIOR' });
      const missing = await client.callTool({ name: 'describe_component', arguments: { id: 'nope' } });
      expect(missing.isError).toBe(true);
    } finally { await close(); }
  });
});
