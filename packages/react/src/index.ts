// Public API entry point for @phaserkit/react

export { PhaserGame } from './PhaserGame.js';
export { PhaserGameContext, usePhaserGame } from './context.js';
export { useGameSnapshot } from './use-game-snapshot.js';
export { useGameEvent, useGameEvents } from './use-game-event.js';
export { useGameCommand, useGameCommands } from './use-game-command.js';
export { useSceneEvent } from './use-scene-event.js';
export { setupResponsiveResize } from './resize.js';
export type { ResizeOptions, ResizeController } from './resize.js';
export { normalizeConfig } from './normalize-config.js';
export {
  ReactIntegrationError,
  ReactIntegrationErrorCode,
  normalizeError,
} from './errors.js';
export type { PhaserGameHandle, PhaserGameProps } from './types.js';
