// Public entry point for phaserkit/bridge.
// Pure TypeScript — no React, Phaser or DOM dependencies.
export { createGameBridge } from './bridge.js';
export type {
  GameBridge,
  GameEvent,
  GameCommand,
  NarrowedEvent,
  CreateGameBridgeOptions,
} from './bridge.js';
