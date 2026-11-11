// Pure kinematic reachability analysis for Graveyard Dash levels (no Phaser, no collision engine).
// Flood-fills "standing cells" using PHYSICS-derived jump envelopes (shrunk by a safety margin).
// Assumptions: doors/plates solvable (doors open), cracked walls breakable, crates ignored,
// water swimmable, hazards (spikes/fire) never standable. See limitations in the task report.
import { PHYSICS, jumpApexHeight } from './physics.js';
import { TILE, SOLID_CHARS, listObjects, type LevelV2 } from '../levelFormat.js';

export interface ReachOptions { margin?: number }
export interface Reach {
  nodes: ReadonlyMap<string, Node>;
  reached: ReadonlySet<string>;
  /** Can the player stand on, swim in, or touch (jump to) this cell? */
  cellReachable(x: number, y: number): boolean;
}
interface Node { x: number; y: number; kind: 'stand' | 'water' | 'spring'; launch: number; channel?: string } // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
const key = (x: number, y: number) => `${x},${y}`;
const G = PHYSICS.gravity;
/** Mirrors LAUNCH_UNIT in packages/phaserkit/src/platformer/resolve.ts (asserted equal in test; that entry pulls Phaser). */
export const LAUNCH_UNIT = 180;

/** Can a jump with launch speed `v` (px/s, upward) get from cell a to cell b (dx, dy in cells; +dy = b higher)? Geometry only, no arc check. */
export function jumpFeasible(dx: number, dy: number, v: number = -PHYSICS.jumpV, margin = 0.15): boolean {
  const vj = Math.abs(v) * Math.sqrt(1 - margin), s = PHYSICS.maxRun * (1 - margin);
  const h = dy * TILE;
  if (h > (vj * vj) / (2 * G)) return false;
  const t = (vj + Math.sqrt(vj * vj - 2 * G * h)) / G;
  return Math.max(0, Math.abs(dx) - 1) * TILE <= s * t;
}
export { jumpApexHeight };

export function analyzeReach(lv: LevelV2, opts: ReachOptions = {}): Reach {
  const m = opts.margin ?? 0.15;
  const H = lv.tiles.length, W = lv.tiles[0].length;
  const objs = listObjects(lv);
  const at = (x: number, y: number) => (y < 0 ? '.' : x < 0 || x >= W ? '#' : y >= H ? ' ' : lv.tiles[y][x]);
  const objAt = new Map(objs.map((o) => [key(o.x, o.y), o]));
  const solid = (x: number, y: number) => SOLID_CHARS.includes(at(x, y));
  const movingCells = new Set<string>(); // support cells provided by moving platforms
  const movingStand: { x: number; y: number }[] = [];
  for (const p of lv.moving) {
    const n = Math.max(Math.abs(p.dx), Math.abs(p.dy), 1);
    for (let k = 0; k <= n; k++) for (let i = 0; i < p.w; i++) {
      const cx = p.x + Math.round((p.dx * k) / n) + i, cy = p.y + Math.round((p.dy * k) / n);
      movingCells.add(key(cx, cy)); movingStand.push({ x: cx, y: cy - 1 });
    }
  }
  const supports = (x: number, y: number) => {
    const c = at(x, y + 1);
    return SOLID_CHARS.includes(c) || c === '=' || objAt.get(key(x, y + 1))?.c === 'conveyor' || movingCells.has(key(x, y + 1)); // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
  };
  const hazard = (x: number, y: number) => '^F'.includes(at(x, y)) && at(x, y) !== ' ';

  const nodes = new Map<string, Node>();
  const add = (n: Node) => nodes.set(key(n.x, n.y), n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = at(x, y);
    if (c === 'W') { add({ x, y, kind: 'water', launch: 0 }); continue; } // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
    if (solid(x, y) || hazard(x, y) || !supports(x, y)) continue;
    const o = objAt.get(key(x, y));
    if (o?.c === 'spring') add({ x, y, kind: 'spring', launch: LAUNCH_UNIT * Number(o.props.power ?? 3) }); // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
    else add({ x, y, kind: 'stand', launch: 0, channel: o?.c === 'portal' ? String(o.props.channel ?? 'A') : undefined });
  }
  for (const s of movingStand) if (!solid(s.x, s.y) && !hazard(s.x, s.y)) add({ x: s.x, y: s.y, kind: 'stand', launch: 0 });

  const portals = new Map<string, Node[]>();
  for (const o of objs) if (o.c === 'portal') {
    const n = nodes.get(key(o.x, o.y)); if (!n) continue;
    const ch = String(o.props.channel ?? 'A'); portals.set(ch, [...(portals.get(ch) ?? []), n]);
  }

  // Sample the ballistic arc between two cell centres; cells strictly between must not be solid.
  const arcClear = (a: { x: number; y: number }, bx: number, by: number, vj: number) => {
    const dx = bx - a.x, dyc = a.y - by, h = dyc * TILE;
    const t = (vj + Math.sqrt(Math.max(0, vj * vj - 2 * G * h))) / G;
    for (let i = 1; i < 24; i++) {
      const u = i / 24, tau = u * t;
      const cx = a.x + dx * u, cy = a.y - (vj * tau - 0.5 * G * tau * tau) / TILE;
      const gx = Math.floor(cx + 0.5), gy = Math.floor(cy + 0.5);
      if ((gx === a.x && gy === a.y) || (gx === bx && gy === by)) continue;
      if (solid(gx, gy)) return false;
    }
    return true;
  };
  const canJump = (a: Node, bx: number, by: number) => {
    const v = Math.max(-PHYSICS.jumpV, a.launch);
    if (!jumpFeasible(bx - a.x, a.y - by, v, m)) return false;
    return arcClear(a, bx, by, v * Math.sqrt(1 - m));
  };

  const reached = new Set<string>();
  // Spawn: fall straight down to the first node.
  let sy = lv.spawn.y;
  while (sy < H && !nodes.has(key(lv.spawn.x, sy))) sy++;
  const start = nodes.get(key(lv.spawn.x, sy));
  const queue: Node[] = [];
  const visit = (n?: Node) => { if (n && !reached.has(key(n.x, n.y))) { reached.add(key(n.x, n.y)); queue.push(n); } };
  visit(start);
  while (queue.length) {
    const a = queue.pop()!;
    if (a.kind === 'water') { // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) visit(nodes.get(key(a.x + dx, a.y + dy)));
      for (let dy = -2; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) { const n = nodes.get(key(a.x + dx, a.y + dy)); if (n && n.kind !== 'water' && arcClear(a, n.x, n.y, 190)) visit(n); } // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
      continue;
    }
    for (const dx of [-1, 1]) visit(nodes.get(key(a.x + dx, a.y)));
    if (a.channel) for (const p of portals.get(a.channel) ?? []) visit(p);
    for (let dy = -22; dy <= 12; dy++) for (let dx = -14; dx <= 14; dx++) {
      const b = nodes.get(key(a.x + dx, a.y - dy));
      if (b && !reached.has(key(b.x, b.y)) && canJump(a, b.x, b.y)) visit(b);
    }
  }

  const cellReachable = (x: number, y: number) => {
    if (reached.has(key(x, y))) return true;
    if (solid(x, y)) return false;
    // Mid-air pickup: touchable from any reached cell within the (margin-shrunk) envelope.
    for (const k of reached) {
      const a = nodes.get(k)!;
      if (a.kind === 'water') { if (Math.abs(a.x - x) <= 1 && Math.abs(a.y - y) <= 1) return true; continue; } // phaserkit-allow: geometry kinds/level-object ids, reach analysis is level-data tooling
      if (Math.abs(a.x - x) <= 14 && Math.abs(a.y - y) <= 22 && canJump(a, x, y)) return true;
    }
    return false;
  };
  return { nodes, reached, cellReachable };
}
