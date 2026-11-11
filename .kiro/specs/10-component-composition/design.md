# Design: Component Composition and Customization

## Overview

PhaserKit remains a gameplay-component toolkit, not a game engine. A block definition describes reusable gameplay semantics. A composed runtime component combines that definition with independent visual, animation, behavior, physics and optional effects modules.

The key invariant is:

> Replacing one module must not implicitly replace or mutate another module.

The pure TypeScript core owns serializable definitions, schemas, IDs and validation. Phaser 4 runtime integration owns textures, animation managers, Game Objects, physics bodies, event subscriptions, pipelines and shader resources.

An optional React layer (`@phaserkit/react`, Spec 11) may mount the game and drive module changes through typed commands, but composition itself never depends on React.

## Architecture

```text
packages/phaserkit/src/
  core/                  # pure block/component configuration and validation
  blocks/                # reusable block definitions
  interactions/          # pure interaction rules
  grid/                  # pure grid interpreter
  platformer/            # pure resolver and existing Phaser glue boundary
  composition/           # pure serializable composition types and validation
  testing/                # pure composition and conformance tests

packages/phaserkit/src/platformer/ or a dedicated Phaser integration entry:
  assets/                 # Phaser asset registration/loading adapter
  visuals/                # Game Object visual binding and animation adapter
  behaviors/              # runtime behavior registry and lifecycle host
  physics/                # physics body/collision adapter
  effects/                # Phaser rendering effects and shader adapter
  component-runtime/      # compose, update and dispose runtime components

packages/phaserkit/assets/default/
  ...                     # shipped default artwork; not executable code
```

The exact file placement may be adjusted to match the existing repository structure, but public APIs must be exported through documented package entry points. Do not create a second asset directory: use the existing `packages/phaserkit/assets/default/`.

## Layer boundaries

### Pure core

The pure core may define serializable values such as:

```ts
export interface ComponentConfig {
  blockId: string;
  visual?: VisualConfig;
  animation?: AnimationConfig;
  behavior?: BehaviorReference;
  physics?: PhysicsConfig;
  effects?: EffectReference[];
}
```

It may validate IDs, numeric ranges, frame references when metadata is available, polygon point structure and module compatibility. It must not import Phaser, access the DOM, load files, instantiate runtime objects or serialize executable functions.

### Phaser runtime

The Phaser integration resolves logical asset IDs to Phaser texture keys, creates and updates Game Objects, binds animation definitions, installs behaviors, creates physics bodies, attaches rendering effects and disposes resources.

Keep Phaser-specific imports inside the Phaser integration boundary. Verify exact APIs against the installed/current Phaser 4 version and official documentation before implementation. Do not assume Phaser 3 APIs.

## Core types (illustrative)

These are design-level contracts; refine them against existing `BlockDef`, `Skin` and adapter types before implementation.

```ts
export interface VisualConfig {
  asset: string;              // logical asset ID, not a raw filesystem path
  frame?: string | number;
  scale?: number | { x: number; y: number };
  origin?: { x: number; y: number };
  tint?: number;
  alpha?: number;
  flipX?: boolean;
  flipY?: boolean;
  depth?: number;
}

export interface AnimationConfig {
  id: string;
  asset: string;
  frames: Array<string | number>;
  frameRate?: number;
  repeat?: number;
  yoyo?: boolean;
  delay?: number;
}

export interface BehaviorReference {
  id: string;
  config?: Record<string, unknown>;
}

export interface PhysicsConfig {
  kind: 'none' | 'static' | 'dynamic' | 'sensor';
  shape?: RectangleShape | CircleShape | PolygonShape;
  friction?: number;
  bounce?: number;
  mass?: number;
}

export interface EffectReference {
  id: string;
  config?: Record<string, unknown>;
}
```

Do not treat these illustrative types as final without checking compatibility with existing schemas and the two adapters.

## Asset registry and loading

- Public API uses stable logical asset IDs (for example `environment.ice`) independent of source filenames and Phaser texture keys.
- Asset descriptors identify type (`image`, `spritesheet`, `atlas`), source URL/path, optional frame dimensions, atlas metadata and loading options.
- The Phaser asset adapter registers/preloads assets and reports loading failures with stable errors.
- Asset packs retain original directory structure and license notices. The default pack lives at `packages/phaserkit/assets/default/`.
- A game may supply a skin mapping that overrides the default visual for a block ID.
- Do not assume all source packs use the same tile dimensions, frame order, origin or scale. Preserve and inspect metadata.
- Do not load every bundled asset automatically. Apps opt into required assets.

## Animation system

Animation definitions reference registered assets and frames. The runtime adapter creates Phaser animations once and reuses them. Components may select an animation state or receive animation commands from behaviors through a narrow runtime context.

Animation callbacks/events are presentation events. Gameplay behavior may subscribe to them, but animation data itself must not contain gameplay rules.

## Behavior extension model

Custom behavior functions are executable runtime registrations, never values in JSON level files or block definitions.

An illustrative contract:

```ts
export interface ComponentBehavior<Config = unknown> {
  id: string;
  create?(ctx: BehaviorContext, config: Config): void;
  update?(ctx: BehaviorContext, deltaMs: number): void;
  onCollision?(ctx: BehaviorContext, event: CollisionEvent): void;
  onOverlap?(ctx: BehaviorContext, event: OverlapEvent): void;
  enable?(ctx: BehaviorContext): void;
  disable?(ctx: BehaviorContext): void;
  destroy?(ctx: BehaviorContext): void;
}
```

- A behavior registry maps a stable behavior ID to an implementation and config validator.
- The context exposes documented component operations and typed events, not internal deep imports.
- Every behavior receives a scoped disposer/cleanup mechanism for listeners and resources.
- Behavior replacement destroys the old behavior's owned resources before activating the new one.
- Behaviors should not own or mutate visual configuration directly; they may request documented visual state changes through the runtime context.
- Keep the existing pure effect resolver and shared interaction semantics authoritative for built-in block behavior. Custom runtime behavior is an extension, not a bypass that makes built-in conformance meaningless.

## Physics and collision adapter

- Physics configuration is data and remains independent from visual configuration.
- Support only shapes and properties actually available through the selected Phaser 4 physics integration.
- The existing platformer spec uses Arcade Physics. Do not claim arbitrary polygon collision support in Arcade if the selected Phaser 4 API does not support it. For arbitrary polygons, either provide a documented adapter/physics-system extension point or clearly identify the required physics implementation.
- Keep collision callbacks/events typed and separate from sprite frame/animation logic.
- Changes that require body recreation must be documented; preserve visual and behavior modules during body replacement.

## Rendering effects and shaders

Do not build a parallel shader engine. Expose an optional adapter around Phaser 4's supported per-Game-Object rendering effects, filters or custom pipelines.

- Effect definitions are registered by stable IDs.
- Custom shader source is stored as an external shader asset or separate effect module.
- Uniforms are validated/configured independently of behavior.
- Effects can be attached, updated, detached or replaced on a single component.
- Verify per-object support and renderer constraints in Phaser 4 documentation before implementation. Document WebGL-only limitations and fallback behavior.
- Cache reusable pipelines/resources where safe; release owned resources during component disposal.
- Components without effects should not incur shader initialization overhead.

## Composition runtime

A runtime component owns module handles and a lifecycle:

1. Resolve block definition and selected skin.
2. Resolve/load asset references.
3. Create visual object and optional animation binding.
4. Create physics body/collider if configured.
5. Attach behavior implementation.
6. Attach optional rendering effects.
7. Expose typed module-specific update operations.
8. Dispose modules in a deterministic order.

Module updates must be targeted. `setVisual` must not rebuild physics or behavior. `setBehavior` must not replace the Game Object or its animation. `setPhysics` may recreate only the body if required by Phaser. `setEffects` must not alter gameplay state.

The API should expose handles such as:

```ts
component.setVisual(nextVisual);
component.setAnimation(nextAnimation);
component.setBehavior(nextBehavior);
component.setPhysics(nextPhysics);
component.setEffects(nextEffects);
component.destroy();
```

Final names/signatures must align with current package naming conventions and public exports.

## React integration boundary

`@phaserkit/react` is an optional consumer of the composition runtime, not part of it. The dependency direction is one-way:

```text
React app / @phaserkit/react  ->  public PhaserKit entries  ->  composition runtime (Phaser)
                              ->  phaserkit/bridge (framework-agnostic)
```

- Composition, asset, animation, behavior, physics and effect modules stay React-free. `packages/phaserkit/src/**` must not import `react` or `react-dom`.
- A React application mounts the game through `<PhaserGame>` (Spec 11). The scene composes components and owns every runtime handle. React receives a `PhaserGameHandle`, typed snapshots and events only.
- UI-driven module changes (skin swap, behavior toggle, effect on/off) are expressed as typed bridge commands or explicit handle calls from React event handlers. They are never performed during render and never mutate a Phaser object directly.
- A per-game skin is data: `skin.ts` or a `ComponentConfig` passed into the scene. React components read labels/metadata from the registry but do not contain per-block branches.
- Runtime snapshots exposed to React are summaries at meaningful boundaries (for example the active skin id, enabled behavior id, or a gameplay status). Animation frames, physics bodies and effect uniforms stay inside Phaser.
- On unmount the integration disposes the composed components (reverse of creation order) and then destroys the game. Scene shutdown must also dispose components when the scene restarts inside a still-mounted game.

## Grid adapter compatibility

The grid adapter remains pure and does not create Phaser Game Objects. It continues to resolve gameplay semantics from block definitions. A grid game's renderer may use the same logical asset registry/skin concepts through its own rendering layer, but Phaser runtime handles must not leak into the grid world.

## Error handling

Use stable `PhaserKitError` codes consistent with the existing core. Define errors for unknown asset, invalid frame, unknown behavior, invalid behavior config, unsupported physics shape/property, unsupported rendering effect and module initialization failure. Cleanup must occur if any module fails during component creation.

## Testing strategy

### Pure tests
- Schema validation for all serializable module configurations.
- Module replacement preserves unrelated config.
- Stable logical asset IDs resolve through mappings.
- Invalid references and malformed polygons are rejected.
- Executable functions cannot be serialized as component/level data.

### Runtime adapter tests
- Asset loading and failure handling.
- Animation creation and state changes.
- Behavior lifecycle and cleanup.
- Physics body creation/replacement without visual changes.
- Per-component effect attachment/removal and unsupported renderer fallback.
- Partial initialization failure disposes already-created resources.

### Isolation invariants
- Replacing visual leaves behavior and physics unchanged.
- Replacing behavior leaves visual and physics unchanged.
- Replacing physics leaves visual and behavior unchanged.
- Replacing effects leaves gameplay modules unchanged.

### Conformance
Existing block conformance remains independent of art, animation, shader and custom skins. The same gameplay block must continue to behave consistently in grid and platformer adapters.

### React boundary tests
- Composition and module-replacement tests run without React and without a DOM.
- A boundary check fails if `packages/phaserkit/src/**` imports React or if `packages/react` imports PhaserKit internals.
- A React integration test mounts a composed component in a real Phaser instance through `@phaserkit/react`, swaps a visual skin and toggles a behavior through the public command/API path, asserts gameplay semantics are unchanged, and unmounts without leaking the game, canvas, listeners or effects.
- A high-frequency guard asserts that animation frames and physics bodies do not trigger React state updates.

## Implementation constraints

- Do not turn PhaserKit into a scene editor, general-purpose game engine or full asset pipeline product.
- Do not make Phaser a dependency of the pure core.
- Do not make React a dependency of the composition runtime, Phaser runtime or pure core.
- Do not serialize executable functions.
- Do not embed shader code in gameplay behavior.
- Do not hardcode default artwork paths in block definitions.
- Do not couple block IDs to specific sprite filenames.
- Keep optional modules optional and avoid unnecessary runtime overhead.

## v2: Cross-genre components, plugin contract, audio (authoritative detail in `docs/GAME_DESIGN.md` §5–9)

- `packages/phaserkit/src/components/` (pure): `types.ts` (ComponentDef/BehaviorDef/Plugin), `registry.ts`, `catalog/*.ts` (one data file per component), `behaviors/` (grid handlers as `GridBehavior`, registered through `reg.use`).
- Grid engine in `packages/phaserkit/src/grid/scene.ts` + `turn.ts`; the legacy `move` adapter is retained for the original block conformance suite.
- Platformer behaviors in `packages/phaserkit/src/platformer/runtime.ts` + `behaviors/`, with pure decision helpers in separate files that the conformance/tests import without Phaser.
- Audio in `packages/phaserkit/src/audio/` (pure controller) and `.../audio/web.ts` (Web Audio player; browser-only, no React). Added to package exports as `phaserkit/audio` and `phaserkit/components`.
- Dependency rule: `components` and `audio` core files obey the pure-core ban (no Phaser/React/DOM/Math.random/Date.now); `audio/web.ts` and platformer files are runtime-only.
- Backward compatibility: a tile-kind `ComponentDef` can be projected to the legacy `BlockDef` (`toBlockDef`) so existing registry, MCP `check_block` and conformance keep working.
