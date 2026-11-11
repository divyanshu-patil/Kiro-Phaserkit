# Design: Platformer Game

## Overview
A Phaser 4 app. A single `Play` scene calls `buildLevel` and handles input and UI only. Everything about what blocks do is inside PhaserKit's platformer adapter.

## Architecture
```
apps/platformer/src/
  main.ts            Phaser config (Arcade Physics)
  scenes/Boot.ts     registry, rules, level loading
  scenes/Play.ts     buildLevel, input → player body, camera, HUD, death/goal events
  skin.ts            blockId → texture/shape (only place block ids appear)
  levels/*.json      shared level format, mode: 'platformer'
```

## Components and Interfaces
- `Play.create`: `const handle = buildLevel(this, level, registry, rules, { skin, tickMs: 1000 })`.
- Input sets `player.setVelocityX(±RUN_SPEED)` and jump velocity on Space when grounded (the adapter modifies drag and gravity through deltas).
- Listen to `handle.events`: `died`, `level_complete`, `tiles_changed`.

## Level design notes
| # | idea | blocks |
|---|---|---|
| 1 | tutorial: run, jump, spikes | wall, spikes |
| 2 | ice runway plus a gap; spring to reach a ledge | ice, spring |
| 3 | water section with buoyant jump; conveyor treadmill | water, conveyor-left/right |
| 4 | fire blocks an ice bridge; wait for it to melt into water, then swim through | fire, ice, water (timed interaction) |

## Cross-game reuse proof
This app is the second, separately playable application built on the same PhaserKit catalogue as Crypt Slide. Use the same block IDs and definitions, but let the platformer adapter interpret their effects through continuous physics. The platformer must not duplicate or hardcode the block behavior in its scenes.

| Shared block | Graveyard Dash (platformer interpretation) | Crypt Slide (grid interpretation) |
|---|---|---|
| ice | reduced friction / momentum on a surface | momentum across grid cells |
| spring | physical launch impulse | discrete launch movement |
| spikes / fire | collision hazard/death | turn-based hazard/death |
| water | buoyant swimming | grid movement / swim effect |
| conveyor | continuous surface drift | forced grid displacement |

The table is a demonstration guide, not permission to add block-specific branches to either app. Actual behavior must be supplied by the relevant PhaserKit adapter.

## Error Handling
Invalid level → error overlay. Missing skin entry → fallback tile plus warning. If `buildLevel` throws `ADAPTER_MISSING_EFFECT`, show the effect kind.

## Testing Strategy
- Manual checklist from the platformer adapter spec before recording the demo.
- `parseLevel` smoke test for all four level files in Vitest.
- `npm run verify:reuse`.

## Correctness Properties
### Property 1: Levels are valid
_For any_ shipped platformer level file, `parseLevel` SHALL succeed with the built-in registry.
**Validates: Requirements 3.1, 3.4**

### Property 2: Apps stay logic-free
_For any_ file under `apps/platformer/src` except `skin.ts`, the reuse script SHALL find no block-id literals.
**Validates: Requirements 2.1, 4.1**

### Property 3: Same data, both modes
_For any_ shipped level of either game, loading it with the other adapter SHALL produce a valid world (it may be unwinnable but never invalid).
**Validates: Requirements 3.1, 4.1**
