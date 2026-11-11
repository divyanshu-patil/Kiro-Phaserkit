import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

// Two components never reference each other. They share a channel name; the runtime settles power each frame.
export const scene = {
  key: 'interaction',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('pressure-plate', 120, 246, { channel: 'A' });
    rt.add('door', 360, 240, { channel: 'A' });
    rt.add('door', 360, 208, { channel: 'A' });

    const status = this.add.text(8, 8, 'door: closed', { fontSize: '12px', color: '#fff' });
    rt.on('door_opened', () => status.setText('door: open'));
    rt.on('door_closed', () => status.setText('door: closed'));
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, p.worldY));
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
