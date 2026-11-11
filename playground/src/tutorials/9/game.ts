// A tiny complete platformer: spring, plate + door, a collectible and an exit, all from the component registry.
import * as Phaser from 'phaser';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

const T = 32;
const MAP = [
  '................',
  '................',
  '................',
  '................',
  '..........###...',
  '................',
  '................',
  '..............#.',
  '################',
];

export const scene = {
  key: 'mini-game',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: T, autoUpdate: true });
    rt.addTiles(MAP, { '#': 'wall' });
    rt.addMany([
      { comp: 'spring', x: 4, y: 7 },
      { comp: 'spark', x: 11, y: 3 },
      { comp: 'crate', x: 8, y: 7 },
      { comp: 'pressure-plate', x: 10, y: 7, props: { channel: 'A' } },
      { comp: 'door', x: 13, y: 7, props: { channel: 'A' } },
      { comp: 'door', x: 13, y: 6, props: { channel: 'A' } },
    ]);

    const player = this.physics.add.sprite(1.5 * T, 7 * T, 'kit-chars', 0).setScale(1.2).setCollideWorldBounds(true);
    player.setSize(12, 18).setOffset(6, 6);
    rt.setPlayer(player);
    const exit = this.add.zone(15 * T, 7 * T + 16, T, T);
    this.physics.add.existing(exit, true);

    let sparks = 0;
    const hud = this.add.text(8, 8, 'arrows: move/jump. Collect the spark, press the plate, reach the exit.', { fontSize: '11px', color: '#fff' });
    rt.on('collected', () => { sparks += 1; });
    this.physics.add.overlap(player, exit, () => hud.setText(sparks ? 'You win! (restart to play again)' : 'Exit reached, but you missed the spark.'));

    const keys = this.input.keyboard!.createCursorKeys();
    this.events.on('update', () => {
      const body = player.body as Phaser.Physics.Arcade.Body;
      player.setVelocityX(keys.left.isDown ? -150 : keys.right.isDown ? 150 : 0);
      if (keys.up.isDown && body.blocked.down) player.setVelocityY(-340);
    });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
