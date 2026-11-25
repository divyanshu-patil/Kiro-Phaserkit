// Stage packages/phaserkit for npm as `kiro-phaserkit` (publish-only rename; the workspace keeps `phaserkit`).
// Usage: npx tsc -b packages/phaserkit && node scripts/stage-npm.mjs && npm publish packages/phaserkit/.npm --access public
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const pkgDir = 'packages/phaserkit';
const out = join(pkgDir, '.npm');
const VERSION = process.env.VERSION ?? '0.1.0';
rmSync(out, { recursive: true, force: true });

// dist without compiled tests
cpSync(join(pkgDir, 'dist'), join(out, 'dist'), { recursive: true, filter: (p) => !/\.test\.(js|d\.ts)(\.map)?$/.test(p) });

// only the asset files the source references, plus every license file
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const src = walk(join(pkgDir, 'src')).filter((f) => f.endsWith('.ts') && !f.includes('.test.'));
const refs = new Set(src.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/\.\.\/\.\.\/(assets\/[^'"`]+)/g)].map((m) => m[1])));
for (const f of walk(join(pkgDir, 'assets'))) if (/licen[sc]e/i.test(f)) refs.add(f.slice(pkgDir.length + 1));
for (const rel of refs) {
  mkdirSync(dirname(join(out, rel)), { recursive: true });
  cpSync(join(pkgDir, rel), join(out, rel));
}

// package.json: exports point at compiled JS + types
const base = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'));
const exports = Object.fromEntries(Object.entries(base.exports).map(([k, v]) => {
  const js = v.replace('./src/', './dist/').replace(/\.ts$/, '.js');
  return [k, { types: js.replace(/\.js$/, '.d.ts'), default: js }];
}));
const root = JSON.parse(readFileSync('package.json', 'utf8'));
writeFileSync(join(out, 'package.json'), JSON.stringify({
  name: 'kiro-phaserkit',
  version: VERSION,
  description: 'Reusable, customizable gameplay components for Phaser 4. Define once, use in any genre.',
  type: 'module',
  license: 'MIT',
  repository: { type: 'git', url: 'git+https://github.com/divyanshu-patil/Kiro-Phaserkit.git', directory: 'packages/phaserkit' },
  homepage: 'https://github.com/divyanshu-patil/Kiro-Phaserkit#readme',
  keywords: ['phaser', 'phaser4', 'game', 'components', 'platformer', 'puzzle', 'kiro'],
  sideEffects: false,
  exports,
  files: ['dist', 'assets', 'README.md', 'LICENSE'],
  dependencies: { zod: root.devDependencies?.zod ?? root.dependencies?.zod },
  peerDependencies: base.peerDependencies,
  peerDependenciesMeta: base.peerDependenciesMeta,
}, null, 2) + '\n');

cpSync('LICENSE', join(out, 'LICENSE'));
cpSync(join(pkgDir, 'README.npm.md'), join(out, 'README.md'));
console.log(`staged kiro-phaserkit@${VERSION} in ${out} (${refs.size} asset files)`);
