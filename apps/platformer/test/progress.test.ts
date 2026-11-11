import { describe, it, expect } from 'vitest';
import { emptyProgress, isUnlocked, loadProgress, recordLevel, saveProgress, PROGRESS_KEY } from '../src/progress.js';

describe('progress', () => {
  it('unlocks the next level and keeps best souls/time', () => {
    let p = emptyProgress();
    expect(isUnlocked(p, 0)).toBe(true); expect(isUnlocked(p, 1)).toBe(false);
    p = recordLevel(p, 0, 'run', { souls: 2, seconds: 50 }, 8);
    p = recordLevel(p, 0, 'run', { souls: 1, seconds: 40 }, 8);
    expect(p.levels.run).toEqual({ completed: true, souls: 2, bestSeconds: 40 });
    expect(isUnlocked(p, 1)).toBe(true); expect(isUnlocked(p, 2)).toBe(false);
  });
  it('round-trips through storage and survives corrupt or unavailable storage', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    saveProgress(recordLevel(emptyProgress(), 0, 'run', { souls: 3, seconds: 9 }, 8), st);
    expect(loadProgress(st).levels.run?.souls).toBe(3);
    mem.set(PROGRESS_KEY, '{nope');
    expect(loadProgress(st)).toEqual(emptyProgress());
    expect(() => saveProgress(emptyProgress(), { setItem: () => { throw new Error('quota'); } })).not.toThrow();
    expect(loadProgress({ getItem: () => { throw new Error('denied'); } })).toEqual(emptyProgress());
  });
});
