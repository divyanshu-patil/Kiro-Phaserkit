# Design: Graveyard Dash

See `docs/GAME_DESIGN.md` for vision, physics numbers, campaign, art and audio.

## Architecture
```
apps/platformer/src/
  main.tsx, App.tsx, ui/ (Menu, LevelSelect, Hud, Overlays, Settings, TouchControls)
  game/
    bridge.ts           snapshot/events/commands
    DashScene.ts        Phaser scene: build level, player controller, enemies, camera, parallax, audio, snapshots
    physics.ts          PHYSICS constants + pure movement helpers (testable)
    player.ts           controller state machine (idle/run/jump/fall/hit/dead), coyote/buffer
    enemies/            bat.ts, skeleton.ts, ghost.ts, gravedigger.ts (data-driven AI tables)
    presentation.ts     particle/camera/anim recipes
  audio/                sfx recipes, music patterns, audioMap.ts
  levels/*.json + levels.ts   level v2 (tiles + objects + checkpoints + enemies + meta)
  skin.ts               component id -> texture/frame/animation (only file with ids)
```
## Decisions
- `phaserkit/platformer` gains `createPlatformerRuntime(scene, registry)`: instantiates objects from `ComponentDef` via registered `PlatformerBehavior`s (create/update/onOverlap/onCollide/onEvent/destroy) and exposes an event emitter used for audio and presentation.
- Player and enemies are app code (game-specific); components (crate, barrel, spring, ...) are shared.
- Fixed timestep 60 Hz Arcade; physics parameters live only in `PHYSICS`.
- Levels use `tiles` (terrain) + `objects` (component instances with `props`) + `enemies` + `checkpoints` + `meta`.
## Testing
physics.test (pure helpers, jump apex/reach), kinematic reachability over all levels, enemy AI table tests, platformer behavior unit tests (pure resolve parts), audio map test, app.test, real Phaser smoke test, Playwright scripted completion.
## Properties
P1 levels valid; P2 apps logic-free; P3 no per-frame React updates; P4 same component definition resolves in both adapters; P5 cleanup complete; P6 every required jump is reachable.
