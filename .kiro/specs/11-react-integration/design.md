# Design: React Integration

## Overview

`@phaserkit/react` is a thin, optional lifecycle and subscription layer around a real `Phaser.Game`. It does not render gameplay and does not duplicate Phaser state. The package exists so React applications can mount a PhaserKit-powered game, talk to it through a typed bridge, and tear it down without leaks.

The dependency direction is fixed:

```text
packages/phaserkit/src/bridge/     pure: no React, no Phaser, no DOM
packages/react/                    React + Phaser + public PhaserKit entries
apps/*, playground, examples/*     React UI + Phaser scenes + bridge contracts
```

`phaserkit/bridge` is part of Core and must stay framework-agnostic. The React package subscribes to it; Phaser scenes publish to it. Neither side imports the other.

## Package layout

```text
packages/react/
  package.json                 # name @phaserkit/react, peer deps, exports
  tsconfig.json
  vitest.config.ts             # jsdom, .test.ts/.test.tsx
  src/
    index.ts                   # public exports
    PhaserGame.tsx             # component, context provider, ref forwarding
    context.ts                 # PhaserGameContext + usePhaserGame
    use-game-snapshot.ts       # useSyncExternalStore binding
    use-game-event.ts          # typed event subscriptions
    use-game-command.ts        # stable command sender
    use-scene-event.ts         # scene emitter subscriptions
    resize.ts                  # container measurement + Scale Manager updates
    normalize-config.ts        # parent/scale/dimension normalization
    errors.ts                  # ReactIntegrationError + normalization
    types.ts                   # PhaserGameHandle, props, public generics
    *.test.ts(x)               # unit + integration tests
```

Add `./bridge` to `packages/phaserkit/package.json` exports pointing at `src/bridge/index.ts`, and list `packages/react` + `examples/*` in the workspace and root typecheck.

## Public API

Illustrative, not final signatures:

```ts
export interface PhaserGameHandle<S = unknown, E extends GameEvent = GameEvent, C extends GameCommand = GameCommand> {
  readonly game: Phaser.Game;
  readonly container: HTMLDivElement;
  readonly bridge?: GameBridge<S, E, C>;
  readonly destroyed: boolean;
  getScene<T extends Phaser.Scene>(key?: string): T | undefined;
  pause(): void;
  resume(): void;
  resize(width: number, height: number): void;
  destroy(): void;
}

export interface PhaserGameProps<S, E extends GameEvent, C extends GameCommand> {
  config: Phaser.Types.Core.GameConfig | (() => Phaser.Types.Core.GameConfig);
  bridge?: GameBridge<S, E, C>;
  className?: string;
  style?: React.CSSProperties;
  minWidth?: number;
  minHeight?: number;
  resizeDebounceMs?: number;
  onReady?: (handle: PhaserGameHandle<S, E, C>) => void;
  onError?: (error: ReactIntegrationError) => void;
  onDestroy?: () => void;
}

export const PhaserGame: <S, E extends GameEvent, C extends GameCommand>(
  props: PhaserGameProps<S, E, C> & { ref?: React.Ref<PhaserGameHandle<S, E, C>> }
) => React.ReactElement;

export function usePhaserGame<S, E, C>(): PhaserGameHandle<S, E, C> | null;
export function useGameSnapshot<S, E, C>(bridge: GameBridge<S, E, C>): S | undefined;
export function useGameEvent<S, E extends GameEvent, C, K extends E['type']>(
  bridge: GameBridge<S, E, C>,
  type: K,
  handler: (event: Extract<E, { type: K }>) => void
): void;
export function useGameCommand<S, E, C>(bridge: GameBridge<S, E, C>): (command: C) => void;
export function useSceneEvent<E extends string>(
  sceneKey: string,
  event: E,
  handler: (...args: unknown[]) => void
): void;
```

`GameEvent` and `GameCommand` are minimal structural constraints (`{ type: string }`) exported for app contracts. Public signatures must not use `any`.

### Component lifecycle

1. Render a wrapper `div` with the provided class/style. The game is never constructed during render.
2. `useEffect` (not `useLayoutEffect`; the game does not need to exist before paint) runs after the container exists:
   - Resolve `config` if it is a factory.
   - Normalize `parent`, `scale.parent`, initial width/height and background.
   - Create `new Phaser.Game(normalizedConfig)` inside `try/catch`.
   - Attach `READY`, `DESTROY` and error listeners before the game boots.
   - Create the handle and publish it to context/ref.
3. A generation token plus `disposed` flag guards every asynchronous callback. A callback from an older generation must never set state or call `onReady`.
4. Cleanup:
   - mark disposed, cancel scheduled resize work;
   - disconnect `ResizeObserver`;
   - remove game event listeners;
   - call `game.destroy(true)` if the game exists and is not already destroyed;
   - remove a canvas that remains in the container as a defensive measure;
   - clear the handle/ref and invoke `onDestroy`.

Strict Mode runs the effect twice in development. The cleanup between runs destroys the first game before the second is created. The integration must not use module-level singletons or a shared game variable.

### Config semantics

- `config` is captured at mount. Changing it does **not** silently recreate the game; apps use a changed `key` (or the `resetKey` pattern) when they need a new static configuration.
- Normalization only fills what the app omitted: `parent` = container, and when no scale mode is set, `scale.mode = Phaser.Scale.RESIZE`. Explicit app values win.
- Runtime operations are explicit: `handle.resize`, `handle.pause`, `handle.resume`, `handle.getScene`, and scene commands through the bridge.
- Scene data updates use `scene.scene.restart(data)` or a typed bridge command; the integration does not own scene-specific state.

## Bridge design

`phaserkit/bridge` is a small observable store with a command channel:

```ts
export interface GameEvent { type: string }
export interface GameCommand { type: string }

export interface GameBridge<S, E extends GameEvent = GameEvent, C extends GameCommand = GameCommand> {
  getSnapshot(): S | undefined;
  publish(snapshot: S): void;
  subscribe(listener: (snapshot: S | undefined) => void): () => void;
  emit(event: E): void;
  subscribeEvent(listener: (event: E) => void): () => void;
  onCommand(handler: (command: C) => void): () => void;
  send(command: C): void;
  readonly disposed: boolean;
  dispose(): void;
}

export function createGameBridge<S, E extends GameEvent, C extends GameCommand>(options?: {
  initialSnapshot?: S;
  maxPendingCommands?: number;   // default 64
}): GameBridge<S, E, C>;
```

Semantics:

- `publish` stores the snapshot and notifies subscribers only when the reference differs. Scenes should construct a new snapshot object at meaningful boundaries; React sees an immutable value.
- `subscribe` immediately calls the listener with the current snapshot if one exists, then on later publishes. It returns an idempotent unsubscribe.
- `emit` delivers synchronously to current listeners. No replay, no queue.
- `send` delivers synchronously when a command handler is attached. Otherwise it queues up to `maxPendingCommands`; overflow drops the oldest and is observable via the documented error/warning path (implementation may expose `onOverflow`).
- `onCommand` attaches a handler, flushes buffered commands in order, and returns an unsubscribe. Only one handler is supported; attaching a second replaces the first and the replacement receives future commands (documented behavior).
- `dispose` unsubscribes all listeners, clears the queue and makes later calls no-ops. Scene shutdown calls its own unsubscribe; bridge disposal is the app's responsibility.

The bridge deliberately has no timers, no async scheduling and no React import. Snapshot frequency is a scene policy, not a bridge feature.

## Hooks

- `usePhaserGame` reads `PhaserGameContext`. It returns `null` outside a mounted component, so an app can render a loading state before boot.
- `useGameSnapshot` uses `useSyncExternalStore(bridge.subscribe, bridge.getSnapshot)`. `getSnapshot` must return the stored reference; it must not allocate a new object. The hook does not add a default snapshot.
- `useGameEvent` subscribes in an effect keyed by `bridge`, `type` and `handler`. Handler identity changes resubscribe; an app can pass a `useCallback` handler to avoid churn. It must not use a ref that makes unmount cleanup miss a listener.
- `useGameCommand` returns `useCallback((command) => bridge.send(command), [bridge])`; it is safe before the scene attaches because the bridge buffers.
- `useSceneEvent` uses the handle, resolves the scene, and subscribes to `scene.events`. It runs after the handle changes; if the scene is not started yet it retries on the game `READY`/scene `CREATE` event, and every path is cleaned up. For most gameplay state, bridge events are preferred over raw scene events.

## Responsive sizing

- The wrapper is `position: relative`, `width: 100%`, `height: 100%`, with `min-width`/`min-height` from props. The canvas is a child created by Phaser.
- On mount, create a `ResizeObserver` on the wrapper. Measure with `getBoundingClientRect()`; fall back to `clientWidth/clientHeight`.
- Compute `width = max(minWidth, floor(measuredWidth))`, `height = max(minHeight, floor(measuredHeight))`.
- Skip when either dimension is `<= 0` (hidden container) and apply the last valid size when it becomes visible.
- Compare against `lastAppliedSize`; avoid applying twice.
- Apply through `game.scale.resize(width, height)`. If the app chose `Scale.FIT` or `ENVELOP`, still set the parent; the Scale Manager handles the transform.
- Coalesce observer callbacks with `requestAnimationFrame` or a short debounce (`resizeDebounceMs`, default 0–16ms) and cancel pending work on cleanup.
- Do not set the canvas CSS size directly except as a last-resort fallback before the Scale Manager exists.

## Error handling

`ReactIntegrationError` wraps a message, an optional cause and a `code` such as `GAME_CONSTRUCTION_FAILED`, `GAME_BOOT_FAILED`, `SCENE_NOT_FOUND`, `RESIZE_FAILED` or `DISPOSED_DURING_BOOT`. `PhaserKitError` values are preserved when the cause is one.

- Construction failures are caught synchronously; `onError` fires and the component renders an accessible fallback (`role="alert"`) instead of a blank container.
- Scene/boot errors are reported through `onError`; React UI outside the game remains usable.
- Errors after disposal are ignored.
- The app may remount with a new `key` to retry. The integration never retries automatically, avoiding loops.

## Testing strategy

### Pure bridge tests
- Snapshot publish/subscribe/unsubscribe, latest snapshot replay.
- Event fan-out and unsubscribe.
- Command delivery before/after handler attach, ordering, buffer limit and overflow.
- Idempotent `dispose`; no delivery afterwards.
- No React, Phaser or DOM import in `phaserkit/bridge`.

### Component and hook tests
- React Testing Library + jsdom, real timers unless a test explicitly documents fake timers.
- Mount, `onReady` once, ref and context handle, unmount cleanup, second mount.
- Strict Mode double mount leaves exactly one active game/canvas.
- Unmount during boot: no `onReady`, no state update, game destroyed.
- Hook subscription balance: handler called on publish/event, not after unmount or handler change.
- Snapshot hook re-renders only on publish.
- Resize: mocked `ResizeObserver`, zero-size skip, positive clamp, `game.scale.resize` called with expected values, observer disconnected on cleanup.
- Error: constructor throws → `onError`, fallback, no canvas.

### Real Phaser integration
- Capability spike first: verify that the installed Phaser 4 `Phaser.HEADLESS` game boots in jsdom (input/scene manager may require DOM). If it cannot, use a Playwright/Chromium test with a real canvas and keep it in CI.
- Minimal scene creates a rectangle, subscribes to the bridge, responds to `{ type: 'set-color' }` and publishes a snapshot on a turn/timer boundary.
- Assert: handle exposes the live game; command reaches the scene; snapshot reaches a React hook; pause/resume works; unmount destroys the game and removes the canvas; a second mount works.
- Do not mock `Phaser.Game` in this suite.

### High-frequency guard
Instrument `bridge.publish` and React renders in a scene that runs at 60fps for a fixed number of frames. Assert publications only at explicit boundaries and render count stays bounded by publishes, not frames.

### Manual checks
- Example app in Chrome and Safari; resize the window and a split pane; verify no canvas blur/stretch.
- Strict Mode and production build both mount once in production semantics.
- Mobile viewport touch/scroll behavior around the canvas.

## Correctness Properties

### Property 1: One live game per mount
_For any_ mount/unmount cycle, exactly one game is created while mounted and it is destroyed, with its canvas and listeners removed, on unmount.
**Validates: Requirements 3.2, 3.5, 3.8**

### Property 2: Strict Mode balance
_For any_ Strict Mode double mount, the number of live game instances, canvases and integration listeners is one, and the first instance is destroyed before the second is created.
**Validates: Requirement 3.7**

### Property 3: Snapshots are low-frequency and ordered
_For any_ running scene, snapshot publications occur only at documented boundaries, and the last published snapshot equals the scene's reported state.
**Validates: Requirements 5.2, 5.6, 9.6**

### Property 4: Commands are delivered once and in order
_For any_ sequence of commands sent before a handler attaches, the handler receives each command exactly once in send order after attaching.
**Validates: Requirement 2.6**

### Property 5: Resize is bounded and complete
_For any_ sequence of container size changes, every applied game size is positive and clamped, and observer/pending resize work is removed on unmount.
**Validates: Requirement 6**

### Property 6: React never imports core internals
_For any_ file in `packages/react/src`, imports of PhaserKit use only public entry points, and no core/runtime file imports React.
**Validates: Requirements 1.4, 1.5, 1.7**

## Implementation order

1. Add `phaserkit/bridge` + export + pure tests.
2. Scaffold `packages/react` with peers, build/test config and public types.
3. Implement `normalize-config`, `resize`, `errors`.
4. Implement `PhaserGame`, context/ref, cleanup, Strict Mode guards.
5. Implement hooks.
6. Add real-Phaser integration tests and the high-frequency guard.
7. Add `examples/react-example` and wire workspace/typecheck/tests/reuse checks.
8. Write `docs/react.md`, verify all commands, then implement Specs 07–09.

## Out of scope

- React Native and non-web renderers.
- Server-side rendering of the game canvas.
- A React renderer for the game world or a replacement for Phaser's loop.
- Per-frame React state for physics, animation or input.
- A general-purpose game state manager beyond the typed bridge.
