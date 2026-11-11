// Hill-climb an ice-room layout to maximise the shortest solution (L6 authoring aid).
import { createDefaultComponentRegistry } from '../packages/phaserkit/src/components/default.js';
import { createScene } from '../packages/phaserkit/src/grid/turn.js';
import { solveScene, solveWithSparks } from '../packages/phaserkit/src/testing/solver.js';
const reg = createDefaultComponentRegistry();
let seed = Number(process.argv[2] ?? 1);
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const W = 12, H = 8;
const FIX: Record<string, string> = { '1,1': '@', '10,6': 'E', '10,1': 's', '1,6': 's', '5,3': 's' };
const mk = () => { const g: string[][] = []; for (let y = 0; y < H; y++) { g.push([]); for (let x = 0; x < W; x++) g[y].push(x === 0 || y === 0 || x === W - 1 || y === H - 1 ? '#' : rnd() < 0.15 ? '#' : 'I'); } return g; };
const score = (g: string[][]): [number, number] | null => {
  const tiles = g.map((r, y) => r.map((c, x) => (FIX[`${x},${y}`] ? (FIX[`${x},${y}`] === 's' ? 'I' : '.') : c)).join(''));
  const objects = g.map((r, y) => r.map((_, x) => FIX[`${x},${y}`] ?? '.').join(''));
  const scene = createScene({ version: 2, mode: 'grid', name: 'x', tiles, objects, objectLegend: { s: 'spark' } }, reg);
  const s = solveScene(scene, reg, { maxNodes: 3000 }); if (!s) return null;
  const sp = solveWithSparks(scene, reg, { maxNodes: 3000 }); if (!sp) return null;
  return [s.solution.length, sp.solution.length];
};
const show = (g: string[][]) => g.map((r, y) => r.map((c, x) => FIX[`${x},${y}`] ?? c).join('')).join('\n');
let g = mk(), sc = score(g);
while (!sc) { g = mk(); sc = score(g); }
for (let it = 0; it < 1500; it++) {
  const n = g.map((r) => [...r]);
  const k = 1 + Math.floor(rnd() * 2);
  for (let j = 0; j < k; j++) { const x = 1 + Math.floor(rnd() * (W - 2)), y = 1 + Math.floor(rnd() * (H - 2)); if (FIX[`${x},${y}`]) continue; const r = rnd(); n[y][x] = r < 0.45 ? '#' : r < 0.6 ? '.' : r < 0.7 ? '^' : 'I'; }
  const s2 = score(n); if (!s2 || s2[0] > 14) continue;
  if (s2[0] + s2[1] * 0.3 >= sc[0] + sc[1] * 0.3) { g = n; sc = s2; }
}
console.log(sc); console.log(show(g));
