// Reads the real .kiro/ folder and writes src/generated/kiro.json, so the "How Kiro was used" page lists what is actually in the repo.
// Run: node playground/scripts/gen-kiro.mjs   (a vitest test fails if the committed file is stale)
import { readFileSync, readdirSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const kiro = join(root, '.kiro');
const read = (p) => readFileSync(p, 'utf8');
const firstHeading = (md) => (md.match(/^#\s+(.+)$/m) ?? [])[1]?.trim() ?? '';
const dirs = (p) => (existsSync(p) ? readdirSync(p).filter((n) => statSync(join(p, n)).isDirectory()).sort() : []);
const files = (p, ext) => (existsSync(p) ? readdirSync(p).filter((n) => n.endsWith(ext)).sort() : []);

export function build() {
  const specs = dirs(join(kiro, 'specs')).map((name) => {
    const d = join(kiro, 'specs', name);
    const req = existsSync(join(d, 'requirements.md')) ? read(join(d, 'requirements.md')) : '';
    const reqCount = (req.match(/^#{2,3}\s+Requirement\s+\d+/gm) ?? []).length;
    return { name, title: firstHeading(req).replace(/^Requirements:\s*/, ''), files: files(d, '.md'), requirements: reqCount };
  });
  const steering = files(join(kiro, 'steering'), '.md').map((f) => {
    const md = read(join(kiro, 'steering', f));
    const fm = md.match(/^---\n([\s\S]*?)\n---/);
    const inclusion = fm?.[1].match(/inclusion:\s*(\S+)/)?.[1] ?? 'always (default)';
    return { file: f, title: firstHeading(md), inclusion };
  });
  const hooks = files(join(kiro, 'hooks'), '.json').flatMap((f) => {
    const j = JSON.parse(read(join(kiro, 'hooks', f)));
    return (j.hooks ?? []).map((h) => ({ file: f, name: h.name, trigger: h.trigger, matcher: h.matcher, action: h.action?.type, detail: h.action?.command ?? 'agent prompt' }));
  });
  const agents = files(join(kiro, 'agents'), '.json').map((f) => { const j = JSON.parse(read(join(kiro, 'agents', f))); return { file: f, name: j.name, description: j.description }; });
  const mcpJson = existsSync(join(kiro, 'settings', 'mcp.json')) ? JSON.parse(read(join(kiro, 'settings', 'mcp.json'))) : { mcpServers: {} };
  const mcp = Object.entries(mcpJson.mcpServers).map(([name, s]) => ({ name, command: [s.command, ...(s.args ?? [])].join(' '), autoApprove: s.autoApprove ?? [] }));
  return { specs, steering, hooks, agents, mcp, skills: dirs(join(kiro, 'skills')), powers: dirs(join(root, 'powers')) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(root, 'playground', 'src', 'generated', 'kiro.json'), JSON.stringify(build(), null, 2) + '\n');
  console.log('wrote src/generated/kiro.json');
}
