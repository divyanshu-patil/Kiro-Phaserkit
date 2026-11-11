// Pure audio layer: sound registry, event->sound mapping, volume/mute/prefs, cooldowns, music switching.
// No Web Audio, no DOM, no clocks: the player, storage and clock are injected.
export type Bus = 'sfx' | 'music';

export interface SoundSpec {
  id: string;
  bus?: Bus;
  /** File key (loaded by the host) or a synth recipe id interpreted by the player. */
  source: { file: string } | { synth: string };
  volume?: number;
  /** Minimum ms between plays of this sound (anti-spam). */
  cooldownMs?: number;
  /** Alternates picked round-robin (deterministic). */
  variants?: number;
  loop?: boolean;
}

export interface AudioPlayer {
  play(spec: SoundSpec, opts: { volume: number; variant: number }): void;
  startMusic(spec: SoundSpec, opts: { volume: number; fadeMs: number }): void;
  stopMusic(fadeMs: number): void;
  setMusicVolume(volume: number): void;
  dispose(): void;
}
export interface AudioStorage { get(key: string): string | null; set(key: string, value: string): void }

export interface AudioPrefs { master: number; music: number; sfx: number; muted: boolean }
export const defaultPrefs: AudioPrefs = { master: 0.8, music: 0.5, sfx: 0.8, muted: false };

/** Maps gameplay events (strings emitted by components/scenes) to sound ids. First match wins: `event:comp` then `event`. */
export type AudioMap = Record<string, string | string[]>;

export interface AudioController {
  register(spec: SoundSpec): void;
  registerAll(specs: SoundSpec[]): void;
  setMap(map: AudioMap): void;
  /** Play by sound id. Returns false when throttled, muted or unknown. */
  play(id: string): boolean;
  /** Dispatch a gameplay event through the map. */
  event(type: string, comp?: string): boolean;
  playMusic(id: string | null, fadeMs?: number): void;
  prefs(): AudioPrefs;
  setPrefs(p: Partial<AudioPrefs>): void;
  readonly currentMusic: string | null;
  dispose(): void;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function createAudioController(deps: { player: AudioPlayer; storage?: AudioStorage; now: () => number; storageKey?: string }): AudioController {
  const key = deps.storageKey ?? 'phaserkit:audio';
  const sounds = new Map<string, SoundSpec>();
  const last = new Map<string, number>();
  const rr = new Map<string, number>();
  let map: AudioMap = {};
  let prefs: AudioPrefs = { ...defaultPrefs };
  let music: string | null = null;
  let disposed = false;
  try { const raw = deps.storage?.get(key); if (raw) prefs = { ...prefs, ...(JSON.parse(raw) as Partial<AudioPrefs>) }; } catch { /* corrupt prefs: keep defaults */ }
  const vol = (bus: Bus) => (prefs.muted ? 0 : clamp01(prefs.master) * clamp01(bus === 'music' ? prefs.music : prefs.sfx));

  const c: AudioController = {
    register(spec) { sounds.set(spec.id, spec); },
    registerAll(specs) { specs.forEach((s) => sounds.set(s.id, s)); },
    setMap(m) { map = m; },
    play(id) {
      const spec = sounds.get(id);
      if (!spec || disposed || spec.bus === 'music') return false;
      const v = vol('sfx') * (spec.volume ?? 1);
      if (v <= 0) return false;
      const t = deps.now();
      const prev = last.get(id);
      if (prev !== undefined && t - prev < (spec.cooldownMs ?? 40)) return false;
      last.set(id, t);
      const n = spec.variants && spec.variants > 1 ? (rr.get(id) ?? 0) : 0;
      if (spec.variants && spec.variants > 1) rr.set(id, (n + 1) % spec.variants);
      deps.player.play(spec, { volume: v, variant: n });
      return true;
    },
    event(type, comp) {
      const hit = (comp !== undefined ? map[`${type}:${comp}`] : undefined) ?? map[type];
      if (!hit) return false;
      const ids = Array.isArray(hit) ? hit : [hit];
      let any = false;
      for (const id of ids) any = c.play(id) || any;
      return any;
    },
    playMusic(id, fadeMs = 600) {
      if (disposed || id === music) return;
      music = id;
      if (id === null) { deps.player.stopMusic(fadeMs); return; }
      const spec = sounds.get(id); if (!spec) return;
      deps.player.startMusic(spec, { volume: vol('music') * (spec.volume ?? 1), fadeMs });
    },
    prefs: () => ({ ...prefs }),
    setPrefs(p) {
      prefs = { ...prefs, ...p, master: clamp01(p.master ?? prefs.master), music: clamp01(p.music ?? prefs.music), sfx: clamp01(p.sfx ?? prefs.sfx) };
      try { deps.storage?.set(key, JSON.stringify(prefs)); } catch { /* storage unavailable */ }
      if (music) deps.player.setMusicVolume(vol('music') * (sounds.get(music)?.volume ?? 1));
    },
    get currentMusic() { return music; },
    dispose() { if (disposed) return; disposed = true; deps.player.stopMusic(0); deps.player.dispose(); sounds.clear(); last.clear(); },
  };
  return c;
}

// Pure default sound registry + event map (Web Audio player lives in ./web, a separate subpath).
export { defaultAudioMap, defaultSounds } from './synth-recipes.js';
