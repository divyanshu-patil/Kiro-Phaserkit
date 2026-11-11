// PhaserKit: the same barrel. The component carries its own blast, falloff, breakables and chain reaction.
import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'barrel-phaserkit',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    const barrel = rt.add('explosive-barrel', 200, 242);
    rt.add('crate', 250, 242);
    rt.add('magnetic-object', 290, 242);
    rt.add('magnetic-object', 250, 210);

    barrel.sprite.setInteractive().on('pointerdown', () => { barrel.props.ignited = true; });
    rt.on('exploded', () => this.cameras.main.shake(200, 0.01));
    this.add.text(8, 8, 'click the barrel', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
