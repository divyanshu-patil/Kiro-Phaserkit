# Design: Interaction Engine

## Overview
A small cellular-automaton-style update over a 2D array of block IDs. Rules are data. The output is a new grid plus a change list that renderers can use for particles, sound cues, and tile rebuilds.

The engine is deliberately narrower than the component system: it transforms cells based on neighboring block IDs. Movement, hazards, swimming, conveyors, and launch behavior remain adapter-interpreted effects.

## Architecture
```text
interactions/rules.ts     InteractionRule, builtinRules, validateRules
interactions/step.ts      step(), settle(), grid-shape validation
```

## Components and Interfaces
```ts
export interface InteractionRule {
  id: string;
  trigger: string;
  target: string;
  neighborhood: 'adjacent4';
  result: string;
}

export type BlockGrid = string[][]; // block IDs, indexed [y][x]
export interface Change {
  x: number; y: number; from: string; to: string; ruleId: string;
}

export function validateRules(rules: InteractionRule[], registry: Registry): void;
export function step(grid: BlockGrid, rules: InteractionRule[]): {
  grid: BlockGrid; changes: Change[];
};
export function settle(grid: BlockGrid, rules: InteractionRule[], maxSteps?: number): {
  grid: BlockGrid; steps: number; settled: boolean;
};
```

`step` accepts rules that have already passed `validateRules`. Public integration points must validate registered rule sets before use. `step` still validates grid shape so malformed external level data fails predictably.

## V1 interaction catalogue
| Rule ID | Trigger neighbor | Target cell | Result | Meaning |
|---|---|---|---|---|
| `water-extinguishes-fire` | water | fire | empty | Water extinguishes adjacent fire |
| `fire-melts-ice` | fire | ice | water | Fire melts adjacent ice |

These are the only v1 built-in transformation rules. Do not invent extra built-ins merely to make the catalogue look larger. The existing nine blocks are sufficient for the first release.

## Future interaction extension points (not v1 implementation requirements)
- **Electricity / water / switch:** conduction and activation require propagation and events, not a simple `target -> result` transformation. Add only if the block registry and product scope are deliberately expanded.
- **Fire / explosive:** ignition can require timed state, chain propagation, and multi-cell effects. It needs a richer interaction model and new block data.
- **Freezing / melting variants:** add only when the intended material rules and cycle semantics are explicitly specified. Do not add a reverse transformation that creates an unintended cycle with `fire-melts-ice`.

These are roadmap candidates, not built-in rules and not work that should block completion of the current engine.

## Algorithm: step
1. Validate that the grid is rectangular; an empty grid is valid.
2. Sort rules by `id` lexicographically without mutating the caller's array.
3. For each cell in row-major order, inspect only rules whose `target` matches the cell.
4. For each candidate rule, inspect the four orthogonal neighbors in the **input snapshot**. Out-of-bounds positions do not match.
5. The first matching rule in sorted order wins for that cell.
6. Apply all selected replacements to a copy of the input grid and emit one `Change` per changed cell.

Complexity is O(W × H × R) for the straightforward implementation. An index by target ID is an optional optimization only if it preserves the same deterministic ordering.

## Algorithm: settle
Repeatedly call `step` using the previous output as the next input. Stop when a step returns no changes or when `maxSteps` is exhausted. A `settled` result means a fixpoint was actually observed; reaching the numeric limit while changes continue is not settled.

## Validation and error handling
`PhaserKitError` codes:
- `UNKNOWN_RULE_BLOCK`
- `NOOP_RULE`
- `RULE_CYCLE`
- `DUPLICATE_RULE_ID`
- `INVALID_RULE_NEIGHBORHOOD`
- `INVALID_GRID_SHAPE`

The transformation graph is an adjacency list: every rule adds an edge from `target` to `result`. DFS uses visiting/visited sets and examines all outgoing edges. This avoids losing edges when multiple rules share a target. This check is intentionally conservative: if any registered transformation path forms a cycle, reject the set, even if triggers may make that path unreachable in a particular level.

## Testing strategy
- Unit examples: water beside fire; fire beside ice; chain behavior where fire melts ice and the resulting water extinguishes fire on a subsequent step.
- Conflict test: two matching rules target the same cell; lexicographically smaller rule ID wins regardless of input rule order.
- Multiple-outgoing-edge test: two rules share a target and both target-to-result edges are included in cycle detection.
- Validation tests: unknown trigger, target, and result; no-op; duplicate ID; invalid neighborhood; cycle; malformed non-rectangular grid.
- Boundary tests: corners/edges, empty grid, empty rule list, and non-wrapping neighbors.
- Property tests: determinism, shape preservation, purity, change-list consistency, and settle fixpoint behavior.

## Correctness properties
1. **Determinism:** equal inputs produce deeply equal results.
2. **Closure:** validated rules and registered input cells produce only registered output IDs.
3. **Shape and purity:** output dimensions match input and input remains unchanged.
4. **Change consistency:** every changed cell has exactly one corresponding change record.
5. **Fixpoint:** when `settled` is true, one additional `step` produces no changes.
6. **Cycle rejection:** any directed cycle in the target-to-result graph is rejected.
7. **Rule-order independence:** permuting the supplied rule array does not change output because the engine sorts by rule ID.
