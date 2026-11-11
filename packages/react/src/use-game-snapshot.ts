import { useSyncExternalStore } from 'react';
import type { GameBridge, GameCommand, GameEvent } from 'phaserkit/bridge';

const noopSubscribe = (): (() => void) => () => {};
const emptyGetSnapshot = (): undefined => undefined;

/**
 * Subscribes to snapshot updates from a GameBridge using `useSyncExternalStore`.
 * Returns the latest snapshot published by the game, or `undefined` before the
 * first snapshot is published.
 *
 * Re-renders only when the snapshot reference or value changes.
 */
export function useGameSnapshot<
  S,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(bridge?: GameBridge<S, E, C> | null): S | undefined {
  const subscribe = bridge ? bridge.subscribe.bind(bridge) : noopSubscribe;
  const getSnapshot = bridge
    ? bridge.getSnapshot.bind(bridge)
    : emptyGetSnapshot;

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
