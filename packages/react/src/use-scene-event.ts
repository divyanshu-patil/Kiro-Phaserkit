import { useEffect } from 'react';
import { usePhaserGame } from './context.js';

/**
 * Subscribes to an event emitted by a live Phaser Scene's event emitter (`scene.events`).
 * Cleans up automatically on unmount or when dependencies change.
 *
 * @param sceneKey - The key of the target scene. If omitted or empty, checks active scenes.
 * @param eventName - The event name to listen for.
 * @param handler - The callback to execute when the event fires.
 */
export function useSceneEvent<Args extends unknown[] = unknown[]>(
  sceneKey: string,
  eventName: string,
  handler: (...args: Args) => void,
): void {
  const handle = usePhaserGame();

  useEffect(() => {
    if (!handle || handle.destroyed) return undefined;

    let active = true;
    let unsubScene: (() => void) | undefined;

    const attachToScene = (): boolean => {
      const scene = handle.getScene(sceneKey);
      if (scene && scene.events) {
        const fn = (...args: unknown[]): void => {
          if (active) {
            handler(...(args as Args));
          }
        };
        scene.events.on(eventName, fn);
        unsubScene = () => {
          scene.events.off(eventName, fn);
        };
        return true;
      }
      return false;
    };

    if (!attachToScene()) {
      // Scene might not be started yet; listen on game events for scene readiness
      const onGameStep = (): void => {
        if (!active) return;
        if (attachToScene()) {
          handle.game.events.off('step', onGameStep);
        }
      };

      handle.game.events.on('step', onGameStep);
      unsubScene = () => {
        handle.game.events.off('step', onGameStep);
      };
    }

    return () => {
      active = false;
      try {
        if (unsubScene) {
          unsubScene();
        }
      } catch {
        // Defensive if game or scene destroyed before effect cleanup
      }
    };
  }, [handle, sceneKey, eventName, handler]);
}
