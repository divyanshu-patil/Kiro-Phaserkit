// Plain Phaser 4: pressure plate + door. Overlap polling, the open/close state and the visuals are all yours.
import * as Phaser from 'phaser';

export const scene = {
  key: 'plate-door-traditional',
  create(this: Phaser.Scene) {
    const body = (r: Phaser.GameObjects.Rectangle, isStatic = false) => { this.physics.add.existing(r, isStatic); return r; };
    const floor = body(this.add.rectangle(240, 272, 480, 32, 0x3a3f55), true);
    const plate = body(this.add.rectangle(120, 252, 40, 8, 0xd9b44a), true);
    const door = body(this.add.rectangle(360, 224, 24, 64, 0x6d5acd), true);
    const crates: Phaser.GameObjects.Rectangle[] = [];

    this.physics.add.collider(crates, floor);
    this.physics.add.collider(crates, door);
    this.physics.add.collider(crates, crates);

    let open = false;
    this.events.on('update', () => {
      const pressed = this.physics.overlap(plate, crates);
      if (pressed === open) return;
      open = pressed;
      (door.body as Phaser.Physics.Arcade.StaticBody).enable = !open;
      door.setAlpha(open ? 0.25 : 1);
      plate.setScale(1, open ? 0.5 : 1);
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const c = body(this.add.rectangle(p.worldX, p.worldY, 28, 28, 0xb08850));
      crates.push(c);
    });
    this.add.text(8, 8, 'click: drop a crate on the plate', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
