# Requirements: Grid Adapter

## Introduction
A pure, turn-based interpreter of block effects for grid puzzle games. No Phaser dependency: it takes a world and a move and returns a new world plus events. The puzzle game renders the result.

## Requirements

### Requirement 1: Basic movement
**User Story:** As a puzzle developer, I want predictable grid movement, so that levels are easy to reason about.

#### Acceptance Criteria
1. WHEN `move(world, dir)` is called with `U|D|L|R` THE adapter SHALL move the actor one cell in that direction.
2. IF the target cell is out of bounds or contains a solid block THEN THE adapter SHALL leave the actor in place and emit `blocked`.
3. THE adapter SHALL NOT mutate the input world.

### Requirement 2: Slide
#### Acceptance Criteria
1. WHILE the actor stands on a cell with a `slide` effect and the next cell in the same direction is passable THE adapter SHALL keep moving the actor in that direction.
2. THE adapter SHALL stop sliding when the next cell is blocked or the actor is no longer on a sliding cell.
3. THE adapter SHALL bound sliding by `width * height` iterations to prevent infinite loops.

### Requirement 3: Launch
#### Acceptance Criteria
1. WHEN the actor ends a step on a cell with a `launch` effect THE adapter SHALL displace the actor up to `power` cells toward `y - 1`.
2. THE adapter SHALL stop the launch before a solid block or the grid edge and emit `launched` with the distance travelled.

### Requirement 4: Hazards
#### Acceptance Criteria
1. WHEN the actor enters a cell with a `hazard` effect, including during slide, launch, or conveyor movement, THE adapter SHALL emit `died` with the cause block id and mark the world `status: 'dead'`.
2. WHILE the world status is `dead` THE adapter SHALL ignore further moves.

### Requirement 5: Swim and conveyors
#### Acceptance Criteria
1. WHEN the actor enters a cell with a `swim` effect THE adapter SHALL allow the move and emit `entered_swim`.
2. WHEN a move resolves with the actor on a `conveyor` cell THE adapter SHALL push the actor one cell in the conveyor direction, repeating while the actor stays on conveyors, with a chain limit of 8.

### Requirement 6: Turn order, goal and undo
#### Acceptance Criteria
1. THE adapter SHALL resolve each turn in this order: input movement, slide, launch, conveyor, interaction `step`, goal and death check.
2. WHEN the actor reaches the goal cell at any point during resolution THE adapter SHALL stop further movement, emit `goal_reached` and set `status: 'won'`.
3. THE adapter SHALL provide `undo(history)` that restores the previous world exactly.
4. WHEN the interaction step changes cells THE adapter SHALL include the `Change[]` in the turn result.
