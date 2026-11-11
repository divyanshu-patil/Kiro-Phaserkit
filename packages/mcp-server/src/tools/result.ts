// Shared MCP tool result helpers. All tool results are JSON text so any agent
// can read them without a bespoke decoder.

import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';

export function jsonResult(value: unknown): CallToolResult {
  return {
    content: [
      {
        type: 'text',
        text: JSON.stringify(value, null, 2),
      },
    ],
  };
}

export function toolError(message: string, details?: unknown): CallToolResult {
  const payload =
    details === undefined ? { error: message } : { error: message, details };

  return {
    isError: true,
    content: [
      {
        type: 'text',
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
