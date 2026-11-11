# Requirements: Component Composition and Customization

## Introduction

PhaserKit is a reusable gameplay-component toolkit for Phaser 4, not a complete game engine. A component combines independently configurable visual, behavior, physics and optional rendering-effect modules. Developers must be able to replace or customize one module without unintentionally changing the others.

This specification extends the existing block model and adapter architecture. It does not replace the pure core, grid adapter, interaction engine or conformance model.

Composition is consumed by plain Phaser scenes and, optionally, by React web applications through `@phaserkit/react`. React is never a dependency of the composition runtime.

## Requirement 1: Independent component modules

**User Story:** As a game developer, I want a gameplay component's visuals, behavior, physics and effects to be independently configurable, so that I can customize one aspect without rewriting the others.

### Acceptance Criteria
1. THE component composition API SHALL represent visual, behavior, physics and effects configuration as separate modules.
2. THE API SHALL allow any supported module to be omitted, supplied, replaced or reset independently.
3. WHEN a module is replaced THE system SHALL preserve the configuration and runtime state of unrelated modules unless an explicit dependency requires a documented reset.
4. THE component identity and gameplay block definition SHALL remain independent of its selected visual skin.
5. THE system SHALL document module dependencies and reject incompatible combinations with stable, actionable errors.

## Requirement 2: Visual assets and spritesheets

**User Story:** As a game developer, I want to use my own artwork, so that the same gameplay component can have different appearances in different games.

### Acceptance Criteria
1. THE Phaser integration SHALL support individual textures, spritesheets and texture atlases using Phaser 4-supported loading APIs.
2. THE visual configuration SHALL support texture/atlas keys, frame selection, source dimensions where required, scale, origin, flip, tint, alpha and depth.
3. THE asset registry SHALL provide stable logical asset IDs that are separate from physical file paths and Phaser texture keys.
4. THE system SHALL support registering, resolving, preloading and releasing assets through a documented public API.
5. THE system SHALL support per-game visual skins that map a shared block ID to different assets without changing block behavior or physics.
6. THE system SHALL support custom asset overrides and fallback visuals when an optional asset is unavailable.
7. THE system SHALL preserve spritesheet and atlas metadata and SHALL NOT assume all packs share tile size, frame layout, scale or origin.
8. THE pure core SHALL store serializable asset references only and SHALL NOT import Phaser or load files.

## Requirement 3: Animation configuration

**User Story:** As a game developer, I want to change a component's animation independently of its gameplay behavior, so that I can reuse mechanics with different animation styles.

### Acceptance Criteria
1. THE visual module SHALL support named animation definitions referencing registered textures, atlas frames or spritesheet frames.
2. Animation definitions SHALL support frame sequences, frame rate, repeat/loop behavior, delay and yoyo where supported by Phaser 4.
3. THE runtime API SHALL support play, stop, pause, resume and change-animation operations.
4. THE runtime API SHALL support animation completion and frame callbacks/events without embedding gameplay logic in animation definitions.
5. WHEN a visual or animation is replaced THE system SHALL preserve behavior and physics configuration.
6. THE system SHALL validate missing asset keys, invalid frame references and invalid animation parameters before runtime use where possible.

## Requirement 4: Built-in and custom behaviors

**User Story:** As a game developer, I want to replace built-in behavior with my own TypeScript functions, so that PhaserKit components remain extensible beyond the built-in block catalog.

### Acceptance Criteria
1. THE behavior module SHALL support named built-in behaviors and registered custom behavior implementations.
2. Custom behaviors SHALL be able to implement documented lifecycle hooks such as create, update, collision/overlap, enable, disable and destroy, as appropriate to the adapter.
3. THE behavior context SHALL expose only documented component, actor, event and adapter capabilities rather than requiring deep imports.
4. THE runtime API SHALL support attaching, detaching, enabling, disabling and replacing behavior independently of visuals.
5. THE behavior system SHALL support typed configuration parameters and validation for custom behavior registrations.
6. THE system SHALL define deterministic cleanup rules for listeners, timers and resources owned by a behavior.
7. Executable functions SHALL NOT be serialized into level JSON or block data. Serializable behavior IDs and configuration SHALL be stored instead.
8. THE pure core SHALL remain free of Phaser imports; Phaser-specific behavior hooks SHALL live in the Phaser adapter or optional Phaser integration modules.

## Requirement 5: Physics and collision customization

**User Story:** As a game developer, I want to customize collision and physical properties independently of artwork, so that a component can use any suitable visual representation and collision model.

### Acceptance Criteria
1. THE physics module SHALL support adapter-defined collision shapes including rectangles, circles and polygons where supported by the selected Phaser 4 physics system.
2. THE API SHALL support configurable body dimensions, offset, static/dynamic state, sensor/overlap mode, friction, bounce, mass, velocity limits and other supported properties.
3. THE API SHALL support custom polygon points and validate their structure before creating a runtime body.
4. THE API SHALL expose typed collision and overlap callbacks/events without requiring developers to modify the component's visual module.
5. THE physics module SHALL be replaceable or reconfigurable without changing visual or behavior configuration.
6. THE implementation SHALL clearly distinguish Phaser Arcade Physics capabilities from features that require another physics implementation; it SHALL NOT promise unsupported Arcade features.
7. Physics-specific runtime objects SHALL remain inside the adapter boundary and SHALL NOT leak into serializable core definitions.

## Requirement 6: Optional rendering effects and shaders

**User Story:** As a game developer, I want to apply a Phaser rendering effect or custom shader to one component, so that I can customize its appearance without coupling rendering code to gameplay behavior.

### Acceptance Criteria
1. THE effects module SHALL allow supported Phaser 4 built-in rendering effects or filters to be attached to an individual component or its visual object.
2. THE effects module SHALL support registering and attaching custom Phaser-compatible shader/pipeline effects when supported by the active renderer.
3. Custom shader source and uniform configuration SHALL be represented as a reusable effect definition or external asset, not embedded in the gameplay behavior function.
4. THE API SHALL support configuring uniforms and attaching, updating, detaching or replacing effects independently of visuals, behavior and physics.
5. THE system SHALL document renderer compatibility and provide a graceful fallback or clear unsupported error when an effect requires an unavailable renderer feature.
6. THE implementation SHALL reuse/cache effect resources where appropriate and SHALL clean them up when the component is destroyed.
7. Shader support SHALL remain optional; components without effects SHALL incur no unnecessary shader setup.

## Requirement 7: Component composition and runtime updates

**User Story:** As a game developer, I want to compose and update component modules at runtime, so that I can reuse a block definition in multiple games and contexts.

### Acceptance Criteria
1. THE public API SHALL provide a documented way to create/compose a runtime component from a block definition and independent module configurations.
2. THE public API SHALL provide typed operations to update or replace visual, animation, behavior, physics and effects modules independently.
3. THE API SHALL distinguish configuration changes from runtime state changes.
4. THE system SHALL define which changes can be applied live and which require recreation of a Phaser object/body.
5. THE system SHALL avoid recreating unrelated modules when applying a module-specific update.
6. THE grid and platformer adapters SHALL continue to interpret the same block definitions while allowing adapter-specific visual and physics implementations.
7. Applications SHALL be able to use Phaser directly for specialized functionality without forking or modifying PhaserKit.

## Requirement 8: Validation, errors and testing

**User Story:** As a toolkit maintainer, I want composition and customization to be verifiable, so that custom modules do not break existing blocks or adapters.

### Acceptance Criteria
1. THE system SHALL validate serializable module configuration with schemas and stable error codes.
2. THE system SHALL validate custom behavior and effect registrations for required identifiers and lifecycle contracts.
3. TESTS SHALL prove that changing a visual module does not change behavior or physics configuration.
4. TESTS SHALL prove that changing behavior does not change visual configuration.
5. TESTS SHALL prove that replacing physics or effects leaves unrelated modules unchanged.
6. TESTS SHALL cover missing assets, invalid frames, unsupported physics capabilities, effect renderer incompatibility and cleanup.
7. THE existing conformance suite SHALL continue to verify shared gameplay semantics independently of visual assets.
8. Tests for pure configuration and composition SHALL run without a browser or Phaser runtime; Phaser integration tests SHALL be isolated from pure core tests.

## Requirement 9: Documentation and examples

**User Story:** As a PhaserKit user, I want practical examples of customization, so that I can build my own components without reading internal implementation code.

### Acceptance Criteria
1. THE documentation SHALL show one block using two different visual skins with identical behavior.
2. THE documentation SHALL show a custom behavior attached to an existing block without changing its artwork.
3. THE documentation SHALL show custom collision geometry independently of visual configuration.
4. THE documentation SHALL show an optional per-component Phaser rendering effect or custom shader.
5. THE documentation SHALL explain asset registration, animation definitions, custom behavior registration, module replacement and lifecycle cleanup.

## Requirement 10: React integration boundary

**User Story:** As a React web developer, I want to compose and customize PhaserKit components without letting React own the game runtime, so that I can build a React application around reusable gameplay components.

### Acceptance Criteria
1. THE composition contracts and runtime component API SHALL remain usable without React; no composition module SHALL import `react` or `react-dom`.
2. THE optional `@phaserkit/react` package SHALL consume composition through public PhaserKit entry points only and SHALL NOT deep-import composition internals.
3. React components, hooks and overlays SHALL NOT branch on block IDs; per-game visual skins SHALL be supplied as data (for example a skin mapping or component configuration), resolved by the runtime.
4. Runtime composition state — Game Objects, physics bodies, animation state, effect handles and behavior instances — SHALL remain inside Phaser and SHALL NOT be stored in React state or recreated during React renders.
5. WHEN React UI changes a visual, animation, behavior, physics or effect module THE change SHALL be requested through a typed command (or an explicit imperative call from an event handler) and applied by the runtime; React SHALL NOT mutate Phaser objects during render.
6. THE system SHALL expose only typed, low-frequency module summaries or gameplay events to React; per-frame animation, body or physics updates SHALL NOT cross into React.
7. WHEN a React application unmounts THE composed runtime components, their listeners, animation bindings, bodies and effect resources SHALL be disposed deterministically before the Phaser game is destroyed.
8. TESTS SHALL verify that composition works headlessly without React, and that a React integration test can mount a composed component in a real Phaser instance, change a module through the public API, and unmount without leaks.
9. THE documentation and example app SHALL show the same composed block rendered with two skins under a React shell with unchanged gameplay behavior.

## Requirement 11: Cross-genre component reuse (v2 addition)

**User Story:** As a developer, I want to define a component once and use it in a grid game and a physics platformer, so that I do not rewrite gameplay objects per genre.

### Acceptance Criteria
1. THE core SHALL expose a serializable `ComponentDef` (identity, category, kind, tags, visual with logical asset ids, collision, behaviors with params, properties, events, adapter coverage) per `docs/GAME_DESIGN.md` §5 and a `ComponentRegistry` (`createComponentRegistry`) with `registerComponent`, `defineBehavior`, `use(plugin)`, `get`, `list`, `validate`.
2. THE registry SHALL reject unknown behavior kinds, invalid params, duplicate ids and missing adapter coverage with stable error codes (`UNKNOWN_BEHAVIOR`, `INVALID_BEHAVIOR_PARAM`, `DUPLICATE_COMPONENT`, `ADAPTER_COVERAGE_MISSING`).
3. THE shared catalog SHALL define Explosive Barrel, Crate, Fire, Water, Ice, Spring, Conveyor, Pressure Plate, Door, Portal, Magnetic Object and Hazard once, with grid and platformer interpretations registered through the same public behavior contract (no private built-in fast path).
4. THE same `ComponentDef` object SHALL be resolvable by both adapters; adapter-specific behavior SHALL live in registered handlers, not duplicated definitions.
5. GAME code SHALL NOT switch on component ids; behavior is dispatched by behavior kind through the registry.

## Requirement 12: Grid and platformer behavior contracts

### Acceptance Criteria
1. THE grid adapter SHALL provide `createScene`/`resolveTurn` with the phases in GAME_DESIGN §3.1; behaviors register for a phase and run in deterministic order; scenes are JSON-serializable; same input gives same output.
2. THE platformer runtime SHALL provide `createPlatformerRuntime` instantiating objects from definitions with lifecycle hooks `create/update/onOverlap/onCollide/onEvent/destroy`, deterministic cleanup, and an event emitter.
3. Behaviors SHALL communicate via named events (`ignite`, `extinguish`, `freeze`, `melt`, `explode`, `activate`, `deactivate`, `push`, `teleport`, `collect`, `charge`); games map events to audio/presentation.
4. Pure parts of platformer handlers (force calculations, trigger decisions) SHALL be testable without Phaser.

## Requirement 13: Custom component extensibility

### Acceptance Criteria
1. A custom component (**Charged Crystal**) SHALL be defined with public APIs, registered with `registry.use(plugin)` without modifying core, configured via level/object properties, and used in both games.
2. Its grid handler SHALL act deterministically in the `fields` phase; its platformer handler SHALL create a force field affecting `metal`-tagged bodies and stun enemies.
3. Registering a custom component whose behavior lacks a handler for an adapter SHALL fail unless that adapter is declared `none` with a reason.
4. Documentation SHALL show the full plugin example and a test SHALL prove registration, level use and both interpretations.

## Requirement 14: Audio architecture

### Acceptance Criteria
1. THE core SHALL provide a pure audio layer (`phaserkit/audio`): `SoundSpec` registration, `AudioMap` event→sound mapping, `createAudioController` with master/music/sfx volume, mute, persisted preferences through an injected storage, per-sound cooldown, music crossfade and `dispose`.
2. THE runtime SHALL provide a Phaser/Web Audio player (file playback plus procedural synth recipes) and SHALL not require React.
3. Components SHALL emit events only; mapping to sound happens in per-game `AudioMap`s.
4. Tests SHALL cover mapping resolution, cooldown spam prevention, persistence, mute/volume, music switching and dispose.

## Requirement 15: Asset organization

### Acceptance Criteria
1. Existing assets under `packages/phaserkit/assets/default/` SHALL be used first; generated missing assets SHALL live in `packages/phaserkit/assets/generated/` with their generator script.
2. `ASSET_MANIFEST.json` SHALL record path, type, source (kenney/generated), license, dimensions, frame layout, animations and consuming game/component; `docs/ASSETS.md` SHALL summarise the audit.
3. Visual definitions SHALL use logical asset ids resolved by each game's skin (see Req 2.3).
