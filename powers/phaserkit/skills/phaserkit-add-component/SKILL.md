---
name: phaserkit-add-component
description: Add a new PhaserKit gameplay component that works in both the grid puzzle and the platformer. Use when asked to add an object, hazard, surface or mechanism.
---
# Add a PhaserKit component

1. Call `list_components`; reuse an existing behaviour kind wherever possible. Read `describe_component` for the closest one.
2. Draft the `ComponentDef` as data: `id`, `name`, `category`, `kind`, `tags`, `visual.asset`, `collision`, `behaviors`, optional `properties`.
   If an adapter cannot support it, declare `adapters: { <adapter>: 'none', reason }` instead of special-casing a game.
3. Call `check_component` with the draft. Fix every failed check and repeat until it passes.
4. Register it through the public plugin contract (see `packages/phaserkit/src/components/catalog/charged-crystal.ts`), add a skin entry
   for both adapters in `packages/phaserkit/src/skin/skin-data.ts`, and an intro entry if players need one (`phaserkit-object-intros`).
5. Run `npx vitest run packages/phaserkit/src/components`, `npm run verify:reuse` and `npm run test:conformance`. Report the results.
