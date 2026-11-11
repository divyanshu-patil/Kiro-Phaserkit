# Implementation Plan: Conformance Suite

- [x] 1. Signatures
  - [x] 1.1 Implement scenario builders per effect kind in `testing/signature.ts` (effects are isolated with a probe copy of the block)
    - _Requirements: 2.2, 2.3_
  - [x] 1.2 Implement `gridSignature` using the grid adapter and `platformerSignature` using `simulateKinematic`
    - _Requirements: 2.2, 2.3_

- [x] 2. Checks and report
  - [x] 2.1 Implement `runConformance` with the eight named checks, catching scenario errors into `detail`
    - _Requirements: 1.1, 2.1, 2.4, 2.5, 3.1_
  - [x] 2.2 Implement `runAll` and markdown table output to `docs/conformance.md`
    - _Requirements: 1.3, 5.1_

- [x] 3. Negative tests
  - [x] 3.1 Create fixtures: unknown effect, out-of-range param, fake slide (friction equals the control surface), override without reason, signature mismatch
    - _Requirements: 3.2, 4.1_
  - [x]* 3.2 Write tests asserting each fixture fails the expected check, and each built-in passes
    - _Requirements: 2.4, 4.1_

- [x] 4. Property tests and wiring
  - [x]* 4.1 Write property tests for Properties 1 to 6
    - _Requirements: 1.1, 1.2, 2.1, 2.4, 3.1_
  - [x] 4.2 Add `npm run test:conformance`, non-zero exit on failure, and confirm the `conformance-on-core-change` hook runs it
    - _Requirements: 5.1, 5.2_
  - [x] 4.3 Export `phaserkit/testing` entry point
    - _Requirements: 1.1_
