// Framework-agnostic typed bridge between a Phaser scene and any consumer.
// This module has no React, Phaser or DOM dependencies and is usable in Node.
//
// Responsibility split:
//   Phaser scene  — calls publish(), emit() and onCommand()
//   Consumer      — calls subscribe(), subscribeEvent(), send() and getSnapshot()
//   Bridge        — delivers each message to current listeners, buffers commands
//                   until a handler attaches, and enforces equality
//                   deduplication for snapshots.

/** Minimal constraint for event objects carried by the bridge. */
export interface GameEvent {
  readonly type: string;
}

/** Minimal constraint for command objects carried by the bridge. */
export interface GameCommand {
  readonly type: string;
}

/**
 * Narrows an event union `E` to the variant(s) matching event type `K`,
 * falling back to `E` when `E` is an unnarrowed `GameEvent`.
 */
export type NarrowedEvent<E extends GameEvent, K extends E['type']> =
  Extract<E, { type: K }> extends never ? E : Extract<E, { type: K }>;

/**
 * A framework-agnostic typed bridge.
 *
 * Scenes publish snapshots and emit events; consumers subscribe and send
 * commands. The bridge is entirely synchronous and has no timers.
 *
 * @template S - Snapshot type: an immutable state summary published by the scene.
 * @template E - Event union type emitted by the scene.
 * @template C - Command union type sent to the scene.
 */
export interface GameBridge<
  S,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
> {
  /**
   * Returns the current snapshot, or `undefined` if none has been published yet.
   * Always returns the stored reference — never allocates a new object.
   */
  getSnapshot(): S | undefined;

  /**
   * Stores `snapshot` and synchronously notifies all subscribers. Only notifies
   * when the new value differs from the current snapshot according to `equals`
   * (reference equality via `Object.is` by default). Has no effect when the
   * bridge is disposed.
   *
   * Scenes should construct a fresh snapshot object at meaningful boundaries
   * (turn end, level load/complete, death, integer-second HUD tick) rather than
   * mutating and republishing the same reference.
   */
  publish(snapshot: S): void;

  /**
   * Subscribes to snapshot changes. If a snapshot already exists the listener
   * is called once immediately with that value. Returns an idempotent unsubscribe
   * function. Has no effect and returns a no-op when the bridge is disposed.
   */
  subscribe(listener: (snapshot: S | undefined) => void): () => void;

  /**
   * Synchronously delivers `event` to all current matching event subscribers
   * (both per-type subscribers for `event.type` and all-event subscribers).
   * Events are never queued or replayed to new subscribers. Has no effect when
   * disposed.
   */
  emit(event: E): void;

  /**
   * Subscribes to events of a specific `type`. Returns an idempotent
   * unsubscribe function. Has no effect and returns a no-op when disposed.
   */
  subscribeEvent<K extends E['type']>(
    type: K,
    listener: (event: NarrowedEvent<E, K>) => void,
  ): () => void;

  /**
   * Subscribes to all events emitted by the bridge. Returns an idempotent
   * unsubscribe function. Has no effect and returns a no-op when disposed.
   */
  subscribeEvent(listener: (event: E) => void): () => void;

  /**
   * Registers a command handler. Buffered commands (sent before any handler was
   * attached) are flushed synchronously in send order immediately after the
   * handler is registered. Only one handler is supported at a time; a second
   * call replaces the first — the new handler receives future commands. Returns
   * an idempotent unsubscribe. Has no effect and returns a no-op when disposed.
   */
  onCommand(handler: (command: C) => void): () => void;

  /**
   * Sends a command to the scene. If a command handler is registered it is
   * called synchronously. Otherwise the command is buffered up to
   * `maxPendingCommands`; overflow drops the oldest buffered command and
   * notifies `onOverflow` if provided. Has no effect when disposed.
   */
  send(command: C): void;

  /** Number of currently buffered commands waiting for a command handler. */
  readonly pendingCommandCount: number;

  /** Total number of commands dropped due to overflow since creation. */
  readonly droppedCommandCount: number;

  /** Clears any currently buffered pending commands without dispatching them. */
  clearPendingCommands(): void;

  /** True after `dispose()` has been called. */
  readonly disposed: boolean;

  /**
   * Clears all listeners and pending commands and prevents further delivery.
   * Idempotent — safe to call more than once.
   */
  dispose(): void;
}

/** Options accepted by `createGameBridge`. */
export interface CreateGameBridgeOptions<S, C extends GameCommand = GameCommand> {
  /**
   * Initial snapshot replayed to the first subscriber before `publish` is ever
   * called. Optional; defaults to `undefined` (no snapshot).
   */
  initialSnapshot?: S;
  /**
   * Maximum number of commands buffered while no handler is attached. When the
   * queue is full the oldest command is dropped. Defaults to 64.
   */
  maxPendingCommands?: number;
  /**
   * Equality predicate used by `publish()` to decide whether a snapshot changed.
   * Defaults to `Object.is`.
   */
  equals?: (prev: S, next: S) => boolean;
  /**
   * Called whenever a buffered command is dropped due to exceeding
   * `maxPendingCommands`.
   */
  onOverflow?: (droppedCommand: C) => void;
}

const DEFAULT_MAX_PENDING = 64;

/** No-op returned from subscribe/subscribeEvent/onCommand when disposed. */
function noop(): void {}

/**
 * Throws after all listeners in a round have run: single errors preserve their
 * original instance; multiple errors are combined into an AggregateError.
 */
function rethrowErrors(errors: unknown[]): void {
  if (errors.length === 1) {
    throw errors[0];
  }
  if (errors.length > 1) {
    throw new AggregateError(errors, 'Multiple bridge subscribers threw errors');
  }
}

class GameBridgeImpl<S, E extends GameEvent, C extends GameCommand>
  implements GameBridge<S, E, C>
{
  private _snapshot: S | undefined;
  private _hasSnapshot: boolean;
  private _publishVersion = 0;
  private readonly _subscribers = new Set<(snapshot: S | undefined) => void>();
  private readonly _allEventListeners = new Set<(event: E) => void>();
  private readonly _typedEventListeners = new Map<
    string,
    Set<(event: E) => void>
  >();
  private _commandHandler: ((command: C) => void) | undefined = undefined;
  private _pendingCommands: C[] = [];
  private _droppedCount = 0;
  private readonly _maxPendingCommands: number;
  private readonly _equals: (prev: S, next: S) => boolean;
  private readonly _onOverflow: ((droppedCommand: C) => void) | undefined;
  private _disposed = false;

  constructor(options?: CreateGameBridgeOptions<S, C>) {
    this._hasSnapshot =
      options !== undefined &&
      'initialSnapshot' in options &&
      options.initialSnapshot !== undefined;
    this._snapshot = this._hasSnapshot ? options?.initialSnapshot : undefined;

    const maxPending = options?.maxPendingCommands ?? DEFAULT_MAX_PENDING;
    if (!Number.isInteger(maxPending) || maxPending < 0) {
      throw new RangeError(
        `maxPendingCommands must be a non-negative integer, received ${String(maxPending)}`,
      );
    }
    this._maxPendingCommands = maxPending;
    this._equals = options?.equals ?? Object.is;
    this._onOverflow = options?.onOverflow;
  }

  // ── Snapshots ────────────────────────────────────────────────────────────

  getSnapshot(): S | undefined {
    return this._snapshot;
  }

  publish(snapshot: S): void {
    if (this._disposed) return;
    if (this._hasSnapshot && this._equals(this._snapshot as S, snapshot)) {
      return;
    }
    this._snapshot = snapshot;
    this._hasSnapshot = true;
    const version = ++this._publishVersion;

    // Snapshot the subscriber set so subscribers added during notification are
    // not double-called, while checking membership + publish version guards
    // against unsubscribed listeners and reentrant publish() superseding this one.
    const errors: unknown[] = [];
    for (const listener of Array.from(this._subscribers)) {
      if (this._disposed || this._publishVersion !== version) break;
      if (!this._subscribers.has(listener)) continue;
      try {
        listener(snapshot);
      } catch (err) {
        errors.push(err);
      }
    }
    rethrowErrors(errors);
  }

  subscribe(listener: (snapshot: S | undefined) => void): () => void {
    if (this._disposed) return noop;
    this._subscribers.add(listener);
    let active = true;
    const unsubscribe = (): void => {
      if (!active) return;
      active = false;
      this._subscribers.delete(listener);
    };

    // Replay current snapshot immediately if one exists.
    if (this._hasSnapshot) {
      try {
        listener(this._snapshot);
      } catch (err) {
        unsubscribe();
        throw err;
      }
    }
    return unsubscribe;
  }

  // ── Events ────────────────────────────────────────────────────────────────

  emit(event: E): void {
    if (this._disposed) return;
    const typedSet = this._typedEventListeners.get(event.type);
    const typedSnapshot = typedSet ? Array.from(typedSet) : [];
    const allSnapshot = Array.from(this._allEventListeners);

    const errors: unknown[] = [];
    for (const listener of typedSnapshot) {
      if (this._disposed) break;
      if (!typedSet?.has(listener)) continue;
      try {
        listener(event);
      } catch (err) {
        errors.push(err);
      }
    }
    for (const listener of allSnapshot) {
      if (this._disposed) break;
      if (!this._allEventListeners.has(listener)) continue;
      try {
        listener(event);
      } catch (err) {
        errors.push(err);
      }
    }
    rethrowErrors(errors);
  }

  subscribeEvent<K extends E['type']>(
    type: K,
    listener: (event: NarrowedEvent<E, K>) => void,
  ): () => void;
  subscribeEvent(listener: (event: E) => void): () => void;
  subscribeEvent(
    typeOrListener: string | ((event: E) => void),
    maybeListener?: (event: never) => void,
  ): () => void {
    if (this._disposed) return noop;

    if (typeof typeOrListener === 'function') {
      const listener = typeOrListener;
      this._allEventListeners.add(listener);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        this._allEventListeners.delete(listener);
      };
    }

    if (typeof maybeListener !== 'function') {
      throw new TypeError('subscribeEvent requires a listener function');
    }

    const eventType = typeOrListener;
    const listener = maybeListener as unknown as (event: E) => void;
    let set = this._typedEventListeners.get(eventType);
    if (!set) {
      set = new Set();
      this._typedEventListeners.set(eventType, set);
    }
    set.add(listener);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const currentSet = this._typedEventListeners.get(eventType);
      if (!currentSet) return;
      currentSet.delete(listener);
      if (currentSet.size === 0) {
        this._typedEventListeners.delete(eventType);
      }
    };
  }

  // ── Commands ──────────────────────────────────────────────────────────────

  onCommand(handler: (command: C) => void): () => void {
    if (this._disposed) return noop;
    this._commandHandler = handler;
    let active = true;
    const unsubscribe = (): void => {
      if (!active) return;
      active = false;
      // Only clear the slot if this handler is still the registered one.
      // A second onCommand() call replaces the reference, so we must not
      // accidentally clear the new handler when the old unsubscribe fires.
      if (this._commandHandler === handler) {
        this._commandHandler = undefined;
      }
    };

    // Flush buffered commands synchronously in send order.
    // If the handler throws midway, preserve un-flushed commands.
    const pending = this._pendingCommands;
    this._pendingCommands = [];
    let i = 0;
    try {
      for (; i < pending.length; i++) {
        if (this._disposed || this._commandHandler !== handler) break;
        handler(pending[i]);
      }
    } finally {
      if (i < pending.length && !this._disposed && this._commandHandler === handler) {
        this._pendingCommands = [...pending.slice(i + 1), ...this._pendingCommands];
      }
    }

    return unsubscribe;
  }

  send(command: C): void {
    if (this._disposed) return;
    if (this._commandHandler !== undefined) {
      this._commandHandler(command);
      return;
    }
    // No handler attached — buffer up to maxPendingCommands or drop oldest.
    if (this._maxPendingCommands === 0) {
      this._droppedCount++;
      try {
        this._onOverflow?.(command);
      } catch {
        // Prevent onOverflow errors from corrupting caller send()
      }
      return;
    }
    if (this._pendingCommands.length >= this._maxPendingCommands) {
      const dropped = this._pendingCommands.shift()!;
      this._droppedCount++;
      try {
        this._onOverflow?.(dropped);
      } catch {
        // Prevent onOverflow errors from corrupting caller send()
      }
    }
    this._pendingCommands.push(command);
  }

  get pendingCommandCount(): number {
    return this._pendingCommands.length;
  }

  get droppedCommandCount(): number {
    return this._droppedCount;
  }

  clearPendingCommands(): void {
    this._pendingCommands = [];
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  get disposed(): boolean {
    return this._disposed;
  }

  dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    this._subscribers.clear();
    this._allEventListeners.clear();
    this._typedEventListeners.clear();
    this._commandHandler = undefined;
    this._pendingCommands = [];
  }
}

/**
 * Creates a new framework-agnostic game bridge.
 *
 * @example
 * ```ts
 * // Create the bridge (typically in a React component or test setup)
 * const bridge = createGameBridge<MySnapshot, MyEvent, MyCommand>();
 *
 * // Phaser scene publishes state at meaningful boundaries
 * bridge.publish({ score: 0, status: 'playing' });
 * bridge.emit({ type: 'level-started', levelIndex: 0 });
 *
 * // Phaser scene registers a command handler
 * const unsubCmd = bridge.onCommand((cmd) => {
 *   if (cmd.type === 'move') scene.move(cmd.dir);
 * });
 *
 * // Consumer subscribes (called immediately with current snapshot)
 * const unsubSnap = bridge.subscribe((snap) => console.log(snap));
 * const unsubEvt = bridge.subscribeEvent('level-started', (evt) => console.log(evt.levelIndex));
 *
 * // Consumer sends a command (may be buffered until scene attaches handler)
 * bridge.send({ type: 'move', dir: 'up' });
 *
 * // Teardown
 * bridge.dispose();
 * ```
 */
export function createGameBridge<
  S,
  E extends GameEvent = GameEvent,
  C extends GameCommand = GameCommand,
>(options?: CreateGameBridgeOptions<S, C>): GameBridge<S, E, C> {
  return new GameBridgeImpl<S, E, C>(options);
}
