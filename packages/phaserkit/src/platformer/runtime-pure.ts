// Pure helpers for the Phaser platformer runtime (no Phaser import): surface merge, power channels, emitter.
import type { PSurface } from './context.js';

/** Merge two surfaces touching one body: lowest drag wins (ice beats floor), belts add, strongest liquid wins. */
export function mergeSurface(a: PSurface | undefined, b: PSurface): PSurface {
  if (!a) return { ...b };
  const out: PSurface = { ...a };
  if (b.drag !== undefined) out.drag = Math.min(a.drag ?? Infinity, b.drag);
  if (b.belt !== undefined) out.belt = (a.belt ?? 0) + b.belt;
  if (b.swim) out.swim = a.swim ? { drag: Math.max(a.swim.drag, b.swim.drag), buoyancy: Math.max(a.swim.buoyancy, b.swim.buoyancy) } : { ...b.swim };
  return out;
}

/** Per-frame power channels: reset at frame start, raised by plates/crystals, read by gates. */
export function createPowerChannels() {
  let on = new Set<string>();
  return { reset: () => { on = new Set(); }, power: (ch: string) => { on.add(ch); }, isPowered: (ch: string) => on.has(ch) };
}

export type Unsub = () => void;
export function createEmitter<T = Record<string, unknown>>() {
  const map = new Map<string, Set<(d: T) => void>>();
  return {
    on(type: string, cb: (d: T) => void): Unsub { let s = map.get(type); if (!s) map.set(type, (s = new Set())); s.add(cb); return () => { s!.delete(cb); }; },
    emit(type: string, d: T) { for (const cb of [...(map.get(type) ?? [])]) cb(d); },
    clear() { map.clear(); },
  };
}
