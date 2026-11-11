#!/usr/bin/env node
// Lean-core budget: core + effects + interactions (non-test) <= 800 lines.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const dirs = ['core', 'effects', 'interactions'].map((d) => join('packages/phaserkit/src', d));
let total = 0;
const walk = (dir) => {
  let list = [];
  try { list = readdirSync(dir); } catch { return; }
  for (const n of list) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n.endsWith('.ts') && !n.endsWith('.test.ts'))
      total += readFileSync(p, 'utf8').split('\n').filter((l) => l.trim() && !l.trim().startsWith('//')).length;
  }
};
dirs.forEach(walk);
console.log(`core+effects+interactions: ${total} lines (budget 800)`);
process.exit(total > 800 ? 1 : 0);
