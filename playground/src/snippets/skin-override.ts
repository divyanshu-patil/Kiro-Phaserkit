// Skin overrides: the same logical component, drawn with different art. Keyed by component id (or logical asset id).
import { defaultSkin, type SkinEntry } from 'phaserkit/skin';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import type * as Phaser from 'phaser';

// Platformer: a Partial<SkinEntry> is merged over defaultSkin.platformer.
export function platformerWithSkin(scene: Phaser.Scene) {
  return createPlatformerRuntime(scene, {
    skin: { crate: { texture: 'kit-dungeon', frame: 75, tint: 0xffcc88, scale: 1.2, anims: {}, states: {} } },
  });
}

// Grid: entries are full SkinEntry values merged over defaultSkin.grid (createGridView's `skin` option).
export const gridSkin: Record<string, SkinEntry> = {
  crate: { ...defaultSkin.grid.crate, texture: 'kit-dungeon', frame: 75, tint: 0xffcc88, scale: 1.2, anims: {}, states: {} },
};
