// Graveyard Dash presentation table. This is the ONLY file in apps/platformer allowed to name shared component ids:
// terrain characters -> components, per-component art overrides, and the frames for game-specific actors and props.
// Everything else (scene, UI) consumes these tables and the registry and never branches on a component id.
import { animKey, defaultSkin, type SkinEntry } from 'phaserkit/skin';
import { defaultIntros, mergeIntros } from 'phaserkit/intros';

/** Level terrain legend (see levelFormat.TERRAIN_CHARS). '=' (one-way plank) is game-specific and built by the scene. */
export const TERRAIN_LEGEND: Record<string, string> = {
  '#': 'wall', I: 'ice', W: 'water', F: 'fire', '^': 'spikes', X: 'cracked-wall', B: 'brush',
};
/** Terrain character that the scene renders as a one-way plank. */
export const ONE_WAY = '=';
/** Terrain character that gets autotiled grass/dirt frames. */
export const GROUND = '#';

const NIGHT = defaultSkin.nightTint;
/** Only terrain is themed (night-tinted wall). Shared components keep the kit's art/colours identical to Elemental Escape;
 *  the night mood comes from scene-level lighting (dark overlay + glows) in run.ts. */
export const SKIN_OVERRIDES: Record<string, Partial<SkinEntry>> = { wall: { tint: NIGHT } };

/** Autotile frames in `kit-platformer` for solid ground. top = [single, left, mid, right] grass caps; body = the 2x2 dirt block (x%2, y%2). */
export const GROUND_FRAMES = { top: [0, 1, 2, 3], body: [4, 5, 24, 25] } as const;
export const PLANK_FRAMES = { left: 48, mid: 49, right: 50 } as const;
export const MOVER_FRAME = 6;
/** Component the boss throws (a shared component, spawned through the runtime like any other object). */
export const PROJECTILE = 'explosive-barrel';
export const NIGHT_TINT = NIGHT;
/** Tag -> glow colour: lights are chosen by component TAGS from the registry, never by id. */
export const TAG_GLOW: Record<string, number> = { hot: 0xff8a3d, charged: 0xb48cff, portal: 0x7fd0ff, collectible: 0xffe27a };

export const PLAYER_SKIN = {
  texture: 'kit-chars', frame: 0, scale: 0.8, tint: 0xd6dcff,
  anims: { idle: animKey('player', 'idle', 'platformer'), run: animKey('player', 'run', 'platformer') },
} as const;

export interface ActorSkin { texture: string; frame: number; scale: number; body: [number, number]; anim?: string; tint?: number; flies?: boolean }
/** Keyed by enemy kind (levelFormat.ENEMY_KINDS). Body sizes are in world px. */
export const ENEMY_SKIN: Record<string, ActorSkin> = {
  bat: { texture: 'kit-chars', frame: 24, scale: 0.9, body: [14, 10], anim: animKey('bat', 'fly', 'platformer'), flies: true },
  skeleton: { texture: 'kit-dungeon', frame: 86, scale: 1.15, body: [10, 15], tint: 0xe0e4ff },
  ghost: { texture: 'kit-dungeon', frame: 121, scale: 1.2, body: [11, 14], tint: 0xcfd8ff, flies: true },
  gravedigger: { texture: 'kit-dungeon', frame: 111, scale: 2.5, body: [22, 32], tint: 0xc8c8e0 },
};

export const PROPS = {
  checkpoint: { texture: 'kit-platformer', frame: 129 },
  goalTop: { texture: 'kit-platformer', frame: 130 },
  goalBottom: { texture: 'kit-platformer', frame: 150 },
  barrel: { texture: 'kit-dungeon', frame: 82 },
  tombs: [64, 65],
} as const;

/** Music per world (1-4) and for the boss level. */
export const WORLD_MUSIC: Record<number, string> = { 1: 'graveyard-1', 2: 'graveyard-2', 3: 'graveyard-3', 4: 'graveyard-4' };
export const BOSS_MUSIC = 'boss';
export const MENU_MUSIC = 'menu';

/** Intro ids that are not components: checkpoint lamps and moving platforms (enemies use their kind). */
export const CHECKPOINT_INTRO = 'checkpoint';
export const MOVER_INTRO = 'moving-platform';
/** Object intro cards for Graveyard Dash: kit defaults reworded for real-time play, plus enemies and props. */
export const DASH_INTROS = mergeIntros(defaultIntros, {
  spring: { how: 'Land on it to bounce much higher than a jump.' },
  crate: { how: 'Walk into it to push it. Stand on it to reach higher ledges.' },
  bat: { name: 'Bat', sprite: { texture: 'kit-chars', frame: 24, frames: [24, 25, 26, 25], fps: 8 }, demo: 'float', what: 'A bat that circles in the air.', how: 'Stomp it from above, or catch it in an explosion.', watch: 'When it shakes, it is about to swoop at where you are standing.' },
  ghost: { name: 'Ghost', sprite: { texture: 'kit-dungeon', frame: 121 }, demo: 'float', what: 'A ghost that slowly drifts after you.', how: 'Keep moving. A blast or a charged crystal stuns it for a while.', watch: 'It cannot be defeated, and stomps pass right through it.' },
  skeleton: { name: 'Skeleton', sprite: { texture: 'kit-dungeon', frame: 86 }, demo: 'push', what: 'A skeleton that patrols back and forth.', how: 'Stomp it, or blow it up.', watch: 'When it spots you it winds up and charges.' },
  gravedigger: { name: 'The Gravedigger', sprite: { texture: 'kit-dungeon', frame: 111 }, demo: 'burst', what: 'The boss of the graveyard. It throws explosive barrels.', how: 'Only explosions hurt it: get it caught in a blast three times.', watch: 'It throws faster after every hit.' },
  [CHECKPOINT_INTRO]: { name: 'Checkpoint', sprite: { texture: 'kit-platformer', frame: PROPS.checkpoint.frame }, demo: 'flicker', what: 'A lamp that lights when you pass.', how: 'Run past it to light it. If you fall, you come back at the last lamp you lit.' },
  [MOVER_INTRO]: { name: 'Moving Platform', sprite: { texture: 'kit-platformer', frame: MOVER_FRAME }, demo: 'slide', what: 'A platform that travels back and forth.', how: 'Stand on it and it carries you.', watch: 'Time your jump off before it turns.' },
});
