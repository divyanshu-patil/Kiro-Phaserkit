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

// Phaser Arcade runtime for the component registry (works in an unmodified user scene).
export { createPlatformerRuntime } from './runtime.js';
export type { PlatformerRuntime, RuntimeOptions, Handle, LevelObject, RuntimeEvent } from './runtime.js';
export { mergeSurface, createPowerChannels } from './runtime-pure.js';
export type { PBody, PSurface, PlatformerCtx, PlatformerWorld } from './context.js';

// Opt-in presentation helpers (particles, night backdrop, glow, audio binding) for plain Phaser scenes.
export { createFx, createGlow, createNightBackdrop, bindRuntimeAudio, ensureCanvasTexture } from './presentation.js';
export { highlightSprites, type HighlightOptions } from '../view/highlight.js';
export type { Fx, FxKind, FxBurstOptions, GlowOptions, Backdrop, BackdropOptions } from './presentation.js';
