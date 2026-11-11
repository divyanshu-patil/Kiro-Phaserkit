// PhaserKit: a conveyor. Direction and speed are instance properties; carried bodies are handled by the runtime.
import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'conveyor-phaserkit',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    for (let i = 0; i < 6; i++) rt.add('conveyor', 144 + i * 32 + 16, 240, { dir: 'R', speed: 2 });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, 60));
    this.add.text(8, 8, 'click: drop a crate on the belt', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
