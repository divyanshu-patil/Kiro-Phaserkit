import * as Phaser from 'phaser';
import { scene } from './scene';

new Phaser.Game({
  type: Phaser.AUTO,
  width: 480,
  height: 288,
  parent: 'game',
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 900 } } }, // the platformer runtime needs Arcade
  scene: [scene],
});
