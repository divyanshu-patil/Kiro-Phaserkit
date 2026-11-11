// Original procedural sound design (CC0, authored in this repo). Pure data: the Web Audio player in `web.ts` turns these into nodes.
import type { AudioMap, SoundSpec } from './index.js';

export type Wave = 'sine' | 'square' | 'sawtooth' | 'triangle' | 'noise';
export interface FilterSpec { type: 'lowpass' | 'highpass' | 'bandpass'; f: number; f1?: number; q?: number }
export interface Voice {
  wave: Wave;
  /** Start frequency (Hz); sweeps exponentially to `f1` over `dur`. Ignored for noise unless a filter is set. */
  f0: number;
  f1?: number;
  /** Start offset in seconds. */
  at?: number;
  dur: number;
  vol: number;
  /** Attack seconds (default 0.004). */
  atk?: number;
  filter?: FilterSpec;
}
export interface SynthRecipe { id: string; voices: Voice[] }

const t = (wave: Wave, f0: number, f1: number | undefined, dur: number, vol: number, at = 0, atk?: number): Voice => ({ wave, f0, f1, dur, vol, at, atk });
const nz = (dur: number, vol: number, filter: FilterSpec, at = 0, atk?: number): Voice => ({ wave: 'noise', f0: 0, dur, vol, at, atk, filter });
/** Arpeggio of equal-length blips: midi notes -> voices. */
const midiHz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const run = (wave: Wave, notes: number[], gap: number, dur: number, vol: number, at = 0): Voice[] => notes.map((n, i) => t(wave, midiHz(n), undefined, dur, vol, at + i * gap));

export const synthRecipes: SynthRecipe[] = [
  { id: 'step', voices: [t('triangle', 170, 90, 0.07, 0.35), nz(0.04, 0.12, { type: 'lowpass', f: 900 })] },
  { id: 'push', voices: [t('sawtooth', 95, 60, 0.16, 0.22), nz(0.16, 0.22, { type: 'lowpass', f: 500, f1: 220 })] },
  { id: 'slide', voices: [nz(0.32, 0.2, { type: 'bandpass', f: 5200, f1: 2200, q: 2 }, 0, 0.05), t('sine', 2400, 1500, 0.3, 0.05)] },
  { id: 'ignite', voices: [nz(0.38, 0.3, { type: 'bandpass', f: 600, f1: 2600, q: 1.2 }, 0, 0.02), t('sawtooth', 110, 220, 0.3, 0.1)] },
  { id: 'water', voices: [t('sine', 420, 980, 0.12, 0.3), t('sine', 520, 1240, 0.1, 0.22, 0.07), t('sine', 380, 880, 0.12, 0.18, 0.14), nz(0.18, 0.06, { type: 'highpass', f: 3500 })] },
  { id: 'freeze', voices: [...run('sine', [96, 100, 103, 108], 0.05, 0.28, 0.16), nz(0.3, 0.06, { type: 'highpass', f: 6500 }, 0.02)] },
  { id: 'ice-break', voices: [nz(0.22, 0.4, { type: 'highpass', f: 2800 }), t('square', 1800, 700, 0.12, 0.12), ...run('triangle', [100, 93, 98, 88], 0.03, 0.12, 0.12, 0.05)] },
  { id: 'explosion', voices: [nz(0.7, 0.7, { type: 'lowpass', f: 2200, f1: 90 }, 0, 0.002), t('sine', 130, 28, 0.55, 0.65), t('square', 70, 30, 0.35, 0.2)] },
  { id: 'plate', voices: [t('square', 160, 120, 0.06, 0.22), t('triangle', 880, 880, 0.09, 0.2, 0.05), t('triangle', 1320, 1320, 0.12, 0.16, 0.09)] },
  { id: 'door', voices: [t('sawtooth', 70, 55, 0.35, 0.22), nz(0.3, 0.16, { type: 'lowpass', f: 380 }), t('square', 90, 90, 0.05, 0.25, 0.32)] },
  { id: 'portal', voices: [t('sine', 220, 880, 0.5, 0.2, 0, 0.12), t('sine', 227, 910, 0.5, 0.2, 0, 0.12), t('triangle', 880, 330, 0.3, 0.12, 0.35)] },
  { id: 'collect', voices: [t('square', midiHz(84), undefined, 0.07, 0.14), t('square', midiHz(91), undefined, 0.16, 0.14, 0.07), t('sine', midiHz(96), undefined, 0.2, 0.1, 0.07)] },
  { id: 'puzzle-complete', voices: [...run('triangle', [72, 76, 79, 84], 0.09, 0.22, 0.22), ...run('sine', [84, 88, 91, 96], 0.09, 0.3, 0.1, 0.2)] },
  { id: 'victory', voices: [...run('square', [67, 72, 76, 79, 84], 0.1, 0.18, 0.13), t('square', midiHz(84), undefined, 0.5, 0.15, 0.5), t('triangle', midiHz(72), undefined, 0.55, 0.2, 0.5), t('triangle', midiHz(76), undefined, 0.55, 0.12, 0.5)] },
  { id: 'fail', voices: [...run('sawtooth', [67, 63, 60, 55], 0.14, 0.24, 0.13), t('triangle', midiHz(43), undefined, 0.5, 0.2, 0.42)] },
  { id: 'ui-hover', voices: [t('triangle', 1250, 1250, 0.035, 0.1)] },
  { id: 'ui-click', voices: [t('square', 780, 520, 0.05, 0.14), t('triangle', 1170, 1170, 0.06, 0.1, 0.03)] },
  { id: 'land', voices: [t('sine', 130, 50, 0.1, 0.4), nz(0.07, 0.15, { type: 'lowpass', f: 700 })] },
  { id: 'damage', voices: [t('sawtooth', 300, 90, 0.22, 0.25), t('square', 160, 70, 0.2, 0.15), nz(0.1, 0.18, { type: 'bandpass', f: 1500, q: 1 })] },
  { id: 'enemy-defeat', voices: [t('square', 520, 180, 0.14, 0.18), t('square', 780, 260, 0.14, 0.12, 0.05), nz(0.16, 0.2, { type: 'highpass', f: 2200 }, 0.04)] },
  { id: 'crate-scrape', voices: [nz(0.2, 0.22, { type: 'bandpass', f: 380, f1: 260, q: 2 }, 0, 0.03), t('sawtooth', 70, 62, 0.2, 0.12)] },
  { id: 'spring', voices: [t('sine', 180, 780, 0.22, 0.3), t('triangle', 360, 1560, 0.2, 0.14), t('sine', 800, 640, 0.18, 0.12, 0.2)] },
  { id: 'hazard-sizzle', voices: [nz(0.45, 0.18, { type: 'highpass', f: 4800 }, 0, 0.04), nz(0.3, 0.1, { type: 'bandpass', f: 7000, q: 3 }, 0.1)] },
  { id: 'checkpoint', voices: run('triangle', [79, 84, 88], 0.08, 0.3, 0.2).concat(run('sine', [91, 96], 0.08, 0.35, 0.1, 0.1)) },
  { id: 'death', voices: [t('sawtooth', 420, 55, 0.7, 0.22), t('square', 210, 40, 0.7, 0.12), nz(0.5, 0.15, { type: 'lowpass', f: 1400, f1: 120 })] },
  { id: 'respawn', voices: [t('sine', 200, 1000, 0.35, 0.2, 0, 0.1), ...run('triangle', [72, 79, 84], 0.07, 0.18, 0.14, 0.2)] },
];

// ---------------- music ----------------
export interface MusicPattern {
  id: string;
  bpm: number;
  /** MIDI root note and scale steps; sequence values are scale degrees (negatives drop an octave, >= length climbs). */
  root: number;
  scale: number[];
  /** Eighth-note steps (null = rest). All three lanes share one length (a multiple of 8). */
  lead: (number | null)[];
  bass: (number | null)[];
  arp: (number | null)[];
  leadWave: Wave;
  bassWave: Wave;
  arpWave: Wave;
  volume: number;
}

const SC = {
  minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  harmonic: [0, 2, 3, 5, 7, 8, 11], major: [0, 2, 4, 5, 7, 9, 11], penta: [0, 3, 5, 7, 10],
};
/** '0 . 2' -> [0,null,2] ('.' = rest). */
export const seq = (s: string): (number | null)[] => s.trim().split(/\s+/).map((x) => (x === '.' ? null : Number(x)));
/** Scale degree to MIDI note. */
export function degreeToMidi(p: Pick<MusicPattern, 'root' | 'scale'>, d: number): number {
  const n = p.scale.length, oct = Math.floor(d / n), idx = ((d % n) + n) % n;
  return p.root + oct * 12 + p.scale[idx]!;
}

const P = (id: string, bpm: number, root: number, scale: number[], lead: string, bass: string, arp: string, w: [Wave, Wave, Wave], volume = 0.5): MusicPattern => {
  const pat = { id, bpm, root, scale, lead: seq(lead), bass: seq(bass), arp: seq(arp), leadWave: w[0], bassWave: w[1], arpWave: w[2], volume };
  const n = pat.lead.length; if (pat.bass.length !== n || pat.arp.length !== n) throw new Error(`pattern ${id}: lane lengths differ`);
  return pat;
};

export const musicPatterns: MusicPattern[] = [
  P('menu', 84, 57, SC.penta, '4 . . 3 . 2 . .  3 . . 2 . 0 . .  4 . 5 . 4 . 2 .  3 . 2 . 0 . . .', '0 . . . 0 . . .  -2 . . . -2 . . .  -3 . . . -3 . . .  -2 . . . -2 . . .', '0 2 4 2 0 2 4 2  -2 0 2 0 -2 0 2 0  -3 -1 2 -1 -3 -1 2 -1  -2 0 2 0 -2 0 2 0', ['triangle', 'sine', 'triangle'], 0.45),
  P('cellar', 96, 50, SC.dorian, '. . 4 . . . 2 .  . . 3 . . . 1 .  . . 4 . 5 . 4 .  2 . . . . . . .', '0 . 0 . 0 . 0 .  3 . 3 . 3 . 3 .  4 . 4 . 4 . 4 .  0 . 0 . 0 . 0 .', '0 . 2 . 4 . 2 .  3 . 5 . 7 . 5 .  4 . 6 . 8 . 6 .  0 . 2 . 4 . 2 .', ['square', 'triangle', 'square'], 0.4),
  P('frost', 88, 64, SC.lydian, '7 . 6 . 4 . 6 .  7 . 9 . 7 . . .  8 . 7 . 6 . 4 .  2 . 4 . 6 . . .', '0 . . . . . . .  4 . . . . . . .  3 . . . . . . .  4 . . . . . . .', '0 4 7 4 0 4 7 4  4 7 9 7 4 7 9 7  3 6 8 6 3 6 8 6  4 7 9 7 4 7 9 7', ['sine', 'triangle', 'sine'], 0.4),
  P('foundry', 112, 48, SC.phrygian, '4 . 4 . 5 . 4 .  3 . 3 . 1 . . .  4 . 4 . 6 . 5 .  4 . 3 . 1 . 0 .', '0 0 . 0 0 . 0 .  0 0 . 0 0 . 1 .  -2 -2 . -2 -2 . -2 .  0 0 . 0 0 . 1 1', '0 . 3 . 0 . 3 .  0 . 3 . 1 . 4 .  -2 . 1 . -2 . 1 .  0 . 3 . 4 . 3 .', ['sawtooth', 'sawtooth', 'square'], 0.38),
  P('sanctum', 76, 58, SC.harmonic, '. . . 4 . . 6 .  . . 5 . . . 3 .  . . . 4 . . 7 .  6 . . . 4 . . .', '0 . . . . . . .  -3 . . . . . . .  -2 . . . . . . .  -1 . . . . . . .', '0 2 4 7 4 2 0 2  -3 -1 1 4 1 -1 -3 -1  -2 0 2 5 2 0 -2 0  -1 1 3 6 3 1 -1 1', ['sine', 'sine', 'triangle'], 0.4),
  P('graveyard-1', 124, 52, SC.minor, '4 . 4 5 4 . 2 .  3 . 3 4 3 . 1 .  4 . 4 5 6 . 4 .  2 . 3 . 1 . . .', '0 . 0 . 0 . 0 .  -2 . -2 . -2 . -2 .  -1 . -1 . -1 . -1 .  0 . 0 . 0 . 0 .', '0 2 4 2 0 2 4 2  -2 0 2 0 -2 0 2 0  -1 1 3 1 -1 1 3 1  0 2 4 2 0 2 4 2', ['square', 'triangle', 'square'], 0.38),
  P('graveyard-2', 132, 55, SC.dorian, '. 4 5 6 4 . 2 .  . 3 4 5 3 . 1 .  . 4 5 6 8 . 7 .  6 . 4 . 2 . . .', '0 . 0 0 . 0 0 .  3 . 3 3 . 3 3 .  4 . 4 4 . 4 4 .  0 . 0 0 . 0 0 .', '0 . 4 . 0 . 4 .  3 . 6 . 3 . 6 .  4 . 7 . 4 . 7 .  0 . 4 . 2 . 4 .', ['square', 'sawtooth', 'triangle'], 0.38),
  P('graveyard-3', 138, 50, SC.phrygian, '4 4 . 3 . 1 . .  4 4 . 5 . 4 . .  6 6 . 5 . 4 . .  3 . 1 . 0 . . .', '0 . 0 . 1 . 1 .  0 . 0 . 1 . 1 .  -2 . -2 . -1 . -1 .  0 . 0 . 1 . 0 .', '0 3 5 3 0 3 5 3  1 4 6 4 1 4 6 4  -2 1 3 1 -2 1 3 1  0 3 5 3 4 3 1 3', ['sawtooth', 'triangle', 'square'], 0.36),
  P('graveyard-4', 144, 57, SC.harmonic, '4 . 6 . 4 . 3 .  1 . 3 . 5 . . .  6 . 7 . 6 . 4 .  3 . 1 . 0 . . .', '0 0 0 . 0 0 0 .  -3 -3 -3 . -3 -3 -3 .  -2 -2 -2 . -2 -2 -2 .  0 0 0 . -1 -1 -1 .', '0 2 4 2 0 2 4 2  -3 -1 1 -1 -3 -1 1 -1  -2 0 2 0 -2 0 2 0  0 2 4 6 4 2 0 2', ['square', 'sawtooth', 'square'], 0.36),
  P('boss', 156, 45, SC.minor, '4 4 . 4 . 5 . 4  3 3 . 3 . 4 . 3  4 4 . 4 . 6 . 5  7 . 6 . 4 . 3 .', '0 0 0 0 0 0 0 0  -2 -2 -2 -2 -2 -2 -2 -2  -1 -1 -1 -1 -1 -1 -1 -1  0 0 0 0 1 1 -1 -1', '0 . 2 . 4 . 2 .  -2 . 0 . 2 . 0 .  -1 . 1 . 3 . 1 .  0 . 2 . 4 . 7 .', ['sawtooth', 'sawtooth', 'square'], 0.42),
];

// ---------------- registry ----------------
/** Kenney CC0 files shipped in assets/default/audio (keys = file ids in the player's `files` map). */
export const kenneyFiles = ['jump', 'jump-high', 'coin', 'hurt', 'select', 'throw', 'magic', 'bump', 'disappear', 'gem'] as const;

const cd: Record<string, number> = { step: 70, push: 120, slide: 200, 'crate-scrape': 150, 'hazard-sizzle': 250, 'ui-hover': 60, land: 90, collect: 60 };
const vol: Record<string, number> = { explosion: 0.9, 'ui-hover': 0.5, step: 0.7, victory: 0.8, 'puzzle-complete': 0.8 };

export const defaultSounds: SoundSpec[] = [
  ...synthRecipes.map((r): SoundSpec => ({ id: r.id, source: { synth: r.id }, cooldownMs: cd[r.id] ?? 50, volume: vol[r.id], variants: r.id === 'step' || r.id === 'land' || r.id === 'ui-click' ? 3 : undefined })),
  ...kenneyFiles.map((f): SoundSpec => ({ id: f, source: { file: f }, cooldownMs: f === 'bump' ? 120 : 50, volume: 0.9 })),
  ...musicPatterns.map((p): SoundSpec => ({ id: p.id, bus: 'music', source: { synth: p.id }, loop: true, volume: p.volume })),
];

/** Gameplay event (optionally `event:componentId`) -> sound id. Used as-is or spread and overridden per game. */
export const defaultAudioMap: AudioMap = {
  moved: 'step', pushed: 'push', slid: 'slide', blocked: 'bump', conveyed: 'crate-scrape',
  ignited: 'ignite', burned: 'hazard-sizzle', extinguished: 'water', filled: 'water',
  transformed: 'water', 'transformed:ice': 'freeze', 'transformed:fire': 'ignite',
  exploded: 'explosion', shattered: 'ice-break', frozen: 'freeze',
  door_opened: 'door', door_closed: 'door', plate_pressed: 'plate', plate_released: 'plate',
  teleported: 'portal', collected: 'collect', 'collected:coin': 'coin', 'collected:gem': 'gem',
  launched: 'spring', magnetized: 'magic', charged: 'magic',
  died: 'death', won: 'puzzle-complete', victory: 'victory', failed: 'fail',
  jumped: 'jump', landed: 'land', hurt: 'damage', defeated: 'enemy-defeat', checkpoint: 'checkpoint', respawned: 'respawn', hazard: 'hazard-sizzle',
  ui_hover: 'ui-hover', ui_click: 'ui-click', ui_select: 'select',
};
