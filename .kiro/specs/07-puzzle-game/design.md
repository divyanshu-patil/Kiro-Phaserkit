# Design: Puzzle Game

## Overview
A Phaser 4 app with three scenes. Game state is the pure `GridWorld` from PhaserKit; scenes call `move`, then render `world` and play animations for `events`.

## Architecture
```
apps/puzzle-game/src/
  main.ts           Phaser config
  scenes/Boot.ts    load levels, build registry
  scenes/Menu.ts    level select
  scenes/Play.ts    render grid, input, HUD, undo/restart
  skin.ts           blockId → { color, glyph }   (the ONLY place block ids appear)
  levels/*.json     level files with `solution`
  test/solutions.test.ts   headless replay of every solution
```

## Components and Interfaces
- `Play` keeps `history: GridWorld[]`. On input: `const r = move(world, dir, ctx); history.push(world); world = r.world;` then `renderWorld(world)` and `handleEvents(r.events)`.
- `handleEvents` switches on **event types** (`died`, `goal_reached`, `changed`), never on block ids.
- Rendering draws a rectangle per cell using `skin[blockId]`.

## Level design notes
| # | idea | blocks |
|---|---|---|
| 1 | slide across a gap you cannot stop in | ice, wall |
| 2 | launch over a wall | spring |
| 3 | ride the conveyor into spikes, time the exit | spikes, conveyor-right/left |
| 4 | water blocks the route; fire guards the exit | fire, water |
| 5 | wait a turn: fire melts ice into water, water extinguishes the fire | ice, fire, water |

## Error Handling
Invalid level → error screen with `PhaserKitError` message and position. Missing skin entry → fallback grey tile plus console warning.

## Testing Strategy
- Headless solution replay test per level (no Phaser).
- `npm run verify:reuse` in CI and via hook.
- Manual playtest of all five levels before recording the demo.

## Correctness Properties
### Property 1: Shipped solutions work
_For any_ shipped level, replaying its `solution` from the initial world SHALL end with `status: 'won'`.
**Validates: Requirement 2.3**

### Property 2: Undo is exact
_For any_ sequence of moves followed by the same number of undos, the world SHALL equal the initial world.
**Validates: Requirement 1.4**

### Property 3: Apps stay logic-free
_For any_ file under `apps/puzzle-game/src` except `skin.ts`, the reuse script SHALL find no block-id literals.
**Validates: Requirements 3.1, 3.2**
