# Requirements: Elemental Escape (Application 1, `apps/puzzle-game`)

## Introduction
Elemental Escape replaces the earlier "Crypt Slide" prototype. It is a turn-based grid puzzle adventure, a **React web application** embedding a PhaserKit-powered Phaser game. React owns the shell (title, level select, HUD, overlays, settings); Phaser owns the world, rendering, animation and audio playback; the pure grid engine in `phaserkit/grid` owns turn resolution. All component behavior comes from the shared PhaserKit component catalog. Full design: `docs/GAME_DESIGN.md` (sections 2, 3, 9–12).

Reused from the prototype: React shell structure, bridge pattern, `PhaserGame` integration, session/history idea, test harness. Replaced: block-only world, five-level set, primitive rendering.

## Requirements

### Requirement 1: Core gameplay
**User Story:** As a player, I want to manipulate elements and objects in a room and see the chain reaction, so that puzzles feel clever and fair.
#### Acceptance Criteria
1. WHEN the player presses an arrow key, WASD or an on-screen D-pad THE game SHALL resolve exactly one deterministic turn through `resolveTurn` (`phaserkit/grid`) and animate its events in order.
2. THE turn SHALL support pushing crates and barrels, sliding on ice, conveyors, springs, magnets, portals, pressure plates/doors, fire spread, water, freezing, explosions, lasers and mirrors, as defined in GAME_DESIGN §3.3.
3. Undo (`Z`) SHALL restore the previous scene exactly (unlimited), restart (`R`) SHALL reset the level; neither requires confirmation.
4. WHEN the player enters a lethal cell or blast THE game SHALL show a failure state naming the cause, allow undo or restart, and play a failure effect.
5. WHEN the player reaches the exit THE game SHALL show a victory sequence with moves, par, Sparks collected and star rating, and persist progress.
6. Optional objectives: 3 collectible Sparks per level and a par move count.
7. THE Phaser scene SHALL own the authoritative scene state and history; React SHALL receive snapshots at turn/status/level boundaries only.

### Requirement 2: Campaign
1. THE game SHALL ship 16 curated levels in 4 worlds (Cinder Cellar, Frost Vault, Powder Foundry, Arc Sanctum) per GAME_DESIGN §3.4.
2. EVERY level SHALL declare `purpose`, `objective`, `introduces`, `combines`, `difficulty`, `par`, `learns`, an intended `solution`, and optional bonus.
3. A Vitest test SHALL replay every `solution` headlessly and assert it wins; a solver test SHALL assert the minimal solution length equals `par`.
4. Mechanics SHALL be introduced progressively: each world's first levels isolate a mechanic before combining.
5. Levels SHALL be validated before mount; an invalid level SHALL show a React error screen.
6. Completing level 16 SHALL show an ending screen; level unlocking is sequential with world-select.

### Requirement 3: Presentation
1. Title screen, level select (worlds, stars, locks), HUD (level, moves/par, sparks, undo/restart/pause), pause, settings, victory, failure, ending, smooth fade/iris transitions.
2. Visuals SHALL use the existing Tiny Dungeon sheet (hero, walls, floors, doors, crates, barrel, chests, potions) plus generated element art (fire, water, ice, portal, laser, mirror, plate, crystal, spark) that match its style. Primitive shapes MAY be used only for debug overlays.
3. Hero and environment animations per GAME_DESIGN §11; every important action produces a visible response (flash, particles, tween, camera shake as appropriate).
4. Distinct looks per component state (door open/closed, plate pressed, fire/ice/water, powered, charged).
5. Layout SHALL be responsive (desktop, mobile < 768 px with touch D-pad).

### Requirement 4: Audio
1. THE game SHALL provide SFX for: move, push, slide, ignite, water, freeze, ice break, explosion, plate, door, portal, collect, puzzle complete, victory, failure/reset, UI hover/click.
2. THE game SHALL play per-world music loops and a menu track; music/SFX volumes and mute SHALL persist and be editable in Settings and Pause.
3. Sounds SHALL be triggered only through the shared `AudioMap` event mapping (GAME_DESIGN §9); component code never plays audio directly. Anti-spam cooldowns apply.
4. Scene shutdown SHALL dispose audio nodes/timers.

### Requirement 5: Reuse proof
1. THE app SHALL import only public entries (`phaserkit`, `phaserkit/grid`, `phaserkit/bridge`, `phaserkit/audio`, `@phaserkit/react`).
2. THE app SHALL contain no component-specific gameplay logic (`verify:reuse`); component ids appear only in level data and `skin.ts`.
3. THE game SHALL use the same shared component definitions as Graveyard Dash and SHALL use the custom Charged Crystal registered through the public plugin API.
4. React SHALL NOT own gameplay state or branch on component ids.

### Requirement 6: Lifecycle
1. Strict Mode double mount, unmount-during-boot and remount SHALL leave no game, canvas, listener, timer, observer or audio node behind.
2. A real Phaser smoke test SHALL mount the scene, receive a snapshot, send commands, unmount and assert cleanup.
3. A React error boundary SHALL handle boot/level failures.
