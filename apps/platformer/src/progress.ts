// Campaign progress persisted in localStorage (React side only; the game never reads it). Pure functions + guarded storage.
export interface LevelRecord { souls: number; bestSeconds: number | null; completed: boolean }
export interface Progress { version: 1; unlocked: number; last: number; levels: Record<string, LevelRecord> }

export const PROGRESS_KEY = 'phaserkit:graveyard-dash:progress';
export const emptyProgress = (): Progress => ({ version: 1, unlocked: 0, last: 0, levels: {} });

export function loadProgress(storage: Pick<Storage, 'getItem'> | undefined = safe()): Progress {
  try {
    const raw = storage?.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const p = JSON.parse(raw) as Partial<Progress>;
    if (p.version !== 1 || typeof p.unlocked !== 'number' || typeof p.levels !== 'object' || !p.levels) return emptyProgress();
    return { version: 1, unlocked: Math.max(0, p.unlocked | 0), last: Math.max(0, (p.last ?? 0) | 0), levels: p.levels };
  } catch { return emptyProgress(); }
}

export function saveProgress(p: Progress, storage: Pick<Storage, 'setItem'> | undefined = safe()): void {
  try { storage?.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch { /* private mode / quota: progress simply is not saved */ }
}

/** Fold a finished level into progress (best souls, best time, unlock the next level). */
export function recordLevel(p: Progress, index: number, id: string, r: { souls: number; seconds: number }, total: number): Progress {
  const prev = p.levels[id];
  const rec: LevelRecord = {
    completed: true,
    souls: Math.max(prev?.souls ?? 0, Math.min(3, r.souls)),
    bestSeconds: prev?.bestSeconds == null ? r.seconds : Math.min(prev.bestSeconds, r.seconds),
  };
  return { ...p, levels: { ...p.levels, [id]: rec }, unlocked: Math.min(total - 1, Math.max(p.unlocked, index + 1)), last: Math.min(total - 1, index + 1) };
}

export const isUnlocked = (p: Progress, index: number) => index <= p.unlocked;
/** Level to resume: the furthest unlocked one. */
export const continueIndex = (p: Progress) => p.unlocked;
export const hasProgress = (p: Progress) => Object.keys(p.levels).length > 0;
export const totalSouls = (p: Progress) => Object.values(p.levels).reduce((n, l) => n + l.souls, 0);
export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function safe(): Storage | undefined { try { return globalThis.localStorage; } catch { return undefined; } }
