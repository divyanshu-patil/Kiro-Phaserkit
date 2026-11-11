# Design: Grid Adapter

## Overview
`move(world, dir, ctx)` is a pure function: it copies the world, resolves effects per the fixed turn order, then runs one interaction step. Effects are interpreted from block data in the registry, so the adapter contains no block ids.

## Architecture
```
grid/world.ts     GridWorld, Actor, createWorld(level, registry)
grid/move.ts      move(), resolution pipeline
grid/history.ts   push/undo helpers
```

## Components and Interfaces
```ts
export type Dir = 'U' | 'D' | 'L' | 'R';
export interface GridWorld {
  grid: string[][];                 // block ids
  actor: { x: number; y: number };
  goal: { x: number; y: number };
  status: 'playing' | 'dead' | 'won';
  turn: number;
}
export type GridEvent =
  | { type: 'blocked' } | { type: 'launched'; distance: number }
  | { type: 'entered_swim' } | { type: 'died'; cause: string }
  | { type: 'goal_reached' } | { type: 'changed'; changes: Change[] };

export interface GridContext { registry: Registry; rules: InteractionRule[] }
export function createWorld(level: Level, reg: Registry): GridWorld;
export function move(world: GridWorld, dir: Dir, ctx: GridContext):
  { world: GridWorld; events: GridEvent[] };
export function undo(history: GridWorld[]): { world: GridWorld; history: GridWorld[] };
```

## Resolution pipeline (per turn)
1. Try to step one cell in `dir` (blocked if solid or out of bounds).
2. `enter(cell)`: hazard check, goal check, swim event. Called for every cell entered.
3. Slide loop: while on `slide` cell and next cell passable, step again and `enter`.
4. Launch: if on `launch` cell, move up to `power` cells north, `enter` each.
5. Conveyor chain (max 8).
6. Interaction `step`; collect changes.
7. If the actor now stands in a cell that became a hazard after step 6, emit `died`.

## Error Handling
Invalid moves never throw: they emit `blocked`. Invalid worlds (actor in solid) are rejected by `createWorld` with `SPAWN_IN_SOLID`.

## Testing Strategy
Hand-written scenario tests per effect (corridor with ice, spring under open space, fire at end of slide). PBT with generated grids. Cross-adapter agreement is tested in the conformance suite spec, not here.

## Correctness Properties
### Property 1: Purity and determinism
_For any_ world and direction, `move` called twice SHALL return deeply equal results and SHALL NOT mutate the input.
**Validates: Requirements 1.3, 6.1**

### Property 2: Actor stays legal
_For any_ world and move sequence, the actor SHALL always be inside bounds and never inside a solid block.
**Validates: Requirements 1.1, 1.2, 2.2, 3.2**

### Property 3: Bounded resolution
_For any_ world and direction, `move` SHALL terminate within a bounded number of iterations (slide ≤ W·H, conveyor ≤ 8).
**Validates: Requirements 2.3, 5.2**

### Property 4: Dead worlds are frozen
_For any_ world with `status: 'dead'` or `'won'`, `move` SHALL return an equal world.
**Validates: Requirements 4.2, 6.2**

### Property 5: Undo restores
_For any_ world and move, `undo` after `move` SHALL restore a world equal to the original.
**Validates: Requirement 6.3**

### Property 6: Hazards are never skipped
_For any_ path that passes through a hazard cell during slide or launch, the result SHALL contain `died` with that cell's block id.
**Validates: Requirement 4.1**
