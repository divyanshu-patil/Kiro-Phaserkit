import { describe, it, expect } from 'vitest';
import type { GridEvent } from '../grid/scene.js';
import { blastDelay, movePaths, phaseOf, planBeats, stepMs } from './plan.js';

const ev = (type: string, x: number, y: number, extra: Record<string, unknown> = {}): GridEvent => ({ type, x, y, ...extra });

describe('grid view planning', () => {
  it('maps events to phases, unknown events react', () => {
    expect(phaseOf('moved')).toBe('move');
    expect(phaseOf('exploded')).toBe('blast');
    expect(phaseOf('won')).toBe('end');
    expect(phaseOf('something_custom')).toBe('react');
  });
  it('orders beats move < react < blast < end regardless of input order and drops empty phases', () => {
    const beats = planBeats([ev('died', 1, 1), ev('exploded', 2, 2), ev('burned', 3, 3), ev('moved', 0, 0, { from: { x: 0, y: 1 }, id: 0 })]);
    expect(beats.map((b) => b.phase)).toEqual(['move', 'react', 'blast', 'end']);
    expect(planBeats([ev('blocked', 0, 0)]).map((b) => b.phase)).toEqual(['move']);
    expect(planBeats([])).toEqual([]);
  });
  it('chains a slide into one path per entity and keeps entities apart', () => {
    const paths = movePaths([
      ev('pushed', 3, 1, { from: { x: 2, y: 1 }, id: 4, comp: 'crate' }),
      ev('moved', 2, 1, { from: { x: 1, y: 1 }, id: 0, comp: 'player' }),
      ev('moved', 3, 1, { from: { x: 2, y: 1 }, id: 0, comp: 'player' }),
    ]);
    const p = paths.find((q) => q.key === 'p')!, o = paths.find((q) => q.key === 'o4')!;
    expect(p.points).toEqual([{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }]);
    expect(o.points).toEqual([{ x: 2, y: 1 }, { x: 3, y: 1 }]);
  });
  it('appends teleports as jump steps on the path ending at their source', () => {
    const [p] = movePaths([ev('moved', 2, 0, { from: { x: 1, y: 0 }, id: 0 }), ev('teleported', 7, 5, { from: { x: 2, y: 0 } })]);
    expect(p.points.at(-1)).toEqual({ x: 7, y: 5 });
    expect(p.jumps).toEqual([false, true]);
  });
  it('speeds up long slides and staggers chain explosions', () => {
    expect(stepMs(1)).toBe(110);
    expect(stepMs(8)).toBeLessThan(stepMs(2));
    expect(stepMs(1000)).toBeGreaterThanOrEqual(40);
    expect(blastDelay(2)).toBeGreaterThan(blastDelay(1));
    expect(blastDelay(0)).toBe(0);
  });
});
