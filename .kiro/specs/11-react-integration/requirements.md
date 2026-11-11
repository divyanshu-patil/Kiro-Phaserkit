# Requirements: React Integration

## Introduction

`@phaserkit/react` is an optional package that lets React web applications mount, control and observe a real Phaser game built with PhaserKit. React owns the application shell, menus, HUD, overlays and lifecycle. Phaser owns rendering, scenes, physics, input latency and all high-frequency gameplay state. A framework-agnostic typed bridge (`phaserkit/bridge`) carries commands, low-frequency snapshots and meaningful events between the two.

This spec is the prerequisite for Specs 07, 08 and 09. It does not add React to PhaserKit Core or to the React-free Phaser runtime, and it does not implement React Native.

## Requirement 1: Package and dependency boundary

**User Story:** As a developer, I want React integration to be optional, so that plain Phaser and headless consumers never install React.

### Acceptance Criteria
1. THE React integration SHALL be a separate workspace package at `packages/react` with package name `@phaserkit/react`.
2. THE package SHALL declare `react`, `react-dom`, `phaser` and `phaserkit` as peer dependencies, with React `>=18.2 <20` and Phaser `^4.2.0`.
3. THE package SHALL export its public API from the package root and SHALL expose no deep-import requirement.
4. THE package SHALL NOT be a dependency of `phaserkit`; `packages/phaserkit/src/**` SHALL NOT import `react` or `react-dom`.
5. THE package SHALL import PhaserKit only through public entry points (`phaserkit`, `phaserkit/bridge`, `phaserkit/grid`, `phaserkit/platformer`, `phaserkit/testing`) and SHALL NOT deep-import `phaserkit/src/**`.
6. THE package SHALL be marked side-effect free where safe and SHALL NOT touch `window`, `document` or construct a Phaser game at module load time.
7. A boundary check SHALL fail the build if core or Phaser runtime imports React, or if `packages/react` imports PhaserKit internals.

## Requirement 2: Framework-agnostic bridge

**User Story:** As a Phaser scene author, I want to publish state and receive commands without importing React, so that the same game code runs under React or plain Phaser.

### Acceptance Criteria
1. THE core package SHALL expose `phaserkit/bridge` with `createGameBridge` and typed `GameBridge<Snapshot, Event, Command>` contracts.
2. THE bridge SHALL contain no React, Phaser or DOM imports and SHALL be usable in Node tests.
3. THE bridge SHALL support publishing a complete immutable snapshot, reading the latest snapshot, and subscribing to snapshot changes with an unsubscribe function.
4. THE bridge SHALL support emitting typed events and subscribing per event type or to all events, with unsubscribe functions.
5. THE bridge SHALL support sending typed commands to game code and registering a command handler with an unsubscribe function.
6. WHEN commands are sent before a handler attaches THE bridge SHALL buffer them up to a documented limit and deliver them once, in order, when the handler attaches.
7. THE bridge SHALL replay the latest snapshot to a new subscriber immediately when one exists; events SHALL NOT be replayed by default.
8. WHEN a snapshot is published THE bridge SHALL notify subscribers only when the value changes by reference or documented equality, and SHALL NOT require or perform per-frame publication.
9. THE bridge SHALL provide `dispose()` that is idempotent, clears listeners and pending commands, and prevents further delivery.
10. THE bridge's public API SHALL be fully generic and typed; no exported signature SHALL use `any`.

## Requirement 3: Game component and lifecycle

**User Story:** As a React developer, I want a component that owns a real Phaser game instance, so that mounting and unmounting are safe and predictable.

### Acceptance Criteria
1. THE package SHALL export `<PhaserGame>` accepting a Phaser `GameConfig` (or a factory), an optional bridge, container styling and lifecycle callbacks.
2. WHEN `<PhaserGame>` mounts THE component SHALL create the Phaser game exactly once after the container element exists, with the container as its parent.
3. THE component SHALL expose a typed `PhaserGameHandle` containing the live `Phaser.Game`, the container element, the bridge, scene lookup helpers and an idempotent `destroy()`.
4. THE handle SHALL become available through the game context, `onReady` and a React ref; `onReady` SHALL fire at most once per game instance.
5. WHEN the component unmounts THE component SHALL destroy the game, remove the canvas, disconnect observers, clear timers/listeners and mark the handle destroyed.
6. WHEN unmounting during boot THE component SHALL prevent late callbacks from updating React state or invoking `onReady`; a game created after disposal SHALL be destroyed immediately.
7. THE component SHALL support React Strict Mode's mount → cleanup → mount sequence without leaking a game, canvas, listener, observer or timer.
8. THE component SHALL support a second mount after unmount, creating a fresh game instance.
9. THE game SHALL NOT be created during render or stored in React state that changes per frame.
10. THE component SHALL render its container without re-rendering the Phaser canvas and SHALL NOT unmount/recreate the game on ordinary parent re-renders.

## Requirement 4: React hooks and context

**User Story:** As a React developer, I want idiomatic hooks for game access and events, so that UI components stay small and typed.

### Acceptance Criteria
1. THE package SHALL provide a context and `usePhaserGame()` hook returning the current `PhaserGameHandle` or `null` when no game is mounted.
2. THE package SHALL provide `useGameSnapshot(bridge)` backed by `useSyncExternalStore`, returning the latest snapshot or `undefined` before the first publish and re-rendering only when the snapshot changes.
3. THE package SHALL provide typed `useGameEvent(bridge, type, handler)` and an all-events variant; handlers SHALL be unsubscribed on unmount and on handler identity change.
4. THE package SHALL provide `useGameCommand(bridge)` returning a stable command sender, and apps MAY call `bridge.send` directly.
5. THE package SHALL provide `useSceneEvent(sceneKey, eventName, handler)` for subscribing to a live scene's event emitter, with safe resubscription when the scene or handle changes.
6. ALL hooks SHALL be SSR-import-safe (no DOM access at import) and Strict Mode safe (subscriptions balanced across effect runs).
7. Hooks SHALL NOT poll, subscribe to Phaser's per-frame update event for React state, or copy physics bodies into React.

## Requirement 5: Communication and runtime updates

**User Story:** As a React developer, I want UI actions to reach gameplay and gameplay state to reach the UI, so that the app feels responsive without React running the game.

### Acceptance Criteria
1. React SHALL send commands through the bridge or documented handle methods; it SHALL NOT mutate Phaser objects during render.
2. Phaser SHALL publish snapshots at meaningful boundaries (turn end, status change, level load/complete, death, integer-second HUD tick) and SHALL NOT publish per animation frame.
3. THE integration SHALL provide a documented path for runtime updates including scene start/restart, physics pause/resume, scale resize and scene-level data updates.
4. Static `GameConfig` options SHALL be captured at mount; a new static config SHALL require a documented remount (for example a changed `key`), not an implicit game recreation.
5. THE component SHALL apply runtime scale changes from its container; apps SHALL NOT need to call `game.destroy` or recreate the game to resize.
6. React state SHALL hold only UI-relevant snapshots/events, never the authoritative world, player body, physics velocity or animation frame.

## Requirement 6: Responsive containers

**User Story:** As a React developer, I want the game to fit its layout, so that it works on desktop and mobile web.

### Acceptance Criteria
1. `<PhaserGame>` SHALL fill its parent container using CSS and its own measured dimensions.
2. THE component SHALL observe the container with `ResizeObserver` and resize the Phaser Scale Manager.
3. THE component SHALL clamp dimensions to positive integers, honor documented minimums, and skip zero-size updates while the container is hidden.
4. THE component SHALL avoid resize feedback loops by comparing against the last applied size and batching updates.
5. THE component SHALL use the Scale Manager rather than manual canvas CSS scaling as the primary resize mechanism.
6. ON cleanup THE component SHALL disconnect the observer and cancel pending resize work.

## Requirement 7: Error handling

**User Story:** As a React developer, I want clear failure states, so that a boot or scene failure does not leave a blank page or a leaked game.

### Acceptance Criteria
1. WHEN game construction throws THE component SHALL catch the error, call `onError` with a typed error, render an accessible fallback, and leave no canvas.
2. WHEN a scene or boot callback reports an error THE integration SHALL surface it through `onError` without crashing unrelated React UI.
3. WHEN a game is created after unmount THE integration SHALL destroy it and SHALL NOT call `onReady`/`onError`.
4. Errors SHALL be reported with a stable `PhaserKitError` code or a documented `ReactIntegrationError` shape.
5. An app-provided error boundary or fallback SHALL be able to retry by remounting `<PhaserGame>` with a new key.

## Requirement 8: TypeScript and API quality

**User Story:** As a TypeScript developer, I want precise generic types, so that snapshots, events and commands are checked end to end.

### Acceptance Criteria
1. `PhaserGame`, its props, handle, bridge and hooks SHALL be generic over `Snapshot`, `Event` and `Command` where applicable.
2. Event hook types SHALL narrow the handler argument from the event's `type` discriminator.
3. Exported signatures SHALL avoid `any`; public types SHALL be documented with TSDoc.
4. THE package SHALL compile under the repository's strict TypeScript settings in both DOM and non-DOM type-check contexts where feasible.
5. THE example app and both games SHALL use the same exported generics without casts.

## Requirement 9: Example and verification

**User Story:** As a prospective user, I want a working example, so that I can copy a known-good integration.

### Acceptance Criteria
1. THE repository SHALL include `examples/react-example`, a Vite + React 19 app using `@phaserkit/react`, a real Phaser scene and a typed bridge.
2. THE example SHALL demonstrate mount, a React command reaching the scene, a snapshot/event reaching React, a responsive container, Strict Mode and an unmount/remount control.
3. THE example SHALL be included in the workspace, root typecheck, tests and `npm run verify:reuse`.
4. TESTS SHALL cover bridge buffering/subscription/disposal, hook subscriptions, mount/unmount/Strict Mode/remount lifecycle, cleanup, resize behavior and error handling.
5. AT LEAST one integration test SHALL run a real Phaser game instance (HEADLESS where the installed Phaser 4 supports it in the test DOM; otherwise a browser test) and SHALL NOT substitute a fake `Phaser.Game` for that suite.
6. A high-frequency guard SHALL assert that a running scene does not publish snapshots or re-render React per frame.
7. `npm run typecheck`, `npm test`, `npm run verify:reuse` and the example production build SHALL pass before this spec is complete.
8. `docs/react.md` SHALL document the component, hooks, bridge contract, lifecycle, Strict Mode, resizing and the React/game responsibility split.

## Requirement 10: Scope constraints

**User Story:** As a maintainer, I want a focused integration, so that React does not become an alternative game engine.

### Acceptance Criteria
1. THE integration SHALL NOT implement React Native or non-web renderers.
2. THE integration SHALL NOT replace Phaser's game loop, renderer, physics or scene system with React rendering.
3. THE integration SHALL NOT move per-frame gameplay state into React or recreate the game on ordinary state changes.
4. THE integration SHALL NOT add React to PhaserKit Core, the pure grid adapter, the interaction engine, the conformance suite or the Phaser runtime.
5. THE integration SHALL preserve existing PhaserKit public APIs unless an additive, documented change is required.
