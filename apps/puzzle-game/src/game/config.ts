import * as Phaser from 'phaser';
import { createEscapeScene } from './EscapeScene.js';

export function createEscapeGameConfig(overrides?: Partial<Phaser.Types.Core.GameConfig>): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    backgroundColor: '#1d0f0a',
    pixelArt: true,
    audio: { noAudio: true }, // the app plays its own audio through phaserkit/audio
    roundPixels: true,
    scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.NO_CENTER },
    scene: [createEscapeScene()],
    ...overrides,
  };
}
