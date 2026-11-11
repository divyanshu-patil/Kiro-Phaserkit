import { useCallback } from 'react';
import type { GameBridge, GameCommand, GameEvent } from 'phaserkit/bridge';

/**
 * Returns a stable callback function for dispatching commands to a GameBridge.
 * Safe to call even before Phaser scenes attach their command handler, as the
 * bridge buffers commands.
 */
export function useGameCommand<
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(bridge?: GameBridge<S, E, C> | null): (command: C) => void {
  return useCallback(
    (command: C) => {
      if (bridge && !bridge.disposed) {
        bridge.send(command);
      }
    },
    [bridge],
  );
}

/**
 * Alias for `useGameCommand`.
 */
export const useGameCommands = useGameCommand;
