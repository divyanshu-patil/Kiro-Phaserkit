import * as Phaser from 'phaser';
import { CryptScene, type CryptSceneData } from './CryptScene.js';

export function createCryptGameConfig(
  sceneData: CryptSceneData,
  overrides?: Partial<Phaser.Types.Core.GameConfig>
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    backgroundColor: '#0f111a',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    callbacks: {
      preBoot: (game: Phaser.Game) => {
        game.registry.set('cryptSceneData', sceneData);
      },
    },
    scene: [CryptScene],
    ...overrides,
  };
}
