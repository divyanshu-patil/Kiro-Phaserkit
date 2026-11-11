# Implementation Plan: Grid Adapter

- [x] 1. World model
  - [x] 1.1 Implement `GridWorld`, `createWorld(level, registry)` (reject spawn in solid)
    - _Requirements: 1.1, 1.3_

- [x] 2. Movement pipeline
  - [x] 2.1 Implement basic move with `blocked` event and the shared `enter(cell)` helper (hazard, goal, swim)
    - _Requirements: 1.1, 1.2, 4.1, 5.1, 6.2_
  - [x] 2.2 Implement slide loop with W·H guard
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 2.3 Implement launch with stop-before-solid
    - _Requirements: 3.1, 3.2_
  - [x] 2.4 Implement conveyor chain (max 8)
    - _Requirements: 5.2_
  - [x] 2.5 Wire the interaction `step` at end of turn and post-step hazard check
    - _Requirements: 6.1, 6.4_

- [x] 3. History and undo
  - [x] 3.1 Implement `undo(history)`
    - _Requirements: 6.3_

- [x] 4. Tests
  - [x]* 4.1 Scenario tests for ice corridor, spring, fire at end of slide, conveyor chain, goal during slide
    - _Requirements: 2.1, 3.1, 4.1, 5.2, 6.2_
  - [x]* 4.2 Property tests for Properties 1 to 6
    - _Requirements: 1.3, 2.3, 4.1, 4.2, 6.3_

- [x] 5. Export `phaserkit/grid` entry point
  - _Requirements: 6.1_
