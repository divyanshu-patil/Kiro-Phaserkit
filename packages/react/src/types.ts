import type React from 'react';
import type * as Phaser from 'phaser';
import type { GameBridge, GameCommand, GameEvent } from 'phaserkit/bridge';

/**
 * Stable error codes reported by the React integration layer.
 */
export const ReactIntegrationErrorCode = {
  GAME_CONSTRUCTION_FAILED: 'GAME_CONSTRUCTION_FAILED',
  GAME_BOOT_FAILED: 'GAME_BOOT_FAILED',
  SCENE_NOT_FOUND: 'SCENE_NOT_FOUND',
  RESIZE_FAILED: 'RESIZE_FAILED',
  DISPOSED_DURING_BOOT: 'DISPOSED_DURING_BOOT',
} as const;

export type ReactIntegrationErrorCode =
  (typeof ReactIntegrationErrorCode)[keyof typeof ReactIntegrationErrorCode];

/**
 * Typed error thrown or passed to `onError` by the React integration.
 */
export class ReactIntegrationError extends Error {
  readonly code: ReactIntegrationErrorCode;
  readonly details?: Record<string, unknown>;
  override readonly cause?: unknown;

  constructor(
    code: ReactIntegrationErrorCode,
    message: string,
    cause?: unknown,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ReactIntegrationError';
    this.code = code;
    this.cause = cause;
    this.details = details;
  }
}

/**
 * Handle exposed by `<PhaserGame>` via ref, context, and `onReady`.
 * Provides direct access to the live Phaser game, container, bridge, and
 * runtime helpers.
 */
export interface PhaserGameHandle<
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
> {
  /** The live Phaser.Game instance. */
  readonly game: Phaser.Game;

  /** The outer container element hosting the Phaser canvas. */
  readonly container: HTMLDivElement;

  /** The typed bridge connected to the game, if provided. */
  readonly bridge?: GameBridge<S, E, C>;

  /** True once the game has been destroyed. */
  readonly destroyed: boolean;

  /**
   * Looks up a live Phaser scene by key. If key is omitted, returns the first
   * active scene.
   */
  getScene<T extends Phaser.Scene = Phaser.Scene>(key?: string): T | undefined;

  /** Pauses the Phaser game loop and timers. */
  pause(): void;

  /** Resumes the Phaser game loop and timers. */
  resume(): void;

  /**
   * Imperatively resizes the Phaser game Scale Manager to the given dimensions.
   */
  resize(width: number, height: number): void;

  /** Idempotently destroys the Phaser game instance and canvas. */
  destroy(): void;
}

/**
 * Props accepted by `<PhaserGame>`.
 */
export interface PhaserGameProps<
  S = unknown,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
> {
  /**
   * Static Phaser GameConfig or a factory returning one.
   * Captured at mount time. To reconfigure with a new static config,
   * remount the component using React's `key` prop.
   */
  config:
    | Phaser.Types.Core.GameConfig
    | (() => Phaser.Types.Core.GameConfig);

  /**
   * Optional typed bridge for communicating with the game.
   */
  bridge?: GameBridge<S, E, C>;

  /** CSS class applied to the outer container. */
  className?: string;

  /** Inline styles applied to the outer container. */
  style?: React.CSSProperties;

  /** Minimum width in pixels for responsive sizing (default: 0). */
  minWidth?: number;

  /** Minimum height in pixels for responsive sizing (default: 0). */
  minHeight?: number;

  /** Debounce delay in ms for container resize updates (default: 0). */
  resizeDebounceMs?: number;

  /** Called when the Phaser game fires its READY event. Fires at most once per instance. */
  onReady?: (handle: PhaserGameHandle<S, E, C>) => void;

  /** Called if game construction, boot or runtime reports an error. */
  onError?: (error: ReactIntegrationError) => void;

  /** Called when the game is destroyed on unmount. */
  onDestroy?: () => void;

  /**
   * Optional fallback rendered when game construction or boot fails.
   * Receives the caught error.
   */
  fallback?:
    | React.ReactNode
    | ((error: ReactIntegrationError) => React.ReactNode);

  /** Children rendered inside the container and context provider. */
  children?: React.ReactNode;
}
