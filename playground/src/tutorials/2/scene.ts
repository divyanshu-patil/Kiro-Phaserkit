import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'first-component',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },          // the kit's Kenney sheets
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });

    const crate = rt.add('crate', 240, 40);                              // a Handle: { sprite, body, props, on, remove }
    crate.sprite.setTint(0xffddaa);                                      // plain Phaser from here on
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, p.worldY));
    this.add.text(8, 8, 'click to add crates', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
