// PhaserKit: a launch pad is one component. `power` and `dir` are properties; the animation comes from the skin.
import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'spring-phaserkit',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('spring', 240, 240, { dir: 'U' });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, 60));
    this.add.text(8, 8, 'click: drop a crate on the spring', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
