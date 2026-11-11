// Plain Phaser 4: a launch pad. Overlap callback, "only when falling" guard and squash animation are yours.
import * as Phaser from 'phaser';

export const scene = {
  key: 'spring-traditional',
  create(this: Phaser.Scene) {
    const body = (r: Phaser.GameObjects.Rectangle, isStatic = false) => { this.physics.add.existing(r, isStatic); return r; };
    const floor = body(this.add.rectangle(240, 272, 480, 32, 0x3a3f55), true);
    const spring = body(this.add.rectangle(240, 250, 32, 12, 0x3fb68b), true);
    const crates: Phaser.GameObjects.Rectangle[] = [];
    this.physics.add.collider(crates, floor);

    this.physics.add.overlap(crates, spring, (obj) => {
      const b = (obj as Phaser.GameObjects.Rectangle).body as Phaser.Physics.Arcade.Body;
      if (b.velocity.y < -50) return;            // already going up
      b.setVelocityY(-3 * 190);                  // power 3
      this.tweens.add({ targets: spring, scaleY: 0.5, yoyo: true, duration: 80 });
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => crates.push(body(this.add.rectangle(p.worldX, 60, 28, 28, 0xb08850))));
    this.add.text(8, 8, 'click: drop a crate on the spring', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
