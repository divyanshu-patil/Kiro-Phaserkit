// Tool names are read from the real MCP server sources at build time (registerTool('name', ...)).
export function toolNames(sources: string[]): string[] {
  return sources.flatMap((s) => [...s.matchAll(/registerTool\(\s*['"]([a-z_]+)['"]/g)].map((m) => m[1]));
}
