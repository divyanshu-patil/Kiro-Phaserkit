# Requirements: Interaction Engine

## Introduction
A deterministic, pure engine that applies data-driven environmental interactions to a grid of block IDs. Both games use the same engine: the puzzle game calls it once per turn, while the platformer calls it on a configured simulation tick. The v1 built-in interaction catalogue intentionally contains two elemental transformations; the engine must be extensible without treating every gameplay effect as a transformation rule.

## Requirements

### Requirement 1: Rule format and registration
**User Story:** As a toolkit author, I want interaction rules represented as data, so new interactions can be registered without changing the engine algorithm.

#### Acceptance Criteria
1. THE engine SHALL define a rule as `{ id, trigger, target, neighborhood: 'adjacent4', result }`, where `trigger` and `target` are registered block IDs and `result` is the registered block ID that replaces the target cell.
2. WHEN a rule set is validated THE engine SHALL reject unknown trigger, target, or result IDs with `UNKNOWN_RULE_BLOCK` and identify the actual invalid field in error context.
3. WHEN a rule set is validated THE engine SHALL reject a rule whose result equals its target with `NOOP_RULE`.
4. WHEN a rule set is validated THE engine SHALL reject duplicate rule IDs with `DUPLICATE_RULE_ID`.
5. WHEN a rule set is validated THE engine SHALL reject unsupported neighborhood values with `INVALID_RULE_NEIGHBORHOOD`.
6. THE engine SHALL build a directed transformation graph using every target-to-result edge (not a single overwritten edge per target) and reject cycles with `RULE_CYCLE`. Multiple rules may share a target; all edges must be considered.
7. THE engine SHALL provide these v1 built-in rules:
   - `water-extinguishes-fire`: a fire cell adjacent to water becomes empty.
   - `fire-melts-ice`: an ice cell adjacent to fire becomes water.
8. THE v1 built-in catalogue SHALL NOT add rules for electricity, switches, explosives, or other block types that are not in the v1 block registry. Such interactions are documented as future extensions, not silently assumed to exist.

### Requirement 2: Step semantics
**User Story:** As a game developer, I want one predictable update step, so interaction behavior is identical in both games.

#### Acceptance Criteria
1. WHEN `step(grid, rules)` is called THE engine SHALL read all triggers from the original input snapshot and write replacements to a new grid (simultaneous update).
2. IF more than one rule can transform the same target cell in one step THEN THE engine SHALL apply the matching rule with the lowest ID in lexicographic order.
3. THE engine SHALL return `{ grid, changes }`, where each change is `{ x, y, from, to, ruleId }` and coordinates use `x` for column and `y` for row.
4. THE engine SHALL NOT mutate its input grid or rule list.
5. THE engine SHALL preserve grid dimensions and row ordering.
6. THE engine SHALL treat cells outside the grid as non-matching neighbors; it SHALL NOT wrap at edges.
7. THE engine SHALL support an empty rule list and return an unchanged copy with an empty change list.

### Requirement 3: Settle
**User Story:** As a level designer, I want to precompute a stable state of a level, so tools can reason about the result.

#### Acceptance Criteria
1. WHEN `settle(grid, rules, maxSteps)` is called THE engine SHALL repeat `step` until no changes occur or `maxSteps` is reached; the default SHALL be 64.
2. THE engine SHALL return `{ grid, steps, settled }`, where `settled` is true only when a step produces no changes, and false when the step limit is exhausted while changes are still occurring.
3. THE engine SHALL document that `maxSteps` is a safety bound, not a guarantee that every arbitrary grid settles within 64 steps.
4. WHEN `maxSteps` is zero THE engine SHALL return the input-equivalent grid, `steps: 0`, and `settled: false` unless the implementation explicitly checks the initial state and proves it is already stable.

### Requirement 4: Purity, determinism, and validation
#### Acceptance Criteria
1. THE engine SHALL contain no randomness, clocks, I/O, Phaser imports, or mutable global state.
2. WHEN called twice with deeply equal inputs THE engine SHALL return deeply equal outputs.
3. THE engine SHALL validate rectangular grid shape at its public boundary and report malformed grids with `INVALID_GRID_SHAPE` rather than failing with an incidental runtime error.
4. Rule validation SHALL be performed at registration/integration boundaries; `step` SHALL have a documented contract for receiving validated rules.

### Requirement 5: Separation from component effects
**User Story:** As a PhaserKit user, I want to know which behaviors belong in interaction rules versus component effects.

#### Acceptance Criteria
1. THE interaction engine SHALL handle only discrete, grid-wide block transformations caused by neighboring block IDs.
2. THE grid and platformer adapters SHALL continue to interpret component effects such as `slide`, `launch`, `hazard`, `swim`, and `conveyor`; these SHALL NOT be duplicated as interaction rules.
3. WHEN a future interaction needs multiple outputs, state changes, propagation, or timed behavior (for example electricity activating a switch), THE design SHALL introduce an explicit richer interaction result/event model rather than forcing it into the current single-cell `result` field.
