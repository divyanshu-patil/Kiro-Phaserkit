import * as React from 'react';
import * as Phaser from 'phaser';
import type { GameCommand, GameEvent } from 'phaserkit/bridge';
import { PhaserGameContext } from './context.js';
import {
  normalizeError,
  ReactIntegrationError,
  ReactIntegrationErrorCode,
} from './errors.js';
import { normalizeConfig } from './normalize-config.js';
import { setupResponsiveResize, type ResizeController } from './resize.js';
import type { PhaserGameHandle, PhaserGameProps } from './types.js';

function PhaserGameInner<
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(
  props: PhaserGameProps<S, E, C>,
  forwardedRef: React.ForwardedRef<PhaserGameHandle<S, E, C>>,
): React.ReactElement {
  const {
    config,
    bridge,
    className,
    style,
    minWidth = 0,
    minHeight = 0,
    resizeDebounceMs = 0,
    onReady,
    onError,
    onDestroy,
    fallback,
    children,
  } = props;

  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const canvasHostRef = React.useRef<HTMLDivElement>(null);
  const [handle, setHandle] = React.useState<PhaserGameHandle<S, E, C> | null>(
    null,
  );
  const [error, setError] = React.useState<ReactIntegrationError | null>(null);

  // Capture static configuration at mount (Req 5.4: changing static config requires a remount via key)
  const initialConfigRef = React.useRef(config);

  // Store latest callbacks in refs so parent re-renders never trigger game re-creation (Req 3.10)
  const onReadyRef = React.useRef(onReady);
  onReadyRef.current = onReady;

  const onErrorRef = React.useRef(onError);
  onErrorRef.current = onError;

  const onDestroyRef = React.useRef(onDestroy);
  onDestroyRef.current = onDestroy;

  // Store bridge in a ref so handle.bridge is never stale across parent re-renders
  const bridgeRef = React.useRef(bridge);
  bridgeRef.current = bridge;

  const resizeControllerRef = React.useRef<ResizeController | undefined>(undefined);

  React.useEffect(() => {
    resizeControllerRef.current?.updateOptions({
      minWidth,
      minHeight,
      debounceMs: resizeDebounceMs,
    });
  }, [minWidth, minHeight, resizeDebounceMs]);

  React.useImperativeHandle(forwardedRef, () => handle as PhaserGameHandle<S, E, C>, [
    handle,
  ]);

  React.useEffect(() => {
    if (!canvasHostRef.current || !wrapperRef.current) return;

    let isDisposed = false;
    let isDestroyed = false;
    let liveGame: Phaser.Game | null = null;
    let resizeController: ResizeController | undefined;

    // Purge any stale canvas elements from a previous unmount / StrictMode cycle before mounting
    if (canvasHostRef.current) {
      while (canvasHostRef.current.firstChild) {
        canvasHostRef.current.removeChild(canvasHostRef.current.firstChild);
      }
    }

    try {
      const normalized = normalizeConfig(initialConfigRef.current, canvasHostRef.current);
      if (bridge) {
        const userPreBoot = normalized.callbacks?.preBoot;
        normalized.callbacks = {
          ...normalized.callbacks,
          preBoot: (g: Phaser.Game) => {
            if (bridge && g.registry) {
              g.registry.set('bridge', bridge);
            }
            userPreBoot?.(g);
          },
        };
      }
      liveGame = new Phaser.Game(normalized);
    } catch (err) {
      const wrapped = normalizeError(
        err,
        ReactIntegrationErrorCode.GAME_CONSTRUCTION_FAILED,
        'Failed to construct Phaser game',
      );
      setError(wrapped);
      onErrorRef.current?.(wrapped);
      return;
    }

    const currentContainer = wrapperRef.current;
    const game = liveGame;
    let destroyedNotified = false;

    const notifyDestroy = () => {
      if (!destroyedNotified) {
        destroyedNotified = true;
        onDestroyRef.current?.();
      }
    };

    const safeDestroyGame = (g: Phaser.Game) => {
      try {
        // Prevent late asynchronous texture-ready events from trying to start a destroyed game loop
        const gInternal = g as unknown as { start?: () => void; texturesReady?: () => void };
        gInternal.start = () => {};
        gInternal.texturesReady = () => {};
        if (g.textures) {
          g.textures.removeAllListeners();
        }
        if (g.canvas && g.canvas.parentElement) {
          g.canvas.parentElement.removeChild(g.canvas);
        }
        // Guard against premature destruction before bootQueue creates systemScene
        const sm = g.scene as unknown as { systemScene?: unknown };
        if (sm && !sm.systemScene) {
          sm.systemScene = { sys: { destroy: () => {} } };
        }
        g.destroy(true);

        // Force synchronous destruction so queued canvases and loops don't leak into subsequent mounts
        const internal = g as unknown as { runDestroy?: () => void; pendingDestroy?: boolean };
        if (internal.pendingDestroy && typeof internal.runDestroy === 'function') {
          internal.runDestroy();
        }

        // Defensive: ensure input listeners on window/document are stopped even if destroyed before boot
        const inputInternal = (g as unknown as {
          input?: {
            destroy?: () => void;
            keyboard?: { stopListeners?: () => void; clearCaptures?: () => void };
          };
        }).input;
        if (inputInternal?.keyboard?.stopListeners) {
          inputInternal.keyboard.stopListeners();
        }
        if (inputInternal?.keyboard?.clearCaptures) {
          inputInternal.keyboard.clearCaptures();
        }
        if (inputInternal?.destroy) {
          inputInternal.destroy();
        }

        // Clean up any remaining listeners on game events after DESTROY has emitted
        g.events.removeAllListeners();
      } catch {
        // Defensive cleanup
      }
    };

    const gameHandle: PhaserGameHandle<S, E, C> = {
      get game() {
        return game;
      },
      get container() {
        return currentContainer;
      },
      get bridge() {
        return bridgeRef.current;
      },
      get destroyed() {
        return isDestroyed;
      },
      getScene<T extends Phaser.Scene = Phaser.Scene>(
        key?: string,
      ): T | undefined {
        if (isDestroyed || !game.scene) return undefined;
        if (key) {
          return game.scene.getScene(key) as T | undefined;
        }
        const activeScenes = game.scene.getScenes(true);
        return (activeScenes[0] as T | undefined) ?? undefined;
      },
      pause(): void {
        if (isDestroyed) return;
        try {
          if (game.loop) {
            game.loop.sleep();
          }
        } catch {
          // Ignore if game is in transition
        }
      },
      resume(): void {
        if (isDestroyed) return;
        try {
          if (game.loop) {
            game.loop.wake();
          }
        } catch {
          // Ignore if game is in transition
        }
      },
      resize(w: number, h: number): void {
        if (isDestroyed || !game.scale) return;
        game.scale.resize(w, h);
      },
      destroy(): void {
        if (isDestroyed) return;
        isDestroyed = true;
        setHandle(null);
        safeDestroyGame(game);
        notifyDestroy();
      },
    };

    setHandle(gameHandle);

    const notifyReady = () => {
      if (!isDisposed) {
        onReadyRef.current?.(gameHandle);
      }
    };

    if (game.isRunning) {
      notifyReady();
    } else {
      game.events.once(Phaser.Core.Events.READY, notifyReady);
    }

    // Attach responsive resize observer
    resizeController = setupResponsiveResize(currentContainer, game, {
      minWidth,
      minHeight,
      debounceMs: resizeDebounceMs,
    });
    resizeControllerRef.current = resizeController;

    return () => {
      isDisposed = true;
      isDestroyed = true;

      if (resizeController) {
        resizeController.disconnect();
        resizeController = undefined;
        resizeControllerRef.current = undefined;
      }

      setHandle(null);

      safeDestroyGame(game);

      // Ensure any orphaned canvas elements in host are cleaned up
      if (canvasHostRef.current) {
        while (canvasHostRef.current.firstChild) {
          canvasHostRef.current.removeChild(canvasHostRef.current.firstChild);
        }
      }

      notifyDestroy();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const defaultWrapperStyle: React.CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    minWidth: minWidth > 0 ? minWidth : undefined,
    minHeight: minHeight > 0 ? minHeight : undefined,
    overflow: 'hidden',
    ...style,
  };

  const canvasHostStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    display: error ? 'none' : 'block',
  };

  return (
    <PhaserGameContext.Provider
      value={handle as PhaserGameHandle<unknown, GameEvent, GameCommand> | null}
    >
      <div ref={wrapperRef} className={className} style={defaultWrapperStyle}>
        <div ref={canvasHostRef} style={canvasHostStyle} />
        {error ? (
          typeof fallback === 'function' ? (
            fallback(error)
          ) : fallback ? (
            fallback
          ) : (
            <div
              role="alert"
              style={{
                padding: '1rem',
                color: '#e53e3e',
                background: '#fff5f5',
                border: '1px solid #fed7d7',
                borderRadius: '4px',
              }}
            >
              <strong>Game Error:</strong> {error.message}
            </div>
          )
        ) : null}
        {children}
      </div>
    </PhaserGameContext.Provider>
  );
}

export const PhaserGame = React.forwardRef(PhaserGameInner) as <
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(
  props: PhaserGameProps<S, E, C> & {
    ref?: React.ForwardedRef<PhaserGameHandle<S, E, C>>;
  },
) => React.ReactElement;
