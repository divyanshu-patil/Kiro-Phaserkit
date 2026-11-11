// Extracts <H2 id>/<H3 id> headings from src/pages/*.tsx into src/generated/headings.json (search index + TOC source).
// A vitest test renders every page and checks the rendered ids match this file.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
export function build() {
  const out = {};
  for (const f of readdirSync(join(dir, 'pages')).filter((n) => n.endsWith('.tsx'))) {
    const s = readFileSync(join(dir, 'pages', f), 'utf8');
    out[f.replace('.tsx', '')] = [...s.matchAll(/<H([23]) id="([^"]+)">(.*?)<\/H\1>/g)].map((m) => ({
      id: m[2], level: Number(m[1]), text: (m[3].replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim()) || m[2],
    }));
  }
  return out;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(dir, 'generated', 'headings.json'), JSON.stringify(build(), null, 2) + '\n');
  console.log('wrote src/generated/headings.json');
}
