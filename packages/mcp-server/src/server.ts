// PhaserKit MCP server factory. Tests build the same server and connect an
// in-memory transport; the CLI entry point connects stdio.

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { createRegistry, type Registry } from 'phaserkit';
import { fileURLToPath } from 'node:url';
import type { ServerContext } from './context.js';
import { registerBlockTools } from './tools/block.js';
import { registerCatalogTools } from './tools/list.js';
import { registerLevelTools } from './tools/level.js';
import { registerComponentTools } from './tools/component.js';

export interface PhaserKitServerOptions {
  registry?: Registry;
  workspaceRoot?: string;
}

export function defaultWorkspaceRoot(): string {
  return fileURLToPath(new URL('../../../', import.meta.url));
}

export function createPhaserKitServer(
  options: PhaserKitServerOptions = {}
): McpServer {
  const context: ServerContext = {
    registry: options.registry ?? createRegistry(),
    workspaceRoot: options.workspaceRoot ?? defaultWorkspaceRoot(),
  };

  const server = new McpServer(
    { name: 'phaserkit', version: '0.0.0' },
    {
      instructions:
        'PhaserKit exposes verified gameplay blocks. Start with list_blocks, then describe_block before using a block. Shared components: list_components, describe_component, check_component. Validate every level with validate_level. Use check_block for drafts and write_block only when the user approves.',
    }
  );

  registerCatalogTools(server, context);
  registerLevelTools(server, context);
  registerBlockTools(server, context);
  registerComponentTools(server);

  return server;
}
