// Pure data: logical asset id -> texture/frame/animation. No Phaser import, so it can be tested and reused by any renderer.
// Sizing contract: draw at `cell / skin.cell[adapter] * entry.scale` (scale 1 = the sprite's native pixel size relative to the adapter's cell).

export type SkinTexture = 'kit-elements' | 'kit-dungeon' | 'kit-platformer' | 'kit-chars' | 'kit-bg';
export interface SkinAnim { frames: number[]; fps: number; loop?: boolean }
export interface SkinEntry {
  texture: SkinTexture;
  /** Default (static / first) frame index in the texture. */
  frame: number;
  /** Named animations (frame indices are absolute in `texture`). Registered as `kit:<id>:<name>` (platformer: `kit:platformer:<id>:<name>`). */
  anims?: Record<string, SkinAnim>;
  /** Named static variants, e.g. door open, plate down, receiver on. */
  states?: Record<string, number>;
  origin?: [number, number];
  scale?: number;
  tint?: number;
}
export interface Skin {
  /** Native cell size the adapters lay out with. */
  cell: { grid: number; platformer: number };
  /** Multiply-tint for a dark, spooky level (graveyard). */
  nightTint: number;
  grid: Record<string, SkinEntry>;
  platformer: Record<string, SkinEntry>;
}

/** Texture frame sizes (must match the loader). */
export const textureFrames: Record<SkinTexture, { frameWidth: number; frameHeight: number }> = {
  'kit-elements': { frameWidth: 16, frameHeight: 16 },
  'kit-dungeon': { frameWidth: 16, frameHeight: 16 },
  'kit-platformer': { frameWidth: 18, frameHeight: 18 },
  'kit-chars': { frameWidth: 24, frameHeight: 24 },
  'kit-bg': { frameWidth: 24, frameHeight: 24 },
};
/** Atlas key for the generated UI sheet (frames named in `uiFrames`). */
export const UI_TEXTURE = 'kit-ui';
export const uiFrames = ['panel', 'button', 'button-down', 'heart-full', 'heart-empty', 'star-full', 'star-empty', 'soul', 'arrow-up', 'arrow-right', 'arrow-down', 'arrow-left', 'pause', 'play', 'undo', 'restart', 'sound-on', 'sound-off'] as const;

/** Layout of generated `elements.png` (mirrors assets/generated/elements.json; a test keeps them in sync). */
export const elementLayout = {
  fire: { start: 0, frames: 4, fps: 8 }, water: { start: 4, frames: 4, fps: 4 }, ice: { start: 8, frames: 4, fps: 3 }, 'frost-vent': { start: 12, frames: 2, fps: 3 },
  brush: { start: 14, frames: 1, fps: 0 }, 'cracked-wall': { start: 15, frames: 1, fps: 0 }, spikes: { start: 16, frames: 1, fps: 0 }, plate: { start: 17, frames: 2, fps: 0 },
  spark: { start: 19, frames: 4, fps: 6 }, portal: { start: 23, frames: 4, fps: 8 }, emitter: { start: 27, frames: 1, fps: 0 }, mirror: { start: 28, frames: 1, fps: 0 },
  receiver: { start: 29, frames: 2, fps: 0 }, magnet: { start: 31, frames: 2, fps: 3 }, crystal: { start: 33, frames: 3, fps: 5 }, conveyor: { start: 36, frames: 4, fps: 10 },
  spring: { start: 40, frames: 2, fps: 12 }, door: { start: 42, frames: 2, fps: 0 }, explosion: { start: 44, frames: 6, fps: 14 }, smoke: { start: 50, frames: 3, fps: 6 },
  ember: { start: 53, frames: 1, fps: 0 }, beam: { start: 54, frames: 2, fps: 12 }, 'metal-crate': { start: 56, frames: 1, fps: 0 }, exit: { start: 57, frames: 4, fps: 6 }, torch: { start: 61, frames: 3, fps: 8 },
} as const;
type El = keyof typeof elementLayout;

const range = (start: number, n: number) => Array.from({ length: n }, (_, i) => start + i);
const el = (id: El, extra: Partial<SkinEntry> = {}, scale = 1): SkinEntry => {
  const l = elementLayout[id];
  return { texture: 'kit-elements', frame: l.start, origin: [0.5, 0.5], scale, ...(l.frames > 1 && l.fps > 0 ? { anims: { idle: { frames: range(l.start, l.frames), fps: l.fps, loop: true } } } : {}), ...extra };
};
const tile = (texture: SkinTexture, frame: number, extra: Partial<SkinEntry> = {}, scale = 1): SkinEntry => ({ texture, frame, origin: [0.5, 0.5], scale, ...extra });
const D = (frame: number, extra: Partial<SkinEntry> = {}, scale = 1) => tile('kit-dungeon', frame, extra, scale);
const T = (frame: number, extra: Partial<SkinEntry> = {}, scale = 1) => tile('kit-platformer', frame, extra, scale);
const C = (frame: number, extra: Partial<SkinEntry> = {}, scale = 1) => tile('kit-chars', frame, { origin: [0.5, 1], ...extra }, scale);

const G = 18 / 16; // generated/dungeon 16px sprites drawn on the platformer's 18px cell
const doorStates = { closed: elementLayout.door.start, open: elementLayout.door.start + 1 };
const plateStates = { up: elementLayout.plate.start, down: elementLayout.plate.start + 1 };
const recvStates = { off: elementLayout.receiver.start, on: elementLayout.receiver.start + 1 };
const springAnim = { launch: { frames: [elementLayout.spring.start + 1, elementLayout.spring.start], fps: 12, loop: false } };
const crystalAnim = { idle: { frames: [33, 34, 35, 34], fps: 5, loop: true } };
const effects = { explosion: el('explosion', { anims: { burst: { frames: range(44, 6), fps: 14, loop: false } } }), smoke: el('smoke', { anims: { puff: { frames: range(50, 3), fps: 6, loop: false } } }), ember: el('ember'), beam: el('beam') };

const gridSkin: Record<string, SkinEntry> = {
  floor: D(0), wall: D(40), 'cracked-wall': el('cracked-wall'),
  fire: el('fire'), water: el('water'), ice: el('ice'), brush: el('brush'), 'frost-vent': el('frost-vent'), spikes: el('spikes'),
  crate: D(73), barrel: D(82), 'metal-crate': el('metal-crate'), magnet: el('magnet'),
  spring: el('spring', { anims: springAnim }), conveyor: el('conveyor', { anims: { run: { frames: range(36, 4), fps: 10, loop: true } } }),
  plate: el('plate', { states: plateStates }), door: el('door', { frame: doorStates.closed, states: doorStates }), portal: el('portal'), spark: el('spark'),
  emitter: el('emitter'), mirror: el('mirror'), receiver: el('receiver', { states: recvStates }), crystal: el('crystal', { anims: crystalAnim }),
  hero: D(85, { origin: [0.5, 0.5] }), player: D(85), skeleton: D(86), ghost: D(121), bat: D(120), spider: D(122), slime: D(108), wizard: D(84),
  chest: D(89, { states: { closed: 89, open: 90 } }), potion: D(114), sword: D(104),
  exit: el('exit'), torch: el('torch'), banner: D(29),
  ...effects,
};

const nightBlue = 0x8a96d8;
const platformerSkin: Record<string, SkinEntry> = {
  floor: T(122), wall: T(2), 'cracked-wall': el('cracked-wall', {}, G),
  fire: el('fire', {}, G), water: el('water', {}, G), ice: el('ice', {}, G), brush: el('brush', {}, G), 'frost-vent': el('frost-vent', {}, G),
  spikes: el('spikes', {}, G),
  crate: D(73, {}, G), barrel: D(82, {}, G), 'metal-crate': el('metal-crate', {}, G), magnet: el('magnet', {}, G),
  spring: el('spring', { anims: springAnim }, G), conveyor: el('conveyor', { anims: { run: { frames: range(36, 4), fps: 10, loop: true } } }, G),
  plate: el('plate', { states: plateStates }, G), door: el('door', { frame: doorStates.closed, states: doorStates }, G), portal: el('portal', {}, G), spark: el('spark', {}, G),
  emitter: el('emitter', {}, G), mirror: el('mirror', {}, G), receiver: el('receiver', { states: recvStates }, G), crystal: el('crystal', { anims: crystalAnim }, G),
  // actors: 24px character sheet (skeleton/ghost/bat reuse dungeon sprites)
  hero: C(0, { anims: { idle: { frames: [0, 1], fps: 3, loop: true }, run: { frames: [0, 1], fps: 8, loop: true } } }),
  player: C(0, { anims: { idle: { frames: [0, 1], fps: 3, loop: true }, run: { frames: [0, 1], fps: 8, loop: true } } }),
  skeleton: D(86, { origin: [0.5, 1] }, G), ghost: D(121, { origin: [0.5, 1] }, G), spider: D(122, { origin: [0.5, 1] }, G), slime: C(18, { anims: { walk: { frames: [18, 19], fps: 5, loop: true } } }),
  bat: D(120, { origin: [0.5, 1] }, G), wizard: D(84, { origin: [0.5, 1] }, G),
  chest: D(89, {}, G), potion: D(114, {}, G), sword: D(104, {}, G),
  exit: el('exit', {}, G), torch: el('torch', {}, G),
  // collectibles / props from the platformer sheet
  coin: T(151, { anims: { spin: { frames: [151, 152, 151, 152], fps: 5, loop: true } } }), gem: T(67), heart: T(44, { states: { full: 44, half: 45, empty: 46 } }), key: T(27),
  checkpoint: T(111, { origin: [0.5, 1], anims: { wave: { frames: [111, 112], fps: 4, loop: true } } }), ladder: T(51),
  // parallax layers: theme variants via `states`
  'bg-sky': { texture: 'kit-bg', frame: 0, states: { day: 0, sunset: 4, forest: 6 }, origin: [0, 0] },
  'bg-hills': { texture: 'kit-bg', frame: 8, states: { day: 8, sunset: 12, forest: 14 }, origin: [0, 0] },
  'bg-ground': { texture: 'kit-bg', frame: 16, states: { day: 16, sunset: 20, forest: 22 }, origin: [0, 0] },
  ...effects,
};

export const defaultSkin: Skin = { cell: { grid: 16, platformer: 18 }, nightTint: nightBlue, grid: gridSkin, platformer: platformerSkin };

/** Phaser animation key for an entry's named animation. */
export const animKey = (id: string, name: string, adapter: 'grid' | 'platformer' = 'grid') => (adapter === 'grid' ? `kit:${id}:${name}` : `kit:platformer:${id}:${name}`);

/** Flat list of every animation the skin defines (id, adapter, key, texture, anim) for the loader. */
export function skinAnimations(skin: Skin = defaultSkin) {
  const out: { key: string; texture: SkinTexture; anim: SkinAnim }[] = [];
  for (const adapter of ['grid', 'platformer'] as const) for (const [id, e] of Object.entries(skin[adapter])) for (const [name, anim] of Object.entries(e.anims ?? {})) out.push({ key: animKey(id, name, adapter), texture: e.texture, anim });
  return out;
}
