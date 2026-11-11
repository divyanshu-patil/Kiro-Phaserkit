// Plain Phaser 4, grid genre: a spring cell that launches the hero three cells. This is a SECOND implementation
// of "spring": the platformer version (spring.traditional.ts) shares no code with it.
import * as Phaser from 'phaser';

const CELL = 48;
const COLS = 9;

export const scene = {
  key: 'reuse-grid-traditional',
  create(this: Phaser.Scene) {
    const cellX = (c: number) => 24 + c * CELL;
    for (let c = 0; c < COLS; c++) this.add.rectangle(cellX(c), 144, CELL - 2, CELL - 2, 0x2b3045);
    const springCol = 2;
    this.add.rectangle(cellX(springCol), 144, CELL - 10, 12, 0x3fb68b);
    const hero = this.add.rectangle(cellX(0), 144, 28, 28, 0xe8e2c8);

    let col = 0;
    let moving = false;
    const hop = (to: number, ms: number, done: () => void) => {
      this.tweens.add({ targets: hero, x: cellX(to), duration: ms, onComplete: done });
      col = to;
    };
    this.input.on('pointerdown', () => {
      if (moving) return;
      moving = true;
      if (col >= COLS - 1) { hero.x = cellX(0); col = 0; moving = false; return; }
      hop(col + 1, 120, () => {
        if (col === springCol) hop(Math.min(col + 3, COLS - 1), 260, () => { moving = false; });
        else moving = false;
      });
    });
    this.add.text(8, 8, 'click: step right (the spring launches 3 cells)', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
