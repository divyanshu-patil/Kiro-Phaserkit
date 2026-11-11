// Grid adapter entry point: pure, turn-based interpretation of block effects.

export {
  createWorld,
  createGridContext,
  cloneWorld,
  hasSurfaceEffect,
  isGridPassable,
  DIRECTIONS,
} from './world.js';
export type { GridWorld, GridEvent, GridContext, Dir } from './world.js';
export { move } from './move.js';
export { push, undo } from './history.js';

// v2 component-based engine (additive; the block adapter above is unchanged).
export { buildScene, parseGridLevel, GridLevelSchema, defaultTerrainLegend } from './scene.js';
export type { GridScene, GridLevel, GridObject, GridEvent as SceneEvent, Dir as SceneDir, GridBehavior, GridBehaviorContext } from './scene.js';
export { createScene, resolveTurn, refreshScene, cloneScene } from './turn.js';
export { gridBehaviors } from './behaviors.js';
