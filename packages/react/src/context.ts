import * as React from 'react';
import type { GameCommand, GameEvent } from 'phaserkit/bridge';
import type { PhaserGameHandle } from './types.js';

/**
 * React Context providing the current PhaserGameHandle to child components.
 */
export const PhaserGameContext = React.createContext<PhaserGameHandle<
  unknown,
  GameEvent,
  GameCommand
> | null>(null);

/**
 * Accesses the active PhaserGameHandle within a `<PhaserGame>` component subtree.
 * Returns `null` if called outside a `<PhaserGame>` or while the game is booting.
 */
export function usePhaserGame<
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(): PhaserGameHandle<S, E, C> | null {
  const context = React.useContext(PhaserGameContext);
  return (context as PhaserGameHandle<S, E, C> | null) ?? null;
}
