// Campaign progress in localStorage. Every access is guarded: private mode or blocked storage just means no saving.
export interface LevelRecord { stars: number; moves: number; sparks: number; /** sparks available in the level */ of: number }
export interface Progress { best: Record<number, LevelRecord>; last: number; endingSeen: boolean }

export const PROGRESS_KEY = 'elemental-escape:progress:v1';
export const emptyProgress = (): Progress => ({ best: {}, last: 0, endingSeen: false });

export function loadProgress(storage: Pick<Storage, 'getItem'> | undefined = safeStorage()): Progress {
  try {
    const raw = storage?.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    return { best: p.best && typeof p.best === 'object' ? p.best : {}, last: Number(p.last) || 0, endingSeen: p.endingSeen === true };
  } catch { return emptyProgress(); }
}

export function saveProgress(p: Progress, storage: Pick<Storage, 'setItem'> | undefined = safeStorage()): void {
  try { storage?.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ }
}

/** Keep the best stars/sparks/moves per level (pure). */
export function recordWin(p: Progress, index: number, win: LevelRecord): Progress {
  const prev = p.best[index];
  const best: LevelRecord = prev
    ? { stars: Math.max(prev.stars, win.stars), sparks: Math.max(prev.sparks, win.sparks), moves: Math.min(prev.moves, win.moves), of: win.of }
    : win;
  return { ...p, best: { ...p.best, [index]: best }, last: index };
}

/** Level 0 is always open; others unlock when the previous level has been finished. */
export const isUnlocked = (p: Progress, index: number): boolean => index === 0 || p.best[index - 1] !== undefined;
export const totalStars = (p: Progress): number => Object.values(p.best).reduce((n, r) => n + r.stars, 0);

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}
