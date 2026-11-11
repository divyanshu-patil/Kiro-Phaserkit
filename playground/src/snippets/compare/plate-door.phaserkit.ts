// PhaserKit: pressure plate + door. A shared channel connects them; plate/door sprites animate from the skin.
import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'plate-door-phaserkit',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('pressure-plate', 120, 244, { channel: 'A' });
    rt.add('door', 360, 240, { channel: 'A' });
    rt.add('door', 360, 208, { channel: 'A' });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, p.worldY));
    this.add.text(8, 8, 'click: drop a crate on the plate', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
