// Plain Phaser 4: a conveyor belt. Per-frame "is it standing on the belt" polling and the belt speed are yours.
import * as Phaser from 'phaser';

const BELT_SPEED = 90;

export const scene = {
  key: 'conveyor-traditional',
  create(this: Phaser.Scene) {
    const body = (r: Phaser.GameObjects.Rectangle, isStatic = false) => { this.physics.add.existing(r, isStatic); return r; };
    const floor = body(this.add.rectangle(240, 272, 480, 32, 0x3a3f55), true);
    const belt = body(this.add.rectangle(240, 246, 192, 20, 0x4f6fb5), true);
    const crates: Phaser.GameObjects.Rectangle[] = [];
    this.physics.add.collider(crates, [floor, belt]);

    this.events.on('update', () => {
      for (const c of crates) {
        const b = c.body as Phaser.Physics.Arcade.Body;
        if (b.blocked.down && this.physics.overlap(c, belt)) b.setVelocityX(BELT_SPEED);
      }
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => crates.push(body(this.add.rectangle(p.worldX, 60, 28, 28, 0xb08850))));
    this.add.text(8, 8, 'click: drop a crate on the belt', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
