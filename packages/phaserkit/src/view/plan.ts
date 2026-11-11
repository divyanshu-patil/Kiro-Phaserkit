// Pure planning helpers for the grid view: which GridEvents animate together, in what order, and along which path.
// No Phaser here so it is unit-testable (see grid-view.test.ts).
import type { GridEvent } from '../grid/scene.js';

/** Beats play in this order; every event inside one beat animates concurrently. */
export type Phase = 'move' | 'react' | 'blast' | 'end';
export const PHASE_ORDER: Phase[] = ['move', 'react', 'blast', 'end'];

const TABLE: Record<string, Phase> = {
  moved: 'move', pushed: 'move', slid: 'move', teleported: 'move', conveyed: 'move', launched: 'move', magnetized: 'move', blocked: 'move',
  transformed: 'react', burned: 'react', filled: 'react', collected: 'react', charged: 'react',
  plate_pressed: 'react', plate_released: 'react', door_opened: 'react', door_closed: 'react',
  exploded: 'blast', shattered: 'blast',
  died: 'end', won: 'end',
};

export const phaseOf = (type: string): Phase => TABLE[type] ?? 'react';

export interface Beat { phase: Phase; events: GridEvent[] }

/** Group events into ordered beats (stable inside a phase). Empty phases are dropped. */
export function planBeats(events: readonly GridEvent[]): Beat[] {
  return PHASE_ORDER
    .map((phase) => ({ phase, events: events.filter((e) => phaseOf(e.type) === phase) }))
    .filter((b) => b.events.length > 0);
}

export interface Cell { x: number; y: number }
export interface MovePath { key: string; comp: string; points: Cell[]; jumps: boolean[] }

const cellOf = (v: unknown): Cell | undefined => {
  const c = v as Cell | undefined;
  return c && typeof c.x === 'number' && typeof c.y === 'number' ? c : undefined;
};

/**
 * Chain moved/pushed/slid events into one path per entity (`p` = player, `o<id>` = object).
 * A teleported event extends the path ending at its `from` cell with a jump point (`jumps[i]` is true when step i is a teleport).
 */
export function movePaths(events: readonly GridEvent[]): MovePath[] {
  const paths = new Map<string, MovePath>();
  for (const e of events) {
    if (e.type === 'moved' || e.type === 'pushed' || e.type === 'slid') {
      const from = cellOf(e.from);
      if (!from) continue;
      const id = Number(e.id ?? 0);
      const key = e.type === 'moved' || id === 0 ? 'p' : `o${id}`;
      let p = paths.get(key);
      if (!p) { p = { key, comp: String(e.comp ?? 'player'), points: [{ x: from.x, y: from.y }], jumps: [] }; paths.set(key, p); }
      p.points.push({ x: e.x, y: e.y }); p.jumps.push(false);
    } else if (e.type === 'teleported') {
      const from = cellOf(e.from);
      const p = from && [...paths.values()].find((q) => { const l = q.points[q.points.length - 1]; return l.x === from.x && l.y === from.y; });
      if (p) { p.points.push({ x: e.x, y: e.y }); p.jumps.push(true); }
    }
  }
  return [...paths.values()];
}

/** Per-step duration in ms: long slides speed up so a whole turn stays snappy. */
export const stepMs = (steps: number, base = 110): number => Math.max(40, Math.round(base - 9 * (Math.max(1, steps) - 1)));

/** Stagger (ms) for the n-th explosion of a chain reaction. */
export const blastDelay = (n: number, gap = 90): number => n * gap;

export const DIR_ANGLE: Record<'U' | 'D' | 'L' | 'R', number> = { R: 0, D: 90, L: 180, U: 270 };
