import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import { boostPad } from './boost-pad';

export const scene = {
  key: 'custom-component',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const registry = createDefaultComponentRegistry();
    registry.use(boostPad);                                              // behaviors first, then components
    const rt = createPlatformerRuntime(this, { registry, tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    for (let i = 0; i < 4; i++) rt.add('boost-pad', 176 + i * 32, 240, { dir: 'R' });
    rt.add('wall', 400, 240);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', Math.min(p.worldX, 200), 60));
    this.add.text(8, 8, 'click: drop a crate; the pad accelerates it', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
