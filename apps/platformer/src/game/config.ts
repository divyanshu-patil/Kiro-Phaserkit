// Phaser game configuration factory for Graveyard Dash (React mounts it through <PhaserGame/>).
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import type { AudioController } from 'phaserkit/audio';
import type { ThemeId } from 'phaserkit/skin';
import { createDashScene, type DashSceneData } from './DashScene.js';
import type { DashBridge } from './bridge.js';
import type { LevelV2 } from '../levelFormat.js';

export interface DashGameOptions {
  readonly bridge?: DashBridge;
  readonly levels: readonly LevelV2[];
  readonly audio?: AudioController;
  readonly initialLevelIndex?: number;
  readonly headless?: boolean;
  readonly theme?: ThemeId;
}

export function createDashGameConfig(o: DashGameOptions): Phaser.Types.Core.GameConfig {
  const data: DashSceneData = { bridge: o.bridge, levels: o.levels, audio: o.audio, initialLevelIndex: o.initialLevelIndex, theme: o.theme, registry: createDefaultComponentRegistry() };
  return {
    type: o.headless ? Phaser.HEADLESS : Phaser.AUTO,
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, // fills the React container at any aspect ratio
    backgroundColor: '#05060f',
    pixelArt: true,
    audio: { noAudio: true }, // sound goes through the kit's AudioController, not Phaser's sound manager
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scene: [createDashScene()],
    callbacks: { preBoot: (game: Phaser.Game) => { game.registry.set('dash', data); } },
  };
}
