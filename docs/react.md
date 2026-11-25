# React Integration (`@phaserkit/react`)

`@phaserkit/react` is an optional, lightweight package providing lifecycle management, hooks, and responsive containers for hosting a real Phaser 4 game within React 19 / React 18.2+ web applications.

---

## Architecture and Responsibility Split

PhaserKit follows a strict three-layer architecture:

```text
PhaserKit Core          framework-agnostic TypeScript (no React, no Phaser, no DOM)
  phaserkit             schemas, registry, level parsing, interaction engine
  phaserkit/bridge      typed GameBridge<Snapshot, Event, Command>

Phaser Runtime          Phaser 4 only (no React)
  phaserkit/platformer  effect resolver, Arcade physics glue, buildLevel

React Integration       optional package (@phaserkit/react)
  @phaserkit/react      <PhaserGame>, hooks, lifecycle, responsive containers
```

- **React owns**: application UI, menus, level select, HUD, overlays, touch controls, and component lifecycle (mounting/unmounting).
- **Phaser owns**: the canvas, rendering loop (60fps), scene management, physics simulation, and authoritative gameplay state.
- **Bridge communicates**: typed low-frequency snapshots, meaningful events, and commands between React and Phaser.

React never drives the animation loop, never receives updates on every animation frame, and never mutates internal Phaser Game Objects during rendering.

---

## Installation

`@phaserkit/react` is not on npm yet; use it from this workspace (`"@phaserkit/react": "workspace:*"`, as the apps and `examples/react-example` do). The core is on npm as `kiro-phaserkit`, but `@phaserkit/react` imports the core as `phaserkit`, so for now use both from the workspace.

```bash
pnpm install          # from the repo root
pnpm add -D phaser react react-dom   # in your app inside the workspace
```

Peer dependencies:
- `react`: `>=18.2.0 <20.0.0`
- `react-dom`: `>=18.2.0 <20.0.0`
- `phaser`: `^4.2.0` (optional peer)
- `phaserkit`: the workspace core package (published on npm as `kiro-phaserkit`)

---

## `<PhaserGame />` Component

The `<PhaserGame>` component creates a real `Phaser.Game` instance after its container element is mounted to the DOM, binds responsive resizing, and cleanly destroys the game upon unmount.

### Props

| Prop | Type | Description |
|---|---|---|
| `config` | `GameConfig \| (() => GameConfig)` | Phaser game configuration or factory. Captured at mount. |
| `bridge` | `GameBridge<S, E, C>` | Optional typed bridge connecting React and Phaser scenes. |
| `className` | `string` | Optional CSS class applied to the outer container wrapper. |
| `style` | `React.CSSProperties` | Optional inline styles for the outer container wrapper. |
| `minWidth` | `number` | Minimum width in pixels for responsive sizing (default: 0). |
| `minHeight` | `number` | Minimum height in pixels for responsive sizing (default: 0). |
| `resizeDebounceMs` | `number` | Debounce delay in ms for container resize updates (default: 0). |
| `onReady` | `(handle: PhaserGameHandle) => void` | Fires once when the game boots and is ready. |
| `onError` | `(error: ReactIntegrationError) => void` | Fires if game construction or boot fails. |
| `onDestroy` | `() => void` | Fires after the game is destroyed on unmount. |
| `fallback` | `ReactNode \| ((error) => ReactNode)` | Fallback UI displayed on construction error. |

### Handle (`PhaserGameHandle`)

Accessed via `ref`, `onReady`, or `usePhaserGame()`:

```ts
export interface PhaserGameHandle<S, E, C> {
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
```

---

## Hooks

### `useGameSnapshot(bridge)`
Subscribes to snapshot updates via `useSyncExternalStore`. Re-renders only when the snapshot value or reference changes:

```tsx
const snapshot = useGameSnapshot(bridge);
return <div>Score: {snapshot?.score}</div>;
```

### `useGameEvent(bridge, type, handler)`
Subscribes to typed events. Narrows the event type based on the discriminator:

```tsx
useGameEvent(bridge, 'died', (event) => {
  console.log('Player died from:', event.cause);
});
```

To subscribe to all events:
```tsx
useGameEvents(bridge, (event) => {
  console.log('Event received:', event.type);
});
```

### `useGameCommand(bridge)`
Returns a stable command dispatcher safe to call before or after scenes attach:

```tsx
const send = useGameCommand(bridge);
return <button onClick={() => send({ type: 'restart' })}>Restart</button>;
```

### `usePhaserGame()`
Accesses the current `PhaserGameHandle` within child components of `<PhaserGame>`:

```tsx
const handle = usePhaserGame();
const activeScene = handle?.getScene('MainScene');
```

### `useSceneEvent(sceneKey, eventName, handler)`
Subscribes directly to a live Phaser Scene's event emitter (`scene.events`), automatically resubscribing if the scene restarts.

---

## React Strict Mode & Lifecycle

In development, React Strict Mode mounts, unmounts, and remounts components to detect side-effect leaks. `<PhaserGame>` handles this deterministically:
1. First mount creates Game #1.
2. Strict Mode cleanup runs `game.destroy(true)`, disconnects observers, removes event listeners, and removes any canvas elements.
3. Second mount creates Game #2 fresh.
4. Exactly one live Phaser game and canvas element remain active.

---

## Responsive Sizing

`<PhaserGame>` attaches a `ResizeObserver` to its outer wrapper. When dimensions change:
- Non-positive dimensions (hidden containers) are skipped.
- Clamping respects `minWidth` and `minHeight` and dynamically updates if props change.
- Updates are dispatched directly to the Phaser Scale Manager (`game.scale.resize(w, h)` and `setParentSize`).
- `lastAppliedSize` tracking prevents feedback loops.
- Observers and animation frames are disconnected upon unmount.

---

## Bridge Contract, Reliability & Observability

`phaserkit/bridge` provides a framework-independent bridge:
- **Snapshot equality**: Deduplicates updates using `Object.is` (or custom `equals`).
- **Command buffering**: Pre-attach commands are buffered up to `maxPendingCommands` (default 64) and dispatched in send order when a scene handler attaches.
- **Overflow observability**: When commands exceed capacity, the oldest command is dropped and `onOverflow(droppedCommand)` is called. The total count of dropped commands is observable via `bridge.droppedCommandCount`, and current pending count via `bridge.pendingCommandCount`.
- **Exception resilience**: If a snapshot subscriber or event listener throws, other listeners still receive notifications before an `AggregateError` is raised.

---

## Plain-Phaser Alternative

Games built with PhaserKit are completely independent of React:
- Phaser scenes and game state can run without `@phaserkit/react` or React DOM.
- The `phaserkit/bridge` package has zero DOM or browser dependencies and can be used in Node, vanilla JavaScript, or other UI frameworks.
