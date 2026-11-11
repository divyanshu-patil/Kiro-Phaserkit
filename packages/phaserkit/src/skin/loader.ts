// Phaser runtime glue for the default skin. Phaser is only a type import here: the scene passed in does the work.
import type { Scene } from 'phaser';
import { skinAnimations, textureFrames, UI_TEXTURE, type SkinTexture } from './skin-data.js';

/** Literal `new URL(...)` calls so Vite/webpack bundle and fingerprint the files. */
export const defaultTextureUrls: Record<SkinTexture, string> = {
  'kit-elements': new URL('../../assets/generated/elements.png', import.meta.url).href,
  'kit-dungeon': new URL('../../assets/default/tilesets/dungeon/tiny-dungeon-tilemap_packed.png', import.meta.url).href,
  'kit-platformer': new URL('../../assets/default/tilesets/platformer/pixel-platformer-tilemap_packed.png', import.meta.url).href,
  'kit-chars': new URL('../../assets/default/characters/platformer/pixel-platformer-tilemap-characters_packed.png', import.meta.url).href,
  'kit-bg': new URL('../../assets/default/backgrounds/platformer/pixel-platformer-tilemap-backgrounds_packed.png', import.meta.url).href,
};
const uiPng = new URL('../../assets/generated/ui.png', import.meta.url).href;
const uiJson = new URL('../../assets/generated/ui.json', import.meta.url).href;

/** Call in `preload()`. Queues every default sheet (sprite sheets with correct frame sizes + the UI atlas). */
export function preloadDefaultAssets(scene: Scene): void {
  for (const [key, url] of Object.entries(defaultTextureUrls) as [SkinTexture, string][]) {
    if (!scene.textures.exists(key)) scene.load.spritesheet(key, url, textureFrames[key]);
  }
  if (!scene.textures.exists(UI_TEXTURE)) scene.load.atlas(UI_TEXTURE, uiPng, uiJson);
}

/** Call in `create()` (after preload finished). Creates `kit:<id>:<name>` animations (platformer: `kit:platformer:<id>:<name>`). Idempotent. */
export function registerDefaultAnimations(scene: Scene): void {
  for (const { key, texture, anim } of skinAnimations()) {
    if (scene.anims.exists(key)) continue;
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(texture, { frames: anim.frames }), frameRate: anim.fps, repeat: anim.loop === false ? 0 : -1 });
  }
}
