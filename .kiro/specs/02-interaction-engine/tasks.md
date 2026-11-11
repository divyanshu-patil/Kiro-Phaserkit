# Implementation Plan: Interaction Engine

- [x] 1. Rule model and validation
  - [x] 1.1 Define `InteractionRule` and the two v1 built-ins (`water-extinguishes-fire`, `fire-melts-ice`)
    - _Requirements: 1.1, 1.7_
  - [x] 1.2 Implement `validateRules` for registered IDs, no-op rules, and cycle detection
    - _Requirements: 1.2, 1.3, 1.6_
  - [x] 1.3 Verify validation edge cases: actual invalid-field context, duplicate IDs, invalid neighborhood, and multiple outgoing edges per target
    - _Requirements: 1.2, 1.4, 1.5, 1.6_
  - [x] 1.4 Add tests proving every target-to-result edge participates in DFS cycle detection
    - _Requirements: 1.6_

- [x] 2. Step and settle
  - [x] 2.1 Implement `step` with rectangular-grid validation, snapshot reads, deterministic rule order, non-wrapping boundaries, and change list
    - _Requirements: 2.1–2.7, 4.3, 4.4_
  - [x] 2.2 Implement `settle` with an explicit max-step safety bound and accurate `settled` result
    - _Requirements: 3.1–3.4_
  - [x] 2.3 Add unit and property tests for determinism, purity, shape, conflict resolution, boundaries, and change-list consistency
    - _Requirements: 2.1–2.7, 4.1–4.3_
  - [x] 2.4 Add settle tests for immediate fixpoint, multi-step chain, zero limit, and exhausted limit
    - _Requirements: 3.1–3.4_

- [ ] 3. Integration
  - [ ] 3.1 Export `step`, `settle`, `builtinRules`, and `validateRules` from the public API
    - _Requirements: 1.7, 4.4_
  - [ ] 3.2 Confirm both adapters call the same interaction engine and do not reimplement its rules
    - _Requirements: 5.1, 5.2_
  - [ ] 3.3 Add a worked documentation example showing fire melts ice, then water extinguishes fire on a later step
    - _Requirements: 1.7, 2.1, 5.1_
  - [ ] 3.4 Document future interaction candidates as deferred; do not implement electricity, switches, or explosives in v1
    - _Requirements: 1.8, 5.3_

- [ ] 4. Release verification
  - [ ] 4.1 Run the full core test suite and typecheck
  - [ ] 4.2 Verify no Phaser imports or I/O were introduced into the interaction engine
    - _Requirements: 4.1_
