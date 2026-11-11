// Level authoring helper: draws each design, solves it with the BFS solver and (with --write)
// emits apps/puzzle-game/src/levels/*.json with solution + par filled in.
//   npx tsx scripts/design-levels.ts [levelNumber ...] [--write]
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { createDefaultComponentRegistry } from '../packages/phaserkit/src/components/default.js';
import { createScene } from '../packages/phaserkit/src/grid/turn.js';
import { solveScene, solveWithSparks } from '../packages/phaserkit/src/testing/solver.js';
import { designs, TERRAIN, OBJECT_LEGEND } from './level-designs.js';

const args = process.argv.slice(2);
const write = args.includes('--write');
const only = args.filter((a) => /^\d+$/.test(a)).map(Number);
const reg = createDefaultComponentRegistry();
const dir = new URL('../apps/puzzle-game/src/levels/', import.meta.url).pathname;

if (write && !only.length) for (const f of readdirSync(dir)) if (f.endsWith('.json')) unlinkSync(dir + f);

designs.forEach((d, i) => {
  const n = i + 1;
  if (only.length && !only.includes(n)) return;
  const tiles: string[] = [], objects: string[] = [];
  d.rows.forEach((row, y) => {
    let t = '', o = '';
    [...row].forEach((ch, x) => {
      const under = d.under?.[`${x},${y}`];
      if (TERRAIN.includes(ch)) { t += ch; o += '.'; } else { t += under ?? '.'; o += ch === ' ' ? '.' : ch; }
    });
    tiles.push(t); objects.push(o);
  });
  const used = new Set(objects.join(''));
  const objectLegend = Object.fromEntries(Object.entries({ ...OBJECT_LEGEND, ...(d.legend ?? {}) }).filter(([k]) => used.has(k)));
  const level: Record<string, unknown> = {
    version: 2, mode: 'grid', name: d.name, world: d.world, tiles, objects, objectLegend, meta: { ...d.meta }, hint: d.hint,
  };
  if (process.env.DUMP_DIR) writeFileSync(`${process.env.DUMP_DIR}/${d.id}.json`, JSON.stringify(level));
  const scene = createScene(level, reg);
  const t0 = Date.now();
  const maxNodes = Number(process.env.MAXN ?? 300000);
  const sol = solveScene(scene, reg, { maxNodes });
  const sp = solveWithSparks(scene, reg, { maxNodes });
  console.log(`\n#${n} ${d.name}  (${scene.w}x${scene.h})  sparks=${scene.sparksTotal}`);
  console.log(d.rows.join('\n'));
  console.log(`  solve: ${sol ? `${sol.solution.length} ${sol.solution} nodes=${sol.nodes}` : 'NONE'}   with sparks: ${sp ? `${sp.solution.length} ${sp.solution}` : 'NONE'}   ${Date.now() - t0}ms`);
  if (write && sol && sp) {
    (level.meta as Record<string, unknown>).par = sol.solution.length;
    level.solution = sol.solution;
    const file = `${d.id}.json`;
    writeFileSync(dir + file, JSON.stringify(level, null, 2) + '\n');
  }
});
