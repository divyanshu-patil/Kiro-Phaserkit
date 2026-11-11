# Requirements: Platformer Adapter

## Introduction
Interprets the same block effects for a continuous-physics platformer built on Phaser 4 Arcade Physics. The behavior is split into a pure resolver (`resolveEffect`, headless-testable) and thin Phaser glue that applies the result to the player body and builds tiles from a level.

## Requirements

### Requirement 1: Pure effect resolver
**User Story:** As a toolkit author, I want effect behavior in a pure function, so that I can test it without a browser or physics engine.

#### Acceptance Criteria
1. THE adapter SHALL expose `resolveEffect(effect, actor, ctx)` returning an `ActorDelta` with optional `vx`, `vy`, `dragX`, `gravityScale`, `accelX`, `kill`.
2. THE resolver SHALL be deterministic and free of Phaser imports.
3. THE Phaser glue SHALL apply only the delta returned by the resolver and SHALL contain no block-specific branching.

### Requirement 2: Surface effects
#### Acceptance Criteria
1. WHILE the actor stands on a block with `slide` THE adapter SHALL scale ground drag by `friction` so momentum decays slower than on a plain solid block.
2. WHEN the actor lands on a block with `launch` THE adapter SHALL set upward velocity proportional to `power`.
3. WHILE the actor stands on a block with `conveyor` THE adapter SHALL add horizontal velocity in the conveyor direction scaled by `speed`.

### Requirement 3: Zone effects
#### Acceptance Criteria
1. WHEN the player body overlaps a block with `hazard` THE adapter SHALL emit a `died` event with the cause block id and respawn the player at `spawn`.
2. WHILE the player overlaps a block with `swim` THE adapter SHALL reduce the gravity scale by `buoyancy` and increase drag by `drag`.
3. THE adapter SHALL treat blocks with `solid: false` as overlap zones and `solid: true` as static colliders.

### Requirement 4: Level loading
#### Acceptance Criteria
1. WHEN `buildLevel(scene, level, ctx)` is called THE glue SHALL create one static tile per non-empty cell at `tileSize` pixels (default 32) from the level's block ids.
2. THE glue SHALL place the player at `spawn` and a goal zone at `goal` and emit `level_complete` on overlap.
3. THE glue SHALL accept a skin object mapping block ids to textures or shapes (presentation only).

### Requirement 5: Timed interactions
#### Acceptance Criteria
1. WHEN `tickMs` (default 1000) elapses THE glue SHALL convert the tilemap to a `BlockGrid`, call the shared interaction `step`, and apply the returned `changes`.
2. WHEN `changes` is non-empty THE glue SHALL rebuild only the affected tiles and emit `tiles_changed`.

### Requirement 6: Headless simulation
#### Acceptance Criteria
1. THE `phaserkit/testing` entry SHALL provide `simulateKinematic(actor, block, inputs, steps)` that integrates `ActorDelta` values with explicit Euler steps (no Phaser).
2. THE conformance suite SHALL use `simulateKinematic` to derive the platformer behavior signature of any block.
