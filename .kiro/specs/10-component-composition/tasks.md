# Implementation Plan: Component Composition and Customization

Implementation must follow the existing specs and adapter boundaries. Complete prerequisite adapter work before integrating runtime composition. Do not implement all tasks in one pass.

- [ ] 1. Composition contracts and pure validation
  - [ ] 1.1 Define serializable visual, animation, behavior-reference, physics and effect-reference configuration types.
  - [ ] 1.2 Define component composition schema and stable validation errors.
  - [ ] 1.3 Add tests proving module configuration is independent and invalid configurations are rejected.
  - [ ] 1.4 Ensure executable functions and Phaser runtime objects cannot enter serializable block/level data.
  - _Requirements: 1, 7, 8_

- [ ] 2. Asset registry contracts
  - [ ] 2.1 Define logical asset IDs and descriptors for images, spritesheets and atlases.
  - [ ] 2.2 Define asset registration, resolution, preload and release interfaces.
  - [ ] 2.3 Add tests for duplicate IDs, missing references, overrides and fallback resolution.
  - [ ] 2.4 Document the default asset root at `packages/phaserkit/assets/default/` and preserve pack license notices.
  - _Requirements: 2, 8, 9_

- [ ] 3. Animation definitions
  - [ ] 3.1 Define serializable animation descriptors and validation.
  - [ ] 3.2 Define runtime animation commands and typed animation events.
  - [ ] 3.3 Add pure tests for frame sequences and invalid animation configuration.
  - _Requirements: 3, 8_

- [ ] 4. Custom behavior extension contracts
  - [ ] 4.1 Define behavior registration, typed config validation and lifecycle interfaces.
  - [ ] 4.2 Define scoped cleanup/disposer and behavior replacement semantics.
  - [ ] 4.3 Add tests for registration, lifecycle ordering, replacement and cleanup.
  - [ ] 4.4 Ensure custom behavior functions remain runtime-only and are not serialized.
  - _Requirements: 4, 7, 8_

- [ ] 5. Physics and collision configuration
  - [ ] 5.1 Define adapter-neutral physics configuration types and shape descriptors.
  - [ ] 5.2 Verify Phaser 4 Arcade Physics support for requested body shapes/properties; document unsupported capabilities and extension options.
  - [ ] 5.3 Define typed collision/overlap event contracts.
  - [ ] 5.4 Add validation tests for rectangles, circles, polygons and invalid shapes.
  - _Requirements: 5, 8_

- [ ] 6. Optional rendering effects contract
  - [ ] 6.1 Verify Phaser 4 per-Game-Object effects, filters and custom pipeline APIs against current documentation.
  - [ ] 6.2 Define effect registration, external shader asset references and uniform configuration.
  - [ ] 6.3 Define renderer compatibility checks, fallback and resource cleanup.
  - [ ] 6.4 Add tests for effect configuration and unsupported renderer cases.
  - _Requirements: 6, 8_

- [ ] 7. Phaser runtime composition
  - [ ] 7.1 Implement asset loading and registry adapter using Phaser 4 APIs.
  - [ ] 7.2 Implement visual and animation binding.
  - [ ] 7.3 Implement behavior lifecycle host and custom behavior registration.
  - [ ] 7.4 Implement physics/collision adapter only for verified Phaser 4 capabilities.
  - [ ] 7.5 Implement optional per-component rendering effects/shader adapter.
  - [ ] 7.6 Implement component composition, module-specific update operations and deterministic disposal.
  - [ ] 7.7 Ensure partial initialization failures clean up all resources already created.
  - _Requirements: 1–7_

- [ ] 8. Integration examples and verification
  - [ ] 8.1 Demonstrate one block with two different visual skins and identical gameplay behavior.
  - [ ] 8.2 Demonstrate custom behavior replacement without changing artwork or physics.
  - [ ] 8.3 Demonstrate custom collision configuration independent of visuals.
  - [ ] 8.4 Demonstrate an optional per-component Phaser rendering effect or custom shader.
  - [ ] 8.5 Add tests for all module-isolation invariants and runtime cleanup.
  - [ ] 8.6 Document public APIs and export them through supported package entry points.
  - _Requirements: 1–9_

- [ ] 9. React integration boundary
  - [ ] 9.1 Confirm every composition module is usable without React and is exported from a documented public entry point; add a check that core/runtime do not import React.
  - [ ] 9.2 Define the typed command/handle path for React-initiated module updates (skin swap, behavior toggle, effect toggle) and the low-frequency summaries returned to React.
  - [ ] 9.3 Ensure `@phaserkit/react` imports only public PhaserKit entries and never composition internals.
  - [ ] 9.4 Add an example under `examples/react-example` that composes one block, shows two skins with identical behavior, toggles a behavior through the public path and disposes on unmount.
  - [ ] 9.5 Add React boundary tests: headless composition tests, a real-Phaser React test for a module change, and an unmount leak check.
  - [ ] 9.6 Document the React boundary in `docs/react.md` and the README.
  - _Requirements: 10_

## v2 additions: shared components, adapters, plugin contract, audio (Requirements 11–15)

- [ ] 11. Component contract and registry (pure core, `packages/phaserkit/src/components/`)
  - [ ] 11.1 `ComponentDef`, `BehaviorDef`, `ComponentPlugin` types + zod schemas + error codes
  - [ ] 11.2 `createComponentRegistry` (register, defineBehavior, use, validate incl. adapter coverage) + tests
  - [ ] 11.3 Shared catalog of the 12 components + Spark, Cracked Wall, Brush, Frost Vent, Laser Emitter, Mirror, Receiver, Magnet Block
  - [ ] 11.4 Tests: reuse of one definition by both adapters; invalid/duplicate/coverage failures
  - _Requirements: 11_
- [ ] 12. Grid engine (`phaserkit/grid`)
  - [ ] 12.1 `GridScene`, `createScene`, `resolveTurn` with phases; behavior registration for grid
  - [ ] 12.2 Grid behaviors: push, slide, conveyor, spring, magnet, element rules, explosive, plate/door, portal, laser/mirror/receiver, hazard, collectible, goal
  - [ ] 12.3 Determinism property tests, per-mechanic tests, BFS solver in `phaserkit/testing`
  - _Requirements: 12_
- [ ] 13. Platformer runtime behaviors (`phaserkit/platformer`)
  - [ ] 13.1 `createPlatformerRuntime` + lifecycle hooks + event emitter
  - [ ] 13.2 Platformer behaviors for the shared catalog (pure decision helpers tested headlessly)
  - [ ] 13.3 Explosion radial impulse, portals, magnets, conveyors, springs, plates/doors, fire/ice/water
  - _Requirements: 12_
- [ ] 14. Custom component Charged Crystal
  - [ ] 14.1 Plugin definition + grid and platformer handlers
  - [ ] 14.2 Tests, docs example (`docs/components.md`), used in both games and the playground
  - _Requirements: 13_
- [ ] 15. Audio (`phaserkit/audio`)
  - [ ] 15.1 SoundSpec/AudioMap/controller + tests (cooldown, persistence, mute, music switching, dispose)
  - [ ] 15.2 Web Audio / Phaser player, procedural synth + music sequencer
  - [ ] 15.3 React-free settings bridge command
  - _Requirements: 14_
- [ ] 16. Asset pipeline
  - [ ] 16.1 `scripts/generate-assets.ts` creating missing element/prop sheets; manifest update; `docs/ASSETS.md`
  - _Requirements: 15_
- [ ] 17. Playground (Spec 09 task) consuming the registry, catalog, inspector and custom registration
- [ ] 18. MCP: `list_components` / `describe_component` / `check_component` tools; conformance extended for component definitions

## Sequencing notes

- Tasks 1–6 establish contracts and verify capabilities; keep pure-core work Phaser-free.
- Task 7 depends on the Phaser adapter foundation in Spec 04. Do not duplicate or bypass its glue layer.
- Task 9 depends on Spec 11 (`@phaserkit/react`) and must not introduce React into composition modules.
- Use the existing `packages/phaserkit/assets/default/` directory. Do not create a second bundled asset root.
- The grid adapter remains pure; grid rendering may consume logical visual mappings in the application layer.
- Keep the implementation lean. Optional effects and custom physics extensions must not become mandatory dependencies.
