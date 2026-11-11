import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'register-configure',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const registry = createDefaultComponentRegistry();
    // Same behavior kind ('launch'), different params, new id. The registry validates the params for you.
    registry.registerComponent({
      ...registry.require('spring'),
      id: 'mega-spring',
      name: 'Mega Spring',
      behaviors: [{ kind: 'launch', params: { power: 6 } }],
    });

    const rt = createPlatformerRuntime(this, { registry, tileSize: 32, autoUpdate: true, skin: { 'mega-spring': { tint: 0xffa640 } } });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('spring', 144, 240);
    rt.add('mega-spring', 336, 240);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX < 240 ? 144 : 336, 40));
    this.add.text(8, 8, 'click left half / right half: drop a crate on spring / mega-spring', { fontSize: '11px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
