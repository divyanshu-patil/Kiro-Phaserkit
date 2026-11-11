// The landing-page demo: six shared components in one plain Phaser scene. Crates rain down; click the barrel.
import * as Phaser from 'phaser';
import { createPlatformerRuntime, type Handle } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'hero',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('spring', 48, 240);
    for (let i = 0; i < 4; i++) rt.add('conveyor', 112 + i * 32, 240, { dir: 'R', speed: 2 });
    rt.add('pressure-plate', 300, 246, { channel: 'A' });
    rt.add('door', 440, 240, { channel: 'A' });
    rt.add('door', 440, 208, { channel: 'A' });
    rt.add('charged-crystal', 220, 240, { radius: 3 });

    const armBarrel = () => {
      const barrel = rt.add('explosive-barrel', 350, 240);
      barrel.sprite.setInteractive({ useHandCursor: true }).on('pointerdown', () => { barrel.props.ignited = true; });
    };
    armBarrel();
    rt.on('exploded', () => { this.cameras.main.shake(200, 0.008); this.time.delayedCall(1800, armBarrel); });

    const crates: Handle[] = [];
    this.time.addEvent({ delay: 1600, loop: true, callback: () => {
      crates.push(rt.add('crate', 40 + Math.random() * 60, 20));
      if (crates.length > 7) crates.shift()?.remove();
    } });
    this.add.text(8, 8, 'click the barrel', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
