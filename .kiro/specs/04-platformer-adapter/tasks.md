# Implementation Plan: Platformer Adapter

- [x] 1. Pure layer
  - [x] 1.1 Implement `resolveEffect` and constants in `platformer/resolve.ts`
    - _Requirements: 1.1, 1.2, 2.1, 2.2, 2.3, 3.1, 3.2_
  - [x] 1.2 Implement `simulateKinematic` in `testing/kinematic.ts`
    - _Requirements: 6.1_
  - [x]* 1.3 Write property tests for Properties 1 to 6
    - _Requirements: 1.2, 2.1, 2.2, 2.3, 3.1, 3.2_

- [x] 2. Phaser glue (verified against Phaser 4.2.1 types)
  - [x] 2.1 Implement `buildLevel`: static tiles for solid blocks, overlap zones for non-solid blocks, skin lookup
    - _Requirements: 3.3, 4.1, 4.3_
  - [x] 2.2 Implement player attach: per-frame effect resolution, apply `ActorDelta`, death and respawn
    - _Requirements: 1.3, 3.1_
  - [x] 2.3 Implement goal zone and `level_complete`
    - _Requirements: 4.2_
  - [x] 2.4 Implement interaction ticks with incremental tile rebuild and `tiles_changed` event
    - _Requirements: 5.1, 5.2_

- [x] 3. Verification
  - [x] 3.1 Add manual playtest checklist `docs/platformer-checklist.md` (ice slides, spring launches, fire kills, water buoyancy, conveyor drift, fire melts ice over time)
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 5.1_
  - [x] 3.2 Export `phaserkit/platformer` entry point
    - _Requirements: 1.3_
