# Design: Elemental Escape

See `docs/GAME_DESIGN.md` for vision, rules, campaign, art and audio. This file records app architecture and decisions.

## Architecture
```
apps/puzzle-game/src/
  main.tsx, App.tsx                React shell (screens: title, worlds, play, settings, ending)
  ui/                              Hud, Overlays, Menu, Settings, LevelSelect, TouchControls (no component ids)
  game/
    bridge.ts                      typed snapshot/event/command contracts (phaserkit/bridge)
    session.ts                     pure wrapper: GridScene + history + moves/par/sparks (no Phaser)
    EscapeScene.ts                 Phaser scene: render from skin, animate events, audio, publish snapshots
    presentation.ts                event -> tween/particle recipes (data table)
    config.ts
  audio/                           sfx recipes, music patterns, audioMap.ts
  levels/*.json + levels.ts        scene-format levels with metadata and solutions
  progress.ts                      localStorage progress (React side)
  skin.ts                          component id -> texture/frame/animation (only file with ids)
```
## Key decisions
- `phaserkit/grid` gains `GridScene`, `resolveTurn`, `createScene(level, registry)`; the legacy `move` adapter stays for conformance.
- Level format v2 (`version: 2`, `mode: 'grid'`): `tiles` (terrain rows), `objects` (rows or list `{c, x, y, props}`), `legend`, `meta` (purpose, objective, introduces, combines, difficulty, par, learns, optional), `solution`.
- Events from `resolveTurn` are ordered `GridEvent[]` (`moved`, `pushed`, `ignited`, `exploded`, `door_opened`, `teleported`, `collected`, `died`, `won` ...). The scene animates them sequentially with a short queue (≤ 400 ms per turn) and input is buffered one key.
- Audio: events → `AudioMap` → controller; presentation and audio both consume the same event list.
- Persistence: `progress.ts` stores `{[levelId]: {stars, bestMoves, sparks}}` and audio prefs; never in Phaser.
## Testing
solutions.test (replay + solver par), session.test (undo exactness, snapshot agreement), app.test (React flows), scene smoke test (real Phaser), audio mapping test, verify:reuse.
## Correctness properties
P1 determinism (same scene+dir ⇒ same result); P2 undo exactness; P3 every level solvable with minimal length = par; P4 no per-frame snapshots; P5 cleanup complete; P6 no component ids outside skin/levels.
