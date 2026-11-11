# Requirements: Interaction Engine

## Introduction
A deterministic, pure engine that applies element interaction rules (water extinguishes fire, fire melts ice) to a grid of block ids. Both games call the same `step` function: the puzzle game once per turn, the platformer on a timer.

## Requirements

### Requirement 1: Rule format and registration
**User Story:** As a toolkit author, I want interaction rules as data, so that new elemental behavior needs no engine changes.

#### Acceptance Criteria
1. THE engine SHALL define a rule as `{ id, trigger, target, neighborhood: 'adjacent4', result }` where `trigger` and `target` are block ids and `result` is the block id that replaces the target.
2. WHEN a rule set is validated THE engine SHALL reject rules that reference unregistered block ids with `UNKNOWN_RULE_BLOCK`.
3. WHEN a rule set is validated THE engine SHALL reject a rule whose result equals its target with `NOOP_RULE`.
4. WHEN a rule set is validated THE engine SHALL build a transformation graph (target to result) and reject cycles with `RULE_CYCLE`.
5. THE engine SHALL provide the built-in rules `water-extinguishes-fire` (fire next to water becomes empty) and `fire-melts-ice` (ice next to fire becomes water).

### Requirement 2: Step semantics
**User Story:** As a game developer, I want one predictable update step, so that behavior is identical in both games.

#### Acceptance Criteria
1. WHEN `step(grid, rules)` is called THE engine SHALL read only from the input snapshot and write to a new grid (simultaneous update).
2. IF more than one rule targets the same cell in one step THEN THE engine SHALL apply the rule with the lowest id in lexicographic order.
3. THE engine SHALL return `{ grid, changes }` where each change is `{ x, y, from, to, ruleId }`.
4. THE engine SHALL NOT mutate its input.
5. THE engine SHALL preserve grid dimensions.

### Requirement 3: Settle
**User Story:** As a level designer, I want to precompute the stable state of a level, so that tools can reason about it.

#### Acceptance Criteria
1. WHEN `settle(grid, rules, maxSteps)` is called THE engine SHALL repeat `step` until no changes occur or `maxSteps` (default 64) is reached.
2. THE engine SHALL return `{ grid, steps, settled }` where `settled` is false only if `maxSteps` was reached.
3. WHEN the rule set is acyclic and `maxSteps` is at least `width * height * depth` THE engine SHALL always report `settled: true`.

### Requirement 4: Purity and determinism
#### Acceptance Criteria
1. THE engine SHALL contain no randomness, clocks, or I/O.
2. WHEN called twice with equal inputs THE engine SHALL return deeply equal outputs.
