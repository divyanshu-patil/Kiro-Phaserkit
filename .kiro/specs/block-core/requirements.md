# Requirements: Block Core

## Introduction
The reusable foundation of PhaserKit: a validated data model for blocks and levels, an effect vocabulary, and a registry. Everything else (adapters, games, MCP server) builds on this. Core code is pure TypeScript with no Phaser dependency.

## Requirements

### Requirement 1: Block definition schema
**User Story:** As a game developer, I want blocks described as validated data, so that behavior is declared instead of coded.

#### Acceptance Criteria
1. WHEN a block definition is registered THE registry SHALL validate it against the BlockDef schema (id matching `^[a-z][a-z0-9-]*$`, `tags`, `solid`, optional `element`, `effects`, optional `adapterOverrides`).
2. IF a definition contains an effect kind outside the vocabulary THEN THE registry SHALL reject it with error code `UNKNOWN_EFFECT`.
3. IF an effect parameter is outside its allowed range THEN THE registry SHALL reject it with error code `INVALID_EFFECT_PARAM` and name the parameter.
4. IF a block id is already registered THEN THE registry SHALL reject it with `DUPLICATE_BLOCK` unless `overwrite: true` is passed.
5. IF `adapterOverrides` is present without a non-empty `reason` THEN THE registry SHALL reject it with `OVERRIDE_WITHOUT_REASON`.

### Requirement 2: Effect vocabulary v1
**User Story:** As a toolkit author, I want a small closed set of effect kinds, so that both adapters can implement every block consistently.

#### Acceptance Criteria
1. THE core SHALL define exactly these effect kinds: `slide`, `launch`, `hazard`, `swim`, `conveyor`.
2. THE core SHALL validate parameters: `slide.friction` 0..1; `launch.power` integer 1..8 and `direction` `'up'`; `swim.drag` 0..1 and `buoyancy` 0..1; `conveyor.direction` `'left'|'right'` and `speed` integer 1..4; `hazard` has no parameters.
3. THE core SHALL expose the vocabulary as data so the MCP server and playground can list it.

### Requirement 3: Built-in blocks
**User Story:** As a game developer, I want premade blocks, so that I do not code common surfaces and hazards.

#### Acceptance Criteria
1. WHEN `createRegistry()` is called THE core SHALL return a registry containing `empty`, `wall`, `ice`, `spring`, `fire`, `water`, `spikes`, `conveyor-right` and `conveyor-left` as defined in the block-semantics steering file.
2. THE built-in blocks SHALL be defined as data files in `src/blocks/`, one file per block.
3. WHERE `createRegistry({ builtins: false })` is used THE core SHALL return an empty registry.

### Requirement 4: Level format
**User Story:** As a level designer or agent, I want one JSON level format for both games, so that the same data works in either mode.

#### Acceptance Criteria
1. THE core SHALL define the level format `{ version: 1, name, mode: 'grid'|'platformer', tiles: string[], legend?, spawn: {x,y}, goal: {x,y}, hint?, solution? }`.
2. WHEN `parseLevel(json, registry)` is called THE core SHALL verify all rows have equal length, spawn and goal are inside bounds and not inside solid blocks, and every tile char resolves to a registered block.
3. IF a tile char cannot be resolved THEN THE parser SHALL return error `UNKNOWN_TILE` including the row and column.
4. THE default legend SHALL map characters to the built-in blocks, and a level's `legend` SHALL override or extend it.
5. WHEN `serializeLevel(level)` is called THE core SHALL produce JSON that parses back to an equal level.

### Requirement 5: Public API and leanness
**User Story:** As a judge or developer, I want a small, readable core, so that the skeleton is easy to understand and reuse.

#### Acceptance Criteria
1. THE core SHALL export a single public entry (`phaserkit`) with: `createRegistry`, `parseLevel`, `serializeLevel`, `effectVocabulary`, `PhaserKitError` and their types.
2. THE modules in `core/`, `effects/` and `interactions/` SHALL NOT import `phaser`.
3. THE non-test lines in `core/`, `effects/` and `interactions/` SHALL total at most 800, verified by `npm run loc`.
4. THE registry SHALL be immutable after `freeze()` is called.
