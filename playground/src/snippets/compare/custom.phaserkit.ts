// PhaserKit: the same crystal as a plugin. registry.use() registers its behaviors + component; every
// adapter now knows it. The plate/door wiring is just a channel name.
import * as Phaser from 'phaser';
import { chargedCrystalPlugin, createDefaultComponentRegistry } from 'phaserkit/components';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'custom-phaserkit',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const registry = createDefaultComponentRegistry({ crystal: false });
    registry.use(chargedCrystalPlugin);
    const rt = createPlatformerRuntime(this, { registry, tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('pressure-plate', 120, 246, { channel: 'A' });
    rt.add('door', 400, 240, { channel: 'A' });
    rt.add('door', 400, 208, { channel: 'A' });

    let crystal = rt.add('charged-crystal', 240, 240, { radius: 3 });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      crystal.remove();
      crystal = rt.add('charged-crystal', p.worldX, 240, { radius: 3 });
    });
    this.add.text(8, 8, 'click: move the crystal near the plate', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
