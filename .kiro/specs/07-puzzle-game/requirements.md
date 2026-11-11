# Requirements: Puzzle Game (Application 1)

## Introduction
"Crypt Slide" is a turn-based grid puzzle **React web application** that embeds a PhaserKit-powered Phaser game instance. React owns the application shell, menus, level selection, HUD and overlays. Phaser owns the grid world, its rendering and turn resolution. Game state is the pure `GridWorld`; the Phaser scene applies `move`/undo and publishes meaningful snapshots to React through a typed bridge. All block behavior comes from PhaserKit; neither layer implements block-specific behavior.

## Requirements

### Requirement 1: Gameplay
**User Story:** As a player, I want to guide a ghost to the exit through tricky blocks, so that I enjoy clever short puzzles.

#### Acceptance Criteria
1. WHEN the player presses an arrow key, WASD, or an on-screen direction button THE React UI SHALL send a typed move command through the game bridge; the Phaser scene SHALL call `move` from `phaserkit/grid`, render the resulting world, and publish the resulting snapshot and events.
2. WHEN the world status becomes `dead` THE React UI SHALL show a death overlay naming the cause block, and pressing `R` or the overlay button SHALL send a restart command that resets the scene and history.
3. WHEN the world status becomes `won` THE React UI SHALL show a completion overlay with the move count and a Next Level button; the button SHALL send a command that loads the next level.
4. WHEN the player presses `Z` or the on-screen undo button THE React UI SHALL send an undo command; the scene SHALL restore the previous world using the grid adapter's history.
5. THE React HUD SHALL show the level name, move count, and hint text when present.
6. THE Phaser scene SHALL own the authoritative `GridWorld`, undo history and current level index. React SHALL NOT hold, mutate or mirror the authoritative world and SHALL NOT subscribe to per-frame updates.
7. THE React application SHALL mount the game through `<PhaserGame>` from `@phaserkit/react`, and unmounting the application or navigating away SHALL destroy the Phaser game instance.

### Requirement 2: Levels
#### Acceptance Criteria
1. THE game SHALL ship five levels as JSON files in the shared level format with `mode: 'grid'`.
2. THE levels SHALL introduce blocks progressively: 1 ice, 2 spring, 3 spikes and conveyor, 4 fire and water, 5 fire melting ice into water that extinguishes fire.
3. EACH level SHALL include a `solution` string and a Vitest test SHALL replay every solution headlessly and assert the goal is reached.
4. WHEN levels are loaded THE React app SHALL validate them with `parseLevel` before mounting the game and SHALL show a clear React error screen if any level is invalid.
5. WHEN a level is selected THE React UI SHALL send a load-level command; the Phaser scene SHALL create a fresh world from the validated level and publish an initial snapshot.

### Requirement 3: Reuse proof
#### Acceptance Criteria
1. THE app SHALL import only from public entry points: `phaserkit`, `phaserkit/grid`, `phaserkit/bridge`, and `@phaserkit/react`.
2. THE app source, including `.tsx` files, SHALL contain no block-specific logic, verified by `npm run verify:reuse`.
3. THE app SHALL map block ids to visuals only in `skin.ts` (colors/shapes/emoji), so a spooky skin can be swapped without touching game logic.
4. React components, hooks, overlays and HUD code SHALL NOT branch on block ids; they display snapshots and send commands.
5. THE game SHALL use the same registered PhaserKit block definitions as `apps/platformer`; it SHALL NOT maintain a puzzle-specific copy of block definitions or effects.

### Requirement 4: Feedback and polish
#### Acceptance Criteria
1. WHEN the interaction step returns `changes` THE Phaser scene SHALL animate the affected tiles (for example a short flash or particle) and publish a meaningful status event; React may show a brief non-block-specific notice.
2. THE game SHALL use procedural shapes or CC0 assets and credit them in the README.
3. THE game SHALL work with keyboard and with React-rendered on-screen buttons on mobile.
4. React overlays and buttons SHALL be keyboard focusable and usable without requiring the canvas to capture focus.

### Requirement 5: Cross-game reuse demonstration
**User Story:** As a developer evaluating PhaserKit, I want to see blocks from the shared catalogue used in a different genre, so that I can verify the toolkit is reusable rather than tailored to this puzzle game.

#### Acceptance Criteria
1. THE game SHALL use the same registered block definitions as `apps/platformer`; it SHALL NOT maintain a puzzle-specific copy of block definitions or effects.
2. THE shipped levels SHALL visibly demonstrate at least four shared block types that are also used by the platformer (ice, spring, fire, water, spikes, or conveyors).
3. THE README or demo guide SHALL identify the corresponding platformer example for each demonstrated shared block and explain that the grid adapter interprets its effect in turn-based grid movement.
4. THE game SHALL remain independently playable with its own puzzle levels, React UI, controls, undo, and win/death flow; it SHALL NOT be a mode embedded in the platformer app.

### Requirement 6: React integration and lifecycle
**User Story:** As a React developer, I want the puzzle game's UI to be ordinary React while the game stays in Phaser, so that I can reuse the integration pattern.

#### Acceptance Criteria
1. THE app SHALL be a React 19 web application built with Vite and `@vitejs/plugin-react`.
2. THE React root SHALL render the application shell and embed the game through `<PhaserGame>` with a scene class, game configuration and a typed bridge.
3. THE integration SHALL survive React Strict Mode double mounting and SHALL destroy the previous game, listeners, canvas and observers on cleanup.
4. THE app SHALL define a typed bridge with a low-frequency snapshot, meaningful events and commands; the scene SHALL publish snapshots only on turn/status/level changes.
5. THE app SHALL show a React error boundary or fallback if the Phaser game fails to boot or a level fails to load.
6. THE React application SHALL NOT run the game loop, update the world per frame, or recreate the Phaser game on ordinary state changes.
7. THE game container SHALL be responsive and SHALL resize with its React layout.

### Requirement 7: Delivery
#### Acceptance Criteria
1. THE game SHALL build to static files with `vite build` and be hosted at a public URL.
2. THE built app SHALL run without a backend.
3. THE app SHALL depend on the workspace `phaserkit` package and the optional `@phaserkit/react` package, both through public entry points.
