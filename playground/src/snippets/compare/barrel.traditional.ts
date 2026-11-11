// Plain Phaser 4: an explosive barrel. You write the blast, the falloff, the breakables and the juice yourself.
import * as Phaser from 'phaser';

const RADIUS = 96;

export const scene = {
  key: 'barrel-traditional',
  create(this: Phaser.Scene) {
    const box = (x: number, y: number, color: number) => {
      const r = this.add.rectangle(x, y, 28, 28, color);
      this.physics.add.existing(r);
      return r as Phaser.GameObjects.Rectangle & { body: Phaser.Physics.Arcade.Body };
    };
    const floor = this.add.rectangle(240, 272, 480, 32, 0x3a3f55);
    this.physics.add.existing(floor, true);

    const barrel = box(200, 242, 0xc0392b);
    const wood = box(250, 242, 0xb08850);          // breakable
    const metal = [box(290, 242, 0x8ea0b8), box(250, 212, 0x8ea0b8)]; // only pushed
    const bodies = [barrel, wood, ...metal];
    this.physics.add.collider(bodies, floor);
    this.physics.add.collider(bodies, bodies);

    let exploded = false;
    const explode = () => {
      if (exploded) return;
      exploded = true;
      this.cameras.main.shake(200, 0.01);
      const blast = this.add.circle(barrel.x, barrel.y, 8, 0xffc34d, 0.9);
      this.tweens.add({ targets: blast, radius: RADIUS, alpha: 0, duration: 300, onComplete: () => blast.destroy() });
      for (const b of [wood, ...metal]) {
        const d = Phaser.Math.Distance.Between(barrel.x, barrel.y, b.x, b.y);
        if (d > RADIUS) continue;
        if (b === wood) { b.destroy(); continue; }
        const k = 1 - d / RADIUS;
        const a = Phaser.Math.Angle.Between(barrel.x, barrel.y, b.x, b.y);
        b.body.setVelocity(Math.cos(a) * 520 * k, Math.sin(a) * 520 * k - 120 * k);
      }
      barrel.destroy();
    };
    barrel.setInteractive().on('pointerdown', explode);
    this.add.text(8, 8, 'click the barrel', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
