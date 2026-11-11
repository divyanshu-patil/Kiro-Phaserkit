# Requirements: Conformance Suite

## Introduction
The "proof layer". For any block (built-in or agent-authored) the suite checks schema validity and verifies that the grid adapter and the platformer adapter agree on what the block does. A block that does not pass is never written to disk. This is what makes PhaserKit's blocks verified rather than assumed.

## Requirements

### Requirement 1: Conformance API and report
**User Story:** As a toolkit user or agent, I want a machine-readable pass/fail report for a block, so that I know it is safe to use.

#### Acceptance Criteria
1. THE suite SHALL expose `runConformance(def, registry)` returning `{ id, passed, checks: { name, passed, detail }[] }`.
2. THE report SHALL be JSON-serializable and deterministic for equal input.
3. THE suite SHALL expose `runAll(registry)` returning one report per registered block.

### Requirement 2: Checks
#### Acceptance Criteria
1. THE suite SHALL run these checks per block: `schema`, `vocabulary`, `params`, `grid-signature`, `platformer-signature`, `signature-agreement`, `override-reason`, `interaction-rules`.
2. WHEN a block declares effects THE suite SHALL derive a behavior signature in each adapter using scenario simulations (grid: `move` corridor scenarios; platformer: `simulateKinematic` scenarios).
3. THE behavior signature SHALL contain booleans `carries`, `launches`, `lethal`, `drags`, `transports`.
4. WHEN both signatures are derived THE suite SHALL fail `signature-agreement` if any boolean differs, unless `adapterOverrides.reason` is present.
5. WHEN a block has an `element` THE suite SHALL verify every interaction rule that mentions it references registered blocks and keeps the rule set acyclic.

### Requirement 3: Control baselines
#### Acceptance Criteria
1. THE suite SHALL compare behavior against control blocks (`empty`, `wall`) and require control signatures to be all-false.
2. IF a `slide` block with friction equal to the control surface's friction is checked THEN THE suite SHALL fail `grid-signature` or `platformer-signature` because it behaves like a plain block.

### Requirement 4: Negative tests
**User Story:** As a skeptical judge, I want proof the suite can fail.

#### Acceptance Criteria
1. THE repo SHALL include deliberately broken fixture blocks (unknown effect, out-of-range param, slide with no slide, override without reason, signature mismatch) and tests asserting each fails with the expected check.

### Requirement 5: CLI and CI
#### Acceptance Criteria
1. WHEN `npm run test:conformance` runs THE suite SHALL check every built-in block and the interaction rules, write `docs/conformance.md` (table of block × check) and exit non-zero on any failure.
2. THE hook `conformance-on-core-change` SHALL run this command after relevant files are saved.
