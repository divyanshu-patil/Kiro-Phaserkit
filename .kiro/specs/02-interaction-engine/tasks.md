# Implementation Plan: Interaction Engine

- [ ] 1. Rule model and validation
  - [ ] 1.1 Define `InteractionRule`, `builtinRules` (water-extinguishes-fire, fire-melts-ice)
    - _Requirements: 1.1, 1.5_
  - [ ] 1.2 Implement `validateRules` (unknown ids, no-op, cycle detection via DFS on transformation graph)
    - _Requirements: 1.2, 1.3, 1.4_
  - [ ]* 1.3 Write property test for Property 6 (cycles rejected) and unit tests for the other error codes
    - _Requirements: 1.2, 1.3, 1.4_

- [ ] 2. Step and settle
  - [ ] 2.1 Implement `step` with snapshot reads, deterministic rule order, and change list
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  - [ ] 2.2 Implement `settle` with `maxSteps` guard
    - _Requirements: 3.1, 3.2_
  - [ ]* 2.3 Write property tests for Properties 1 to 5
    - _Requirements: 2.1, 2.3, 2.4, 2.5, 3.3, 4.2_

- [ ] 3. Integration
  - [ ] 3.1 Export `step`, `settle`, `builtinRules`, `validateRules` from the public API
    - _Requirements: 4.1_
  - [ ] 3.2 Add a worked example to `docs/blocks.md` (fire melts ice, water then extinguishes fire)
    - _Requirements: 1.5_
