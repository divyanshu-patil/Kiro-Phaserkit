# Implementation Plan: Component Composition and Customization

Implementation must follow the existing specs and adapter boundaries. Complete prerequisite adapter work before integrating runtime composition. Do not implement all tasks in one pass.

- [ ] 1. Composition contracts and pure validation
  - [ ] 1.1 Define serializable visual, animation, behavior-reference, physics and effect-reference configuration types. _(not done: visual, animation, behavior-ref and collision types exist; no effect-reference type)_
  - [ ] 1.2 Define component composition schema and stable validation errors. _(not done: registry validates with stable error codes, but there is no composition schema)_
  - [ ] 1.3 Add tests proving module configuration is independent and invalid configurations are rejected. _(not done: invalid configs are rejected in registry tests; no module-independence tests)_
  - [ ] 1.4 Ensure executable functions and Phaser runtime objects cannot enter serializable block/level data. _(not done: level object props accept arbitrary values; no guard or test)_
  - _Requirements: 1, 7, 8_

- [ ] 2. Asset registry contracts
  - [x] 2.1 Define logical asset IDs and descriptors for images, spritesheets and atlases.
  - [ ] 2.2 Define asset registration, resolution, preload and release interfaces. _(not done: preload and applyTheme exist; no register/resolve/release asset registry interface)_
  - [ ] 2.3 Add tests for duplicate IDs, missing references, overrides and fallback resolution. _(not done: no asset-registry tests for duplicates, overrides or fallback)_
  - [x] 2.4 Document the default asset root at `packages/phaserkit/assets/default/` and preserve pack license notices.
  - _Requirements: 2, 8, 9_

- [ ] 3. Animation definitions
  - [ ] 3.1 Define serializable animation descriptors and validation. _(not done: AnimDef/SkinAnim descriptors exist; no validator (frames are only checked by skin-data tests))_
  - [ ] 3.2 Define runtime animation commands and typed animation events. _(not done: no runtime animation command or typed animation event contract)_
  - [ ] 3.3 Add pure tests for frame sequences and invalid animation configuration. _(not done: frame bounds are checked in skin-data tests; no invalid-configuration tests)_
  - _Requirements: 3, 8_

- [ ] 4. Custom behavior extension contracts
  - [x] 4.1 Define behavior registration, typed config validation and lifecycle interfaces.
  - [ ] 4.2 Define scoped cleanup/disposer and behavior replacement semantics. _(not done: per-behavior destroy hook exists; no scoped disposer or defined replacement semantics)_
  - [ ] 4.3 Add tests for registration, lifecycle ordering, replacement and cleanup. _(not done: no lifecycle-ordering, replacement or cleanup tests)_
  - [x] 4.4 Ensure custom behavior functions remain runtime-only and are not serialized.
  - _Requirements: 4, 7, 8_

- [ ] 5. Physics and collision configuration
  - [x] 5.1 Define adapter-neutral physics configuration types and shape descriptors.
  - [ ] 5.2 Verify Phaser 4 Arcade Physics support for requested body shapes/properties; document unsupported capabilities and extension options. _(not done: no documented Arcade capability check or list of unsupported shapes)_
  - [ ] 5.3 Define typed collision/overlap event contracts. _(not done: runtime events are untyped records)_
  - [ ] 5.4 Add validation tests for rectangles, circles, polygons and invalid shapes. _(not done: no polygon shapes or shape-validation tests)_
  - _Requirements: 5, 8_

- [ ] 6. Optional rendering effects contract _(not done: no per-component effects or shader support in the kit)_
  - [ ] 6.1 Verify Phaser 4 per-Game-Object effects, filters and custom pipeline APIs against current documentation.
  - [ ] 6.2 Define effect registration, external shader asset references and uniform configuration.
  - [ ] 6.3 Define renderer compatibility checks, fallback and resource cleanup.
  - [ ] 6.4 Add tests for effect configuration and unsupported renderer cases.
  - _Requirements: 6, 8_

- [ ] 7. Phaser runtime composition
  - [x] 7.1 Implement asset loading and registry adapter using Phaser 4 APIs.
  - [x] 7.2 Implement visual and animation binding.
  - [x] 7.3 Implement behavior lifecycle host and custom behavior registration.
  - [x] 7.4 Implement physics/collision adapter only for verified Phaser 4 capabilities.
  - [ ] 7.5 Implement optional per-component rendering effects/shader adapter. _(not done: no effects/shader adapter)_
  - [ ] 7.6 Implement component composition, module-specific update operations and deterministic disposal. _(not done: add/remove/destroy exist; no module-specific update operations)_
  - [ ] 7.7 Ensure partial initialization failures clean up all resources already created. _(not done: no cleanup on a failed behavior create)_
  - _Requirements: 1–7_

- [ ] 8. Integration examples and verification
  - [x] 8.1 Demonstrate one block with two different visual skins and identical gameplay behavior.
  - [x] 8.2 Demonstrate custom behavior replacement without changing artwork or physics.
  - [ ] 8.3 Demonstrate custom collision configuration independent of visuals. _(not done: no collision-configuration demo)_
  - [ ] 8.4 Demonstrate an optional per-component Phaser rendering effect or custom shader. _(not done: no effects or shaders)_
  - [ ] 8.5 Add tests for all module-isolation invariants and runtime cleanup. _(not done: registry, skin and runtime tests exist, but not for every module-isolation invariant)_
  - [x] 8.6 Document public APIs and export them through supported package entry points.
  - _Requirements: 1–9_

- [ ] 9. React integration boundary
  - [x] 9.1 Confirm every composition module is usable without React and is exported from a documented public entry point; add a check that core/runtime do not import React.
  - [ ] 9.2 Define the typed command/handle path for React-initiated module updates (skin swap, behavior toggle, effect toggle) and the low-frequency summaries returned to React. _(not done: typed theme/props commands exist (games, playground); no effect-toggle path)_
  - [x] 9.3 Ensure `@phaserkit/react` imports only public PhaserKit entries and never composition internals.
  - [ ] 9.4 Add an example under `examples/react-example` that composes one block, shows two skins with identical behavior, toggles a behavior through the public path and disposes on unmount. _(not done: examples/react-example is a simple bridge demo without block composition)_
  - [ ] 9.5 Add React boundary tests: headless composition tests, a real-Phaser React test for a module change, and an unmount leak check. _(not done: real-Phaser React and unmount tests exist; no test for a module change)_
  - [x] 9.6 Document the React boundary in `docs/react.md` and the README.
  - _Requirements: 10_

## v2 additions: shared components, adapters, plugin contract, audio (Requirements 11–15)

- [ ] 11. Component contract and registry (pure core, `packages/phaserkit/src/components/`)
  - [ ] 11.1 `ComponentDef`, `BehaviorDef`, `ComponentPlugin` types + zod schemas + error codes _(not done: types and error codes exist; no zod schema for ComponentDef)_
  - [x] 11.2 `createComponentRegistry` (register, defineBehavior, use, validate incl. adapter coverage) + tests
  - [x] 11.3 Shared catalog of the 12 components + Spark, Cracked Wall, Brush, Frost Vent, Laser Emitter, Mirror, Receiver, Magnet Block
  - [x] 11.4 Tests: reuse of one definition by both adapters; invalid/duplicate/coverage failures
  - _Requirements: 11_
- [ ] 12. Grid engine (`phaserkit/grid`)
  - [x] 12.1 `GridScene`, `createScene`, `resolveTurn` with phases; behavior registration for grid
  - [x] 12.2 Grid behaviors: push, slide, conveyor, spring, magnet, element rules, explosive, plate/door, portal, laser/mirror/receiver, hazard, collectible, goal
  - [ ] 12.3 Determinism property tests, per-mechanic tests, BFS solver in `phaserkit/testing` _(not done: per-mechanic tests and the BFS solver exist; resolveTurn determinism is example-tested only, no property test)_
  - _Requirements: 12_
- [x] 13. Platformer runtime behaviors (`phaserkit/platformer`)
  - [x] 13.1 `createPlatformerRuntime` + lifecycle hooks + event emitter
  - [x] 13.2 Platformer behaviors for the shared catalog (pure decision helpers tested headlessly)
  - [x] 13.3 Explosion radial impulse, portals, magnets, conveyors, springs, plates/doors, fire/ice/water
  - _Requirements: 12_
- [x] 14. Custom component Charged Crystal
  - [x] 14.1 Plugin definition + grid and platformer handlers
  - [x] 14.2 Tests, docs example (`docs/components.md`), used in both games and the playground
  - _Requirements: 13_
- [x] 15. Audio (`phaserkit/audio`)
  - [x] 15.1 SoundSpec/AudioMap/controller + tests (cooldown, persistence, mute, music switching, dispose)
  - [x] 15.2 Web Audio / Phaser player, procedural synth + music sequencer
  - [x] 15.3 React-free settings bridge command
  - _Requirements: 14_
- [x] 16. Asset pipeline
  - [x] 16.1 `scripts/generate-assets.ts` creating missing element/prop sheets; manifest update; `docs/ASSETS.md`
  - _Requirements: 15_
- [x] 17. Playground (Spec 09 task) consuming the registry, catalog, inspector and custom registration
- [ ] 18. MCP: `list_components` / `describe_component` / `check_component` tools; conformance extended for component definitions _(not done: MCP tools exist; the conformance suite still covers v1 blocks only)_

## Sequencing notes

- Tasks 1–6 establish contracts and verify capabilities; keep pure-core work Phaser-free.
- Task 7 depends on the Phaser adapter foundation in Spec 04. Do not duplicate or bypass its glue layer.
- Task 9 depends on Spec 11 (`@phaserkit/react`) and must not introduce React into composition modules.
- Use the existing `packages/phaserkit/assets/default/` directory. Do not create a second bundled asset root.
- The grid adapter remains pure; grid rendering may consume logical visual mappings in the application layer.
- Keep the implementation lean. Optional effects and custom physics extensions must not become mandatory dependencies.
