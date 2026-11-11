import { useEffect } from 'react';
import type {
  GameBridge,
  GameCommand,
  GameEvent,
  NarrowedEvent,
} from 'phaserkit/bridge';

/**
 * Subscribes to typed game events emitted by a GameBridge for a specific event type.
 * Automatically cleans up on unmount or when the handler identity changes.
 */
export function useGameEvent<
  S,
  E extends GameEvent,
  C extends GameCommand,
  K extends E['type'],
>(
  bridge: GameBridge<S, E, C> | null | undefined,
  type: K,
  handler: (event: NarrowedEvent<E, K>) => void,
): void;

/**
 * Subscribes to all events emitted by a GameBridge.
 * Automatically cleans up on unmount or when the handler identity changes.
 */
export function useGameEvent<
  S,
  E extends GameEvent,
  C extends GameCommand = GameCommand,
>(
  bridge: GameBridge<S, E, C> | null | undefined,
  handler: (event: E) => void,
): void;

export function useGameEvent<
  S,
  E extends GameEvent,
  C extends GameCommand,
  K extends E['type'],
>(
  bridge: GameBridge<S, E, C> | null | undefined,
  typeOrHandler: K | ((event: E) => void),
  maybeHandler?: (event: NarrowedEvent<E, K>) => void,
): void {
  useEffect(() => {
    if (!bridge || bridge.disposed) return undefined;

    if (typeof typeOrHandler === 'function') {
      return bridge.subscribeEvent(typeOrHandler);
    }

    if (typeof maybeHandler === 'function') {
      return bridge.subscribeEvent(typeOrHandler, maybeHandler);
    }

    return undefined;
  }, [bridge, typeOrHandler, maybeHandler]);
}

/**
 * Alias for `useGameEvent` when subscribing to all events.
 */
export const useGameEvents = useGameEvent;
