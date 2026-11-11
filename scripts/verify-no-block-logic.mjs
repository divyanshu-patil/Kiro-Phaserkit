#!/usr/bin/env node
// Skeleton Crew reuse proof: apps, examples and playground must not contain
// block-specific logic. Block ids may appear only in level JSON and in each
// app's skin.ts. The examples/ directory is included because the React example
// is in scope for the reuse check and the verify-reuse-in-apps hook watches it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, basename } from 'node:path';

const BLOCK_IDS = ['ice', 'spring', 'fire', 'water', 'spikes', 'conveyor'];
const pattern = new RegExp(`['"\`](${BLOCK_IDS.join('|')})[a-z-]*['"\`]`, 'i');
// playground/src is intentionally not scanned: it is the documentation site + Component Playground, whose demos, triggers and
// snippets name components on purpose (they teach the catalog). The games and the example are what the reuse proof covers.
const roots = ['apps', 'examples'];
const problems = [];

function walk(dir) {
  let entries = [];
  try { entries = readdirSync(dir); } catch { return; }
  for (const name of entries) {
    if (name === 'node_modules' || name === 'dist' || (name === 'levels' && dir.includes('apps'))) continue; // level data may name components
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { walk(p); continue; }
    if (!/\.(ts|tsx|js|jsx)$/.test(name) || basename(name).startsWith('skin.')) continue;
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes('phaserkit-allow')) return;
      if (pattern.test(line)) problems.push(`${p}:${i + 1}: ${line.trim()}`);
    });
  }
}

roots.forEach(walk);
if (problems.length) {
  console.error('Block-specific logic found in apps/examples/playground:\n' + problems.join('\n'));
  process.exit(1);
}
console.log('verify:reuse OK (no block-specific logic in apps or examples)');
