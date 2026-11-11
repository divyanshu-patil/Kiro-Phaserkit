// Plain Phaser 4: a custom "charged crystal" that powers a nearby plate, which opens a door.
// Everything (field radius test, power state, door toggle) is hand-wired for this one level.
import * as Phaser from 'phaser';

const RADIUS = 96;

export const scene = {
  key: 'custom-traditional',
  create(this: Phaser.Scene) {
    const stat = (x: number, y: number, w: number, h: number, color: number) => {
      const r = this.add.rectangle(x, y, w, h, color);
      this.physics.add.existing(r, true);
      return r;
    };
    stat(240, 272, 480, 32, 0x3a3f55);
    const plate = stat(120, 252, 40, 8, 0xd9b44a);
    const door = stat(400, 224, 24, 64, 0x6d5acd);
    const crystal = this.add.rectangle(240, 238, 22, 28, 0x57d3ff);
    const field = this.add.circle(crystal.x, crystal.y, RADIUS, 0x57d3ff, 0.08);

    let open = false;
    this.events.on('update', () => {
      const powered = Phaser.Math.Distance.Between(crystal.x, crystal.y, plate.x, plate.y) <= RADIUS;
      if (powered === open) return;
      open = powered;
      (door.body as Phaser.Physics.Arcade.StaticBody).enable = !open;
      door.setAlpha(open ? 0.25 : 1);
    });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { crystal.setPosition(p.worldX, 238); field.setPosition(p.worldX, 238); });
    this.add.text(8, 8, 'click: move the crystal near the plate', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
