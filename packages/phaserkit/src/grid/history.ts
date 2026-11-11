// Undo history for the grid adapter.
// This is pure TypeScript with no Phaser dependency.

import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import { cloneWorld, type GridWorld } from './world.js';

// Record the world before a move. Worlds are treated as immutable, but the
// snapshot is cloned so later changes to the caller's object cannot rewrite
// history.
export function push(history: GridWorld[], world: GridWorld): GridWorld[] {
  return [...history, cloneWorld(world)];
}

// Restore the most recent snapshot and return the shortened history. Undo does
// not mutate the supplied array or the stored world.
export function undo(history: GridWorld[]): {
  world: GridWorld;
  history: GridWorld[];
} {
  if (history.length === 0) {
    throw new PhaserKitError(
      PhaserKitErrorCode.EMPTY_HISTORY,
      'Cannot undo: the move history is empty'
    );
  }

  const previous = history[history.length - 1];
  return {
    world: cloneWorld(previous),
    history: history.slice(0, -1),
  };
}
