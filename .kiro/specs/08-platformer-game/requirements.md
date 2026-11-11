# Requirements: Graveyard Dash (Application 2, `apps/platformer`)

## Introduction
Graveyard Dash is a real-time physics platformer: a **React web application** embedding Phaser (Arcade physics). It must feel fundamentally different from Elemental Escape: continuous movement, momentum, timing and combat. Shared components come from the PhaserKit catalog and are interpreted by the platformer adapter. Full design: `docs/GAME_DESIGN.md` (sections 2, 4, 9–12). The earlier prototype (4 tile levels, tinted rectangles) is a starting point only.

## Requirements

### Requirement 1: Movement and physics
1. Player SHALL run, jump (variable height), air-control, with coyote time and jump buffering, using the single `PHYSICS` config (GAME_DESIGN §4.1); keyboard (arrows/WASD + Space/Z) and touch.
2. Physics SHALL be consistent: fixed-step Arcade, capped fall speed, no tunnelling at max velocity, stable stacking of crates.
3. Moving platforms, springs, conveyors, ice, water (swim), pressure plates, doors, portals, magnets, explosive barrels and crates SHALL behave through shared component behaviors.
4. Explosions SHALL apply radial impulse to bodies, damage enemies and the player, and destroy cracked walls.

### Requirement 2: Combat, enemies, hazards
1. Enemies: Bat, Skeleton, Ghost (distinct AI per GAME_DESIGN §4.2), animated states idle/move/telegraph/hit/defeat; stomp and explosion defeat rules.
2. Player has 3 hearts; damage gives knockback and 900 ms i-frames; spikes/fire/out-of-bounds cost a heart and respawn at the last checkpoint.
3. Enemy attacks SHALL be telegraphed ≥ 350 ms; no unavoidable damage.
4. Boss level (Gravedigger) with 3 damage phases, barrels and a Charged Crystal arena.

### Requirement 3: Campaign
1. 8 levels in 4 worlds + boss per GAME_DESIGN §4.3; tutorial first screen teaches controls.
2. Each level: 1–3 checkpoints, 3 Souls, par time, goal gate, designed teaching beat, metadata (`purpose`, `introduces`, `combines`, `difficulty`).
3. Levels are authored as tile+object layers (not random placements) and validated before mount.
4. A kinematic reachability test SHALL verify every required jump/gap is achievable with PHYSICS; scripted input replays SHALL complete each level in the browser test.
5. Progress, souls and best time persist (React/localStorage).

### Requirement 4: Presentation
1. Title, level select, HUD (hearts, souls, time, level), pause, settings, death/respawn presentation, victory and transition screens.
2. Art from existing Kenney sheets (terrain, characters, dungeon enemies/props) with night tint, parallax layers, generated element/prop art for missing pieces; no primitive rectangles in final presentation.
3. Particles and effects: dust, landing squash, jump puff, explosions, fire embers, water splash, collect sparkle, checkpoint glow, impact flashes, camera shake and lantern light.
4. Animation states for player (idle, run, jump, fall, hit, duck, climb) and enemies; environmental animations (torch, water, checkpoint, souls).

### Requirement 5: Audio
1. SFX for: step, jump, land, damage, enemy move/attack/defeat, collision, crate move, spring, explosion, hazard, pickup, checkpoint, death/respawn, level complete, UI.
2. Music: menu, per-world gameplay loops, boss track, with crossfade; persisted music/SFX volume and mute.
3. All triggers via the shared `AudioMap`; anti-spam cooldowns; dispose on shutdown.
4. Reuse existing `new-platformer-sfx_*.ogg` where suitable, original procedural recipes otherwise; document in `docs/ASSETS.md`.

### Requirement 6: Reuse proof and lifecycle
1. Only public entries; no component-id logic in app code (`verify:reuse`); component ids only in level data and `skin.ts`.
2. Uses ≥ 8 shared components including the custom Charged Crystal registered via the public plugin API.
3. React receives snapshots at boundaries only (checkpoint, damage, collect, integer-second timer, level change); keyboard stays in Phaser.
4. Strict Mode/unmount/remount cleanup (listeners, timers, audio, canvas); real Phaser smoke test.
