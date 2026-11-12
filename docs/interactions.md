# Interaction rules

PhaserKit's interaction engine applies deterministic, grid-wide block
transformations based on neighbouring block ids. It is pure TypeScript and is
shared by both adapters: Elemental Escape runs it once per turn, and Graveyard Dash
runs it on a wall-clock tick.

Interaction rules are **not** component effects. Sliding, launching, hazards,
swimming and conveyors are block effects interpreted by the adapters. Rules only
describe discrete cell transformations such as "water extinguishes fire".

## Rule shape

```ts
interface InteractionRule {
  id: string;                 // unique; used for deterministic conflict priority
  trigger: string;            // registered block id that must be adjacent
  target: string;             // registered block id of the cell being changed
  neighborhood: 'adjacent4';  // v1 supports orthogonal neighbours only
  result: string;             // registered block id written to the target cell
}
```

The v1 catalogue contains exactly two built-in rules, available as
`builtinRules`:

| Rule id | Trigger | Target | Result |
|---|---|---|---|
| `water-extinguishes-fire` | `water` | `fire` | `empty` |
| `fire-melts-ice` | `fire` | `ice` | `water` |

## Define, validate, execute, settle

```ts
import {
  createRegistry,
  builtinRules,
  validateRules,
  step,
  settle,
} from 'phaserkit';

const registry = createRegistry();

// Validate once at integration time. Throws PhaserKitError with a stable code
// for unknown blocks, duplicate ids, invalid neighborhoods, no-op rules or cycles.
validateRules(builtinRules, registry);

const grid: string[][] = [['fire', 'ice', 'water']];

// One simultaneous step. Triggers are read from the input snapshot, so the
// water created in this step cannot extinguish the fire until the next step.
const first = step(grid, builtinRules);
// first.grid    -> [['fire', 'water', 'water']]
// first.changes -> [{ x: 1, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' }]

const second = step(first.grid, builtinRules);
// second.grid    -> [['empty', 'water', 'water']]
// second.changes -> [{ x: 0, y: 0, from: 'fire', to: 'empty', ruleId: 'water-extinguishes-fire' }]

// Repeat until stable (or until the safety bound is reached).
const result = settle(grid, builtinRules);
// result.grid    -> [['empty', 'water', 'water']]
// result.steps   -> 3 (two changes plus the no-change step that proves the fixpoint)
// result.settled -> true
```

`settle(grid, rules, maxSteps?)` defaults to 64 steps. Reaching the limit while
changes are still occurring returns `settled: false`; the limit is a safety
bound, not a guarantee that every arbitrary rule set converges.

### Determinism rules

- All triggers are read from the **input snapshot** and every replacement is
  written to a copy, so a step is simultaneous.
- If several rules match one cell, the rule with the lexicographically lowest
  `id` wins, regardless of the order of the supplied array.
- Neighbours never wrap at grid edges, and diagonals do not count.
- Inputs are never mutated; output grids preserve dimensions and row order.
- `maxSteps: 0` returns an input-equivalent copy with `steps: 0` and
  `settled: false`.

## Adapter integration

### Grid adapter (Elemental Escape)

```ts
import { createRegistry, builtinRules } from 'phaserkit';
import { createGridContext, createWorld, move } from 'phaserkit/grid';

const registry = createRegistry();
const context = createGridContext(registry, builtinRules); // validates once
const world = createWorld(level, registry);                // resolves the legend

const turn = move(world, 'R', context);
// turn.events may contain { type: 'changed', changes } from the interaction step.
```

`move` resolves input movement, slide, launch, conveyor, one interaction `step`,
and a post-step hazard check, in that order. A blocked input still consumes the
turn, resolves surface effects the actor is already standing on, and ticks the
engine, which is how a player waits for a transformation.

Grid passability is an adapter interpretation of shared block data: a solid
block is impassable unless it carries a surface effect (`slide`, `launch`, or
`conveyor`). That is what lets the actor stand on ice, springs, and conveyors
in the turn-based game while the platformer still treats them as colliders.

### Platformer adapter (Graveyard Dash)

```ts
import { createRegistry, builtinRules } from 'phaserkit';
import { createInteractionTicker } from 'phaserkit/platformer';

const ticker = createInteractionTicker(builtinRules, createRegistry());

// On each interaction interval (default 1000 ms), pass the tilemap as block ids:
const { grid, changes } = ticker.tick(blockGrid);
```

The Phaser glue owns the timer and rebuilds only the tiles named in `changes`.
It does not reimplement rule matching; both adapters call the same `step`
function. Conformance (spec 05) compares their behaviour signatures.

## Deferred interactions

The current rule model performs exactly one independent single-cell
transformation per matching cell. The following ideas need a richer result or
event model and are **not** part of v1. They must not be added implicitly:

| Candidate | Why the current model is insufficient |
|---|---|
| Electricity conducting through water | Requires propagation across multiple cells and per-cell state, not one `target -> result` write. |
| Switches activated by triggers | Needs persistent on/off state and multi-output results. |
| Explosives ignited by fire | Needs chain propagation, timing and area effects. |
| Freezing / alternate melting rules | Needs an explicitly specified material cycle policy; a reverse rule could form a cycle with `fire-melts-ice`. |
| Timed or multi-stage transformations | Needs scheduled events and a result that can carry more than one change. |

Extending this list requires a deliberate design change to the interaction
result/event contract, plus new block definitions. It is not a matter of adding
another built-in rule.
