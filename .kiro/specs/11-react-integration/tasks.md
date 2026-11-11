# Implementation Plan: React Integration

> This spec is implemented before Specs 07–09 even though it is numbered after Spec 10. Do not start game implementation until every task here is verified.

- [ ] 1. Capability and boundary checks
  - [ ] 1.1 Verify the installed Phaser 4 release can boot `Phaser.HEADLESS` in jsdom/Vitest; record the result and choose the real-instance test path (Vitest + jsdom or Playwright)
  - [ ] 1.2 Verify Phaser 4 `GameConfig` parent/scale/destroy APIs against current docs, including `scale.resize`, `game.destroy(true)` and boot/destroy events
  - [ ] 1.3 Add a boundary check that fails if `packages/phaserkit/src/**` imports React, or `packages/react/src/**` deep-imports `phaserkit/src/**`
  - _Requirements: 1.4, 1.5, 1.7, 9.5_

- [ ] 2. Framework-agnostic bridge
  - [ ] 2.1 Add `packages/phaserkit/src/bridge/index.ts` with `createGameBridge`, `GameBridge`, `GameEvent` and `GameCommand`
  - [ ] 2.2 Implement snapshot store, latest-snapshot replay, change-only notification, event fan-out and idempotent unsubscribe
  - [ ] 2.3 Implement command handler attachment, buffered pre-attach delivery, order preservation, buffer limit and `dispose`
  - [ ] 2.4 Export `phaserkit/bridge` from `packages/phaserkit/package.json`
  - [ ]* 2.5 Add pure bridge tests for publish/subscribe, events, commands, buffering, overflow, disposal and no React/Phaser/DOM imports
  - _Requirements: 2.1–2.10_

- [ ] 3. React package scaffold
  - [ ] 3.1 Create `packages/react` with name `@phaserkit/react`, root export, side-effect-free metadata and peer deps (`react`, `react-dom`, `phaser`, `phaserkit`)
  - [ ] 3.2 Add React 19, React DOM, React Testing Library, jsdom, Vite and plugin-react as dev dependencies
  - [ ] 3.3 Add tsconfig, Vitest jsdom config and `.test.tsx` inclusion; add the package to the root workspace and typecheck graph
  - [ ] 3.4 Define public generic types: `PhaserGameProps`, `PhaserGameHandle`, `ReactIntegrationError`, event/command constraints; no `any` in exports
  - _Requirements: 1.1–1.3, 1.6, 8.1–8.4_

- [ ] 4. Config, resize and errors
  - [ ] 4.1 Implement `normalize-config.ts`: parent, scale parent/mode, initial dimensions, no mutation of the caller's config
  - [ ] 4.2 Implement `resize.ts`: `ResizeObserver`, positive integer clamping, zero-size skip, last-size comparison, coalesced updates, cleanup
  - [ ] 4.3 Implement `errors.ts`: stable codes, cause preservation and conversion of `PhaserKitError`
  - [ ]* 4.4 Add unit tests for config normalization, resize math, hidden containers, observer cleanup and error normalization
  - _Requirements: 5.4, 5.5, 6.1–6.6, 7.4_

- [ ] 5. `<PhaserGame>` lifecycle
  - [ ] 5.1 Render a stable container and create the game in an effect after the container exists; never in render
  - [ ] 5.2 Add `PhaserGameContext`, forwarded ref and `onReady`; expose `game`, `container`, `bridge`, scene lookup, pause/resume/resize/destroy
  - [ ] 5.3 Implement generation/disposed guards for asynchronous boot callbacks, unmount during boot and late errors
  - [ ] 5.4 Implement deterministic cleanup: game listeners, canvas, observer, pending resize, handle state and `onDestroy`
  - [ ] 5.5 Capture static config at mount; document remount via `key`; avoid recreation on parent re-render
  - [ ] 5.6 Render the accessible fallback on construction failure and leave no canvas
  - [ ]* 5.7 Add component tests for mount, `onReady` once, ref/context, second mount, unmount during boot, config capture and construction failure
  - _Requirements: 3.1–3.10, 5.1, 5.4, 7.1–7.5_

- [ ] 6. Hooks
  - [ ] 6.1 Implement `usePhaserGame`
  - [ ] 6.2 Implement `useGameSnapshot` with `useSyncExternalStore` and a stable `getSnapshot`
  - [ ] 6.3 Implement typed `useGameEvent` (per type and all events) with balanced subscribe/unsubscribe
  - [ ] 6.4 Implement `useGameCommand`
  - [ ] 6.5 Implement `useSceneEvent` with scene readiness handling and safe resubscription
  - [ ]* 6.6 Add hook tests for initial/latest snapshot, event filtering, handler change, unmount balance, scene events and Strict Mode
  - _Requirements: 4.1–4.7, 8.2_

- [ ] 7. Real Phaser integration tests
  - [ ] 7.1 Add a minimal real scene that receives a command, mutates game state and publishes a snapshot at a boundary
  - [ ] 7.2 Add a mount/command/snapshot/pause/resume/unmount test using a real `Phaser.Game` (HEADLESS or browser per task 1.1)
  - [ ]* 7.3 Add Strict Mode double-mount and unmount-during-boot integration tests asserting one game/canvas and no leaks
  - [ ]* 7.4 Instrument publication and renders; assert a running scene publishes at boundaries only, not per frame
  - [ ]* 7.5 Assert the canvas, scene listeners and bridge subscriptions are gone after unmount; verify a fresh mount works
  - _Requirements: 3.5–3.8, 5.2, 9.4–9.6_

- [ ] 8. Example application
  - [ ] 8.1 Create `examples/react-example` as a Vite + React 19 app importing workspace `phaserkit` and `@phaserkit/react`
  - [ ] 8.2 Add a real Phaser scene, a typed snapshot/event/command bridge, React command buttons and snapshot/event display
  - [ ] 8.3 Add a responsive game container, Strict Mode, unmount/remount control and error fallback
  - [ ] 8.4 Add `examples/*` to the workspace, root typecheck, test discovery and `verify:reuse` scope
  - [ ]* 8.5 Add an example smoke test or document the manual verification checklist; verify the production build
  - _Requirements: 9.1–9.3, 9.7_

- [ ] 9. Documentation and final verification
  - [ ] 9.1 Write `docs/react.md`: component, props/handle, hooks, bridge contract, lifecycle, Strict Mode, resizing, error handling and responsibility split
  - [ ] 9.2 Document the example and the plain-Phaser alternative (game can run without `@phaserkit/react`)
  - [ ] 9.3 Run `npm run typecheck`, `npm test`, `npm run verify:reuse`, the example build and the capability test path; record results
  - [ ] 9.4 Confirm no React dependency leaked into core/runtime and no Phaser dependency leaked into the bridge
  - [ ] 9.5 Commit the completed spec and report the verification evidence before starting Spec 07
  - _Requirements: 1.4–1.7, 9.7, 9.8, 10.1–10.5_

## Sequencing notes

- Task 2 is pure and should land before any React package code; Specs 07–09 depend on its contract.
- Task 5 depends on tasks 3 and 4. Do not create a temporary second lifecycle in the example or apps.
- Task 7 must use a real Phaser instance. If HEADLESS cannot boot under jsdom, switch that suite to Playwright rather than mocking `Phaser.Game`.
- Keep `packages/react` thin. Game rules, scenes and block behavior stay in apps and PhaserKit adapters.
- Do not start Spec 07 until tasks 1–9 pass and the result is reported.
