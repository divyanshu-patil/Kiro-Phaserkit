// Stdio entry point. Logs go to stderr so stdout stays a clean MCP channel.

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createPhaserKitServer } from './server.js';

const server = createPhaserKitServer();
const transport = new StdioServerTransport();

server
  .connect(transport)
  .then(() => {
    console.error('[phaserkit-mcp] connected on stdio');
  })
  .catch((error: unknown) => {
    console.error('[phaserkit-mcp] failed to start:', error);
    process.exitCode = 1;
  });
