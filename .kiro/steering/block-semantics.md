---
inclusion: fileMatch
fileMatchPattern: ["packages/phaserkit/src/blocks/**/*.ts", "packages/phaserkit/src/effects/**/*.ts", "packages/phaserkit/src/interactions/**/*.ts"]
---
# Block semantics (source of truth)

A block is **data**: `{ id, tags, solid, element?, effects[], adapterOverrides? }`. Behavior exists only in the adapters that interpret effects. Never put behavior in a block file.

React components, hooks, HUDs and overlays are a presentation and control layer. They may send commands and display snapshots, but they never inspect block ids to decide behavior and never hold authoritative world state. Visual mapping stays in the app's `skin.ts`; gameplay semantics stay in the adapters.

`solid` describes the block as a physical surface: the platformer builds a static collider, and the grid treats it as impassable. The grid exception is deliberate: a solid block carrying a surface effect (`slide`, `launch`, or `conveyor`) is enterable so the actor can stand on it and the effect can resolve. Without that interpretation ice, springs, and conveyors would be unusable in the turn-based game. This is one definition interpreted by two adapters, not duplicated block data.

## Effect vocabulary v1
| kind | params | grid meaning | platformer meaning |
|---|---|---|---|
| `slide` | `friction` 0..1 (0 = frictionless) | actor keeps moving in the same direction while standing on it | ground drag scaled by friction, momentum carries |
| `launch` | `power` 1..8, `direction` `'up'` | actor is displaced up to `power` cells north, stopping before solids | upward velocity impulse proportional to `power` |
| `hazard` | none (always lethal in v1) | entering the cell kills the actor | overlapping kills the actor, respawn at spawn |
| `swim` | `drag` 0..1, `buoyancy` 0..1 | passable, emits `entered_swim` | reduced gravity and extra drag while overlapping |
| `conveyor` | `direction` `'left'`/`'right'`, `speed` 1..4 | pushes actor one cell per turn | adds horizontal velocity while standing on it |

## Built-in blocks
| id | char | solid | element | effects |
|---|---|---|---|---|
| empty | `.` | no | none | none |
| wall | `#` | yes | none | none |
| ice | `I` | yes | ice | slide {friction 0.05} |
| spring | `S` | yes | none | launch {power 4, up} |
| fire | `F` | no | fire | hazard |
| water | `W` | no | water | swim {drag 0.4, buoyancy 0.6} |
| spikes | `^` | no | none | hazard |
| conveyor-right | `>` | yes | none | conveyor {right, 2} |
| conveyor-left | `<` | yes | none | conveyor {left, 2} |

## Interaction rules (4-neighborhood, simultaneous update)
V1 includes exactly these two built-in transformations:
- `water-extinguishes-fire`: a `fire` cell adjacent to `water` becomes `empty`.
- `fire-melts-ice`: an `ice` cell adjacent to `fire` becomes `water`.

Do not confuse interaction rules with component effects. `slide`, `launch`, `hazard`, `swim`, and `conveyor` are interpreted by the adapters and are not interaction rules.

Future candidates such as electricity conducting through water, switches being activated, or explosives igniting are deferred. They require new block definitions and, in some cases, a richer event/propagation result than the current single-cell transformation schema. They are not part of v1 and must not be added implicitly.

## Invariants
- Every adapter must implement every effect kind, or the block must declare `adapterOverrides` with a written `reason`.
- Rule transformations must be acyclic (checked at registration across every target-to-result edge, including multiple rules with the same target).
- Same input must always give the same output (determinism).
