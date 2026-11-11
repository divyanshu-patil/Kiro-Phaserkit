// Grid adapter entry point: pure, turn-based interpretation of block effects.

export { createWorld, createGridContext, DIRECTIONS } from './world.js';
export type { GridWorld, GridEvent, GridContext, Dir } from './world.js';
export { move } from './move.js';
