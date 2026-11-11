// Check and write tools. Conformance always runs before any file is touched.

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { BlockDef } from 'phaserkit';
import { runConformance } from 'phaserkit/testing';
import {
  SafeWriteError,
  validateBlockId,
  writeBlockToDisk,
} from '../safe-write.js';
import type { ServerContext } from '../context.js';
import { errorMessage, jsonResult, toolError } from './result.js';

export const CHECK_BLOCK_DESCRIPTION =
  'Run the full PhaserKit conformance report on a draft block definition without writing any file. Read-only.';

export const WRITE_BLOCK_DESCRIPTION =
  'Run conformance and, only if every check passes, write the block data file and register it in blocks/index.ts. Requires approval; set overwrite: true to replace an existing block.';

function failedChecks(report: ReturnType<typeof runConformance>) {
  return report.checks.filter((check) => !check.passed);
}

export function registerBlockTools(
  server: McpServer,
  context: ServerContext
): void {
  server.registerTool(
    'check_block',
    {
      title: 'Check a PhaserKit block',
      description: CHECK_BLOCK_DESCRIPTION,
      inputSchema: {
        def: z.unknown().describe('Draft BlockDef object (data only)'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ def }) => {
      const report = runConformance(def as BlockDef, context.registry);
      return jsonResult(report);
    }
  );

  server.registerTool(
    'write_block',
    {
      title: 'Write a PhaserKit block',
      description: WRITE_BLOCK_DESCRIPTION,
      inputSchema: {
        def: z.unknown().describe('Conformance-checked BlockDef object'),
        overwrite: z
          .boolean()
          .optional()
          .describe('Replace an existing block with the same id'),
      },
      annotations: { destructiveHint: true },
    },
    async ({ def, overwrite }) => {
      const draft = def as BlockDef;
      const id = (draft as { id?: unknown } | null)?.id;

      if (typeof id !== 'string') {
        return toolError('Block definition must have a string id');
      }

      try {
        validateBlockId(id);
      } catch (error) {
        return toolError(errorMessage(error));
      }

      const report = runConformance(draft, context.registry);
      if (!report.passed) {
        return toolError(
          `Conformance failed for '${id}'; no files were written`,
          { id, failed: failedChecks(report), report }
        );
      }

      try {
        const result = writeBlockToDisk(draft, {
          workspaceRoot: context.workspaceRoot,
          overwrite,
        });

        let registered = true;
        let registrationError: string | undefined;
        try {
          context.registry.register(draft, { overwrite: true });
        } catch (error) {
          registered = false;
          registrationError = errorMessage(error);
        }

        return jsonResult({
          ...result,
          registryRegistered: registered,
          ...(registrationError ? { registrationError } : {}),
          report,
        });
      } catch (error) {
        const code = error instanceof SafeWriteError ? error.code : 'WRITE_FAILED';
        return toolError(`${code}: ${errorMessage(error)}`);
      }
    }
  );
}
