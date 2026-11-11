# Implementation Plan: Platformer Game

> Prerequisite: Spec 11 (React Integration) must be implemented and verified before this spec. The app must not create its own React/Phaser lifecycle.

- [ ] 1. App scaffold
  - [ ] 1.1 Create `apps/platformer` as a Vite + React 19 TypeScript app with Arcade Physics, depending on workspace `phaserkit` and `@phaserkit/react`
    - _Requirements: 4.1, 5.1, 5.4, 6.1_
  - [ ] 1.2 Create `skin.ts` (shared shape with the puzzle game); keep block ids out of every other app file
    - _Requirements: 4.2, 5.2_

- [ ] 2. Game scene and bridge
  - [ ] 2.1 Implement typed `game/bridge.ts` snapshot/event/command contracts using `phaserkit/bridge`
    - _Requirements: 1.5, 6.4_
  - [ ] 2.2 Implement `game/config.ts` and `game/DashScene.ts`: load levels, call `buildLevel`, set up camera, keyboard and touch input, death/goal handling
    - _Requirements: 1.1, 1.2, 1.4, 2.1_
  - [ ] 2.3 Wire `died`, `level_complete` and `tiles_changed` to snapshots/events and a visible tile effect
    - _Requirements: 2.3, 3.3_
  - [ ] 2.4 Publish elapsed-time snapshots only on integer-second changes; keep player/physics state out of React
    - _Requirements: 1.5, 1.6, 6.4, 6.6_
  - [ ] 2.5 Implement pause/resume, restart, next-level and scene cleanup (listeners, timers, `buildLevel` destroy)
    - _Requirements: 1.2, 1.3, 6.3_

- [ ] 3. React application shell
  - [ ] 3.1 Implement `App.tsx`, menu, level select, `Hud`, `Overlays` and touch controls
    - _Requirements: 1.3, 1.5, 6.5_
  - [ ] 3.2 Implement touch held-input commands with pointer down/up/cancel/leave and unmount cleanup
    - _Requirements: 1.1_
  - [ ] 3.3 Implement `levels.ts` with `parseLevel` validation and a React error overlay
    - _Requirements: 3.4_
  - [ ] 3.4 Add a React error boundary/fallback and responsive game container
    - _Requirements: 6.5, 6.7_

- [ ] 4. Levels and tests
  - [ ] 4.1 Design four levels; generate at least one through the `level-designer` agent and note it in README
    - _Requirements: 2.2, 3.1, 3.2, 3.3_
  - [ ]* 4.2 Write `levels.test.ts` for Properties 1 and 4
    - _Requirements: 3.1, 3.4, 4.1_
  - [ ]* 4.3 Write React shell tests for HUD snapshots, overlay commands, touch state and cleanup
    - _Requirements: 1.1, 1.3, 1.5, 6.4_
  - [ ]* 4.4 Add a real Phaser smoke test: mount `DashScene`, receive a snapshot, pause/resume, unmount and assert cleanup
    - _Requirements: 2.1, 6.3, 6.4_
  - [ ] 4.5 Instrument snapshot publication and verify no per-frame React updates (Property 3)
    - _Requirements: 1.5, 1.6, 6.4_
  - [ ] 4.6 Run the manual platformer checklist and `npm run verify:reuse`
    - _Requirements: 2.1, 2.2, 2.3, 5.1_

- [ ] 5. Cross-game reuse proof and delivery
  - [ ] 5.1 Confirm the platformer levels use the shared PhaserKit registry and include at least four block types also demonstrated by Crypt Slide
    - _Requirements: 4.1, 4.2_
  - [ ] 5.2 Add a short README/demo-guide mapping from each shared block to its puzzle counterpart; explain the different adapter interpretation and the React/Phaser split
    - _Requirements: 4.3_
  - [ ] 5.3 Verify this is a separately playable React app with its own controls, levels and gameplay loop
    - _Requirements: 4.4_
  - [ ] 5.4 Build with `vite build`, deploy static output and record the URL in README
    - _Requirements: 5.3_
