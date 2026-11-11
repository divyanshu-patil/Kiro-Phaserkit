import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createDefaultComponentRegistry, type GridLevel, type SceneDir } from 'phaserkit';
import { createSession } from '../src/game/session.js';

// Two sparks on the way to the exit, a pushable crate in the middle row.
const level: GridLevel = {
  version: 2, mode: 'grid', name: 'Test Room',
  tiles: ['#######', '#.....#', '#.....#', '#.....#', '#######'],
  objects: ['.......', '.@.s.E.', '..c....', '.....s.', '.......'],
  objectLegend: { s: 'spark', c: 'crate' },
  meta: { purpose: 't', objective: 't', introduces: [], combines: [], difficulty: 'intro', par: 4, learns: 't' },
};
const registry = createDefaultComponentRegistry();
const fresh = () => { const s = createSession(registry); s.load(level); return s; };
const run = (s: ReturnType<typeof fresh>, keys: string) => { for (const k of keys) s.move(k as SceneDir); };

describe('session', () => {
  it('Property: undoing every move restores the exact starting scene', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom<SceneDir>('U', 'D', 'L', 'R'), { maxLength: 30 }), (dirs) => {
      const s = fresh(); const start = JSON.stringify(s.scene);
      for (const d of dirs) s.move(d);
      while (s.canUndo) s.undo();
      expect(JSON.stringify(s.scene)).toBe(start);
      expect(s.moves).toBe(0);
    }), { numRuns: 100 });
  });
  it('undo steps back exactly one counted move', () => {
    const s = fresh(); run(s, 'RR');
    const t = fresh(); run(t, 'R'); const afterOne = JSON.stringify(t.scene);
    s.undo();
    expect(JSON.stringify(s.scene)).toBe(afterOne);
    expect(s.moves).toBe(1);
  });
  it('blocked steps cost neither a move nor an undo slot', () => {
    const s = fresh(); run(s, 'R');
    const blocked = fresh().move('L'); // wall
    expect(blocked?.counted).toBe(false);
    const t = fresh(); t.move('L'); expect(t.moves).toBe(0); expect(t.canUndo).toBe(false);
    expect(s.moves).toBe(1);
  });
  it('is deterministic: same input gives the same scene and events', () => {
    const a = fresh(), b = fresh(); const ea: unknown[] = [], eb: unknown[] = [];
    for (const k of 'RRDRRU') { ea.push(a.move(k as SceneDir)?.events); eb.push(b.move(k as SceneDir)?.events); }
    expect(JSON.stringify(a.scene)).toBe(JSON.stringify(b.scene));
    expect(ea).toEqual(eb);
  });
  it('awards 1 star for finishing, 2 for all sparks, 3 when also within par', () => {
    const quick = fresh(); run(quick, 'RRRR'); // sparks: only the one on the row; exit reached
    expect(quick.scene.status).toBe('won');
    expect(quick.starFlags).toEqual([true, false, true]); // missed a spark, 4 moves <= par 4
    const full = fresh(); run(full, 'RRDDRRUU');
    expect(full.scene.status).toBe('won');
    expect(full.starFlags[1]).toBe(true);
    expect(full.starFlags[2]).toBe(false); // over par
    expect(full.stars).toBe(2);
    const early = fresh(); expect(early.stars).toBe(0);
  });
  it('restart resets moves, history and sparks', () => {
    const s = fresh(); run(s, 'RR'); s.restart();
    expect(s.moves).toBe(0); expect(s.canUndo).toBe(false); expect(s.scene.sparks).toBe(0); expect(s.scene.turn).toBe(0);
  });
  it('ignores moves once the level is won', () => {
    const s = fresh(); run(s, 'RRRR');
    expect(s.move('L')).toBeNull();
  });
});
