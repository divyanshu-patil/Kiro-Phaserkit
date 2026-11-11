# Design: Interaction Engine

## Overview
A cellular-automaton style update over a 2D array of block ids. Rules are data. Output is a new grid plus a change list that renderers use for particles and tile rebuilds.

## Architecture
```
interactions/rules.ts     InteractionRule type, builtinRules, validateRules (ids, no-op, cycle check)
interactions/step.ts      step(), settle()
```

## Components and Interfaces
```ts
export interface InteractionRule {
  id: string; trigger: string; target: string;
  neighborhood: 'adjacent4'; result: string;
}
export type BlockGrid = string[][];            // block ids, [y][x]
export interface Change { x: number; y: number; from: string; to: string; ruleId: string }

export function validateRules(rules: InteractionRule[], reg: Registry): void; // throws PhaserKitError
export function step(grid: BlockGrid, rules: InteractionRule[]): { grid: BlockGrid; changes: Change[] };
export function settle(grid: BlockGrid, rules: InteractionRule[], maxSteps?: number):
  { grid: BlockGrid; steps: number; settled: boolean };
```

## Algorithm (step)
1. Sort rules by `id` once.
2. For each cell (row-major) whose id equals some rule's `target`, check the four neighbors in the **input** grid for the rule's `trigger`.
3. First matching rule (sorted order) decides the cell's new id; record a Change.
4. Build the output grid from the input with those replacements. Complexity O(W·H·R).

## Data Models
Reuse `BlockGrid` from the grid adapter. Platformer tilemaps are converted to a `BlockGrid` before calling `step`.

## Error Handling
`PhaserKitError` codes: `UNKNOWN_RULE_BLOCK`, `NOOP_RULE`, `RULE_CYCLE`.

## Testing Strategy
Unit examples (water beside fire; fire beside ice; chain: fire melts ice, then new water extinguishes the fire next step). PBT with fast-check over random small grids and the built-in rules.

## Correctness Properties
### Property 1: Determinism
_For any_ grid, `step(grid, rules)` called twice SHALL return deeply equal results.
**Validates: Requirements 2.1, 4.2**

### Property 2: Closure over registered blocks
_For any_ grid whose cells are registered block ids, every cell of the output SHALL be a registered block id.
**Validates: Requirements 1.2, 2.1**

### Property 3: Shape preservation and purity
_For any_ grid, the output SHALL have identical dimensions and the input SHALL be unchanged after the call.
**Validates: Requirements 2.4, 2.5**

### Property 4: Change list consistency
_For any_ grid, the number of changes SHALL equal the number of cells that differ between input and output, and each change SHALL describe exactly that difference.
**Validates: Requirement 2.3**

### Property 5: Settle reaches a fixpoint
_For any_ grid and acyclic rule set, `settle` SHALL return `settled: true`, and one more `step` on the result SHALL produce no changes (idempotence at fixpoint).
**Validates: Requirements 3.1, 3.2, 3.3**

### Property 6: Cycles are rejected
_For any_ rule set containing a transformation cycle, `validateRules` SHALL throw `RULE_CYCLE`.
**Validates: Requirement 1.4**
