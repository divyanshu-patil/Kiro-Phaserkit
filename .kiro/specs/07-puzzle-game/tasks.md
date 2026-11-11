# Implementation Plan: Puzzle Game

> Prerequisite: Spec 11 (React Integration) must be implemented and verified before this spec. Do not create a second ad-hoc React/Phaser lifecycle in the app.

- [x] 1. App scaffold
  - [x] 1.1 Create `apps/puzzle-game` as a Vite + React 19 TypeScript app depending on workspace `phaserkit` and `@phaserkit/react`
    - _Requirements: 3.1, 5.1, 6.1, 7.3_
  - [x] 1.2 Create `skin.ts` with a spooky palette (placeholder shapes or emoji); keep block ids out of every other app file
    - _Requirements: 3.3, 4.2_

- [x] 2. Game session and scene
  - [x] 2.1 Implement `game/session.ts`: load validated levels, `createWorld`, `createGridContext`, move/undo/restart, move count and snapshot
    - _Requirements: 1.1, 1.4, 1.6, 2.5_
  - [x] 2.2 Implement typed `game/bridge.ts` snapshot/event/command contracts using `phaserkit/bridge`
    - _Requirements: 1.6, 6.4_
  - [x] 2.3 Implement `game/CryptScene.ts`: render the grid from `skin.ts`, subscribe to commands, call the grid adapter, animate `changed` cells, publish snapshots/events
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 2.5, 4.1_
  - [x] 2.4 Implement `game/config.ts` and mount the scene through `<PhaserGame>`; keep the game instance out of React state
    - _Requirements: 6.2, 6.6_

- [x] 3. React application shell
  - [x] 3.1 Implement `App.tsx`, menu, level select, `Hud`, `Overlays`, and touch controls from the bridge snapshot/events
    - _Requirements: 1.2, 1.3, 1.5, 4.3, 4.4, 6.5_
  - [x] 3.2 Implement keyboard commands (arrows/WASD, Z, R) with cleanup and repeat handling
    - _Requirements: 1.1, 1.2, 1.4_
  - [x] 3.3 Implement `levels.ts` with `parseLevel` validation and a React error screen before mounting the game
    - _Requirements: 2.4_
  - [x] 3.4 Add a React error boundary/fallback and responsive game container
    - _Requirements: 6.5, 6.7_

- [x] 4. Levels and tests
  - [x] 4.1 Design five levels with `solution` strings and the progressive block order
    - _Requirements: 2.1, 2.2, 2.3_
  - [x]* 4.2 Write `solutions.test.ts` replaying every solution headlessly
    - _Requirements: 2.3_
  - [x]* 4.3 Write `session.test.ts` for Properties 2 and 4 (undo exactness, snapshot/world agreement)
    - _Requirements: 1.4, 1.6, 6.4_
  - [x]* 4.4 Write `app.test.tsx` with a real `<PhaserGame>` mount, HUD/overlay command flow, Strict Mode and unmount cleanup
    - _Requirements: 1.1, 1.6, 6.3, 6.5_
  - [x] 4.5 Verify `npm run verify:reuse` finds no block ids outside `skin.ts`
    - _Requirements: 3.2, 3.4_

- [x] 5. Cross-game reuse proof and delivery
  - [x] 5.1 Confirm the puzzle levels use the shared PhaserKit registry and include at least four block types also demonstrated by Graveyard Dash
    - _Requirements: 5.1, 5.2_
  - [x] 5.2 Add a short README/demo-guide mapping from each shared block to its platformer counterpart; explain the different adapter interpretation and the React/Phaser split
    - _Requirements: 5.3, 6.2_
  - [x] 5.3 Verify this is a separately playable React app with its own levels, UI and gameplay loop
    - _Requirements: 5.4_
  - [x] 5.4 Build with `vite build`, deploy static output and record the URL in README
    - _Requirements: 7.1, 7.2_
