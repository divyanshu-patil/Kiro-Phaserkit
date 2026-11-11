/** Returns the balanced `{ ... }` block that starts at the first `{` after `needle` (including the braces). */
export function extractBalanced(source: string, needle: string): string | undefined {
  const at = source.indexOf(needle);
  if (at < 0) return undefined;
  const open = source.indexOf('{', at);
  if (open < 0) return undefined;
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return source.slice(at, i + 1);
  }
  return undefined;
}

/** Non-blank, non-comment-only lines: the honest "lines of code" measure used on the comparison page. */
export function countCodeLines(source: string): number {
  let inBlock = false;
  let n = 0;
  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (inBlock) { if (line.includes('*/')) inBlock = false; continue; }
    if (!line || line.startsWith('//')) continue;
    if (line.startsWith('/*')) { if (!line.includes('*/')) inBlock = true; continue; }
    n++;
  }
  return n;
}
