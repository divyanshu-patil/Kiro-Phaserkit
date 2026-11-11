import { describe, it, expect } from 'vitest';
import { emptyProgress, isUnlocked, loadProgress, PROGRESS_KEY, recordWin, saveProgress, totalStars } from '../src/progress.js';

describe('progress', () => {
  it('keeps the best result per level and unlocks the next level', () => {
    let p = emptyProgress();
    expect(isUnlocked(p, 0)).toBe(true); expect(isUnlocked(p, 1)).toBe(false);
    p = recordWin(p, 0, { stars: 1, moves: 12, sparks: 0, of: 3 });
    p = recordWin(p, 0, { stars: 3, moves: 9, sparks: 3, of: 3 });
    p = recordWin(p, 0, { stars: 2, moves: 20, sparks: 1, of: 3 });
    expect(p.best[0]).toEqual({ stars: 3, moves: 9, sparks: 3, of: 3 });
    expect(isUnlocked(p, 1)).toBe(true); expect(totalStars(p)).toBe(3);
  });
  it('round-trips through storage and survives corrupt or missing storage', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const p = recordWin(emptyProgress(), 2, { stars: 2, moves: 7, sparks: 2, of: 3 });
    saveProgress(p, st);
    expect(loadProgress(st)).toEqual(p);
    mem.set(PROGRESS_KEY, '{nope');
    expect(loadProgress(st)).toEqual(emptyProgress());
    expect(loadProgress({ getItem: () => { throw new Error('blocked'); } })).toEqual(emptyProgress());
    expect(() => saveProgress(p, { setItem: () => { throw new Error('full'); } })).not.toThrow();
  });
});
