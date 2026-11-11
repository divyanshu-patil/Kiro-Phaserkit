# Requirements: Puzzle Game (Application 1)

## Introduction
"Crypt Slide" (working title): a small turn-based grid puzzle that proves the PhaserKit skeleton. Reach the exit using ice, springs, hazards, conveyors and elemental interactions. All behavior comes from PhaserKit; the app only renders and handles input.

## Requirements

### Requirement 1: Gameplay
**User Story:** As a player, I want to guide a ghost to the exit through tricky blocks, so that I enjoy clever short puzzles.

#### Acceptance Criteria
1. WHEN the player presses an arrow key or WASD THE game SHALL call `move` from `phaserkit/grid` and render the resulting world and events.
2. WHEN the world status becomes `dead` THE game SHALL show a death message naming the cause block and allow restart with `R`.
3. WHEN the status becomes `won` THE game SHALL show a completion screen with move count and a Next Level button.
4. WHEN the player presses `Z` THE game SHALL undo the last move using the grid adapter's history.
5. THE HUD SHALL show level name, move count, and the hint text when present.

### Requirement 2: Levels
#### Acceptance Criteria
1. THE game SHALL ship five levels as JSON files in the shared level format with `mode: 'grid'`.
2. THE levels SHALL introduce blocks progressively: 1 ice, 2 spring, 3 spikes and conveyor, 4 fire and water, 5 fire melting ice into water that extinguishes fire.
3. EACH level SHALL include a `solution` string and a Vitest test SHALL replay every solution headlessly and assert the goal is reached.
4. WHEN a level is loaded THE game SHALL validate it with `parseLevel` and show a clear error screen if invalid.

### Requirement 3: Reuse proof
#### Acceptance Criteria
1. THE app SHALL import only from `phaserkit` public entry points.
2. THE app source SHALL contain no block-specific logic, verified by `npm run verify:reuse`.
3. THE app SHALL map block ids to visuals only in `skin.ts` (colors/shapes/emoji), so a spooky skin can be swapped without touching game logic.

### Requirement 4: Feedback and polish
#### Acceptance Criteria
1. WHEN the interaction step returns `changes` THE game SHALL animate the affected tiles (for example a short flash or particle).
2. THE game SHALL use procedural shapes or CC0 assets and credit them in the README.
3. THE game SHALL work with keyboard and with on-screen buttons on mobile.

### Requirement 5: Cross-game reuse demonstration
**User Story:** As a developer evaluating PhaserKit, I want to see blocks from the shared catalogue used in a different genre, so that I can verify the toolkit is reusable rather than tailored to this puzzle game.

#### Acceptance Criteria
1. THE game SHALL use the same registered block definitions as `apps/platformer`; it SHALL NOT maintain a puzzle-specific copy of block definitions or effects.
2. THE shipped levels SHALL visibly demonstrate at least four shared block types that are also used by the platformer (ice, spring, fire, water, spikes, or conveyors).
3. THE README or demo guide SHALL identify the corresponding platformer example for each demonstrated shared block and explain that the grid adapter interprets its effect in turn-based grid movement.
4. THE game SHALL remain independently playable with its own puzzle levels, controls, undo, and win/death flow; it SHALL NOT be a mode embedded in the platformer app.

### Requirement 6: Delivery
#### Acceptance Criteria
1. THE game SHALL build to static files with `vite build` and be hosted at a public URL.
