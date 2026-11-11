// Platformer adapter entry point.
// Importing this module also loads the Phaser glue. Pure-only consumers (tests,
// conformance, servers) should import ./resolve.js or ./interaction.js directly.

export {
  resolveEffect,
  GRAVITY,
  BASE_DRAG,
  LAUNCH_UNIT,
  CONVEYOR_UNIT,
} from './resolve.js';
export type { ActorState, ActorDelta, ResolveContext } from './resolve.js';
export { createInteractionTicker } from './interaction.js';
export type { InteractionTicker } from './interaction.js';
export { buildLevel } from './phaser-glue.js';
export type {
  BuildOptions,
  BuiltLevel,
  Skin,
  SkinEntry,
} from './phaser-glue.js';
