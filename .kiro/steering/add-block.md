---
inclusion: manual
---
# /add-block: add a new gameplay block

Use this checklist when asked to add a block (for example `slime` or `ghost-wall`).

1. Read `block-semantics.md`. Reuse existing effect kinds. If the idea needs a new effect kind, stop and ask the user, because that is a vocabulary change across both adapters.
2. Draft the block as data only: `id`, `tags`, `solid`, optional `element`, `effects`.
3. Call the MCP tool `check_block` with the draft. Fix every failed check and repeat until the report is all green.
4. Call `write_block` (requires approval). It writes `packages/phaserkit/src/blocks/<id>.ts` and registers it in `blocks/index.ts`.
5. If the block has an `element`, add or update interaction rules and re-run `npm run test:conformance`.
6. Add one line per level legend char to `docs/blocks.md` and a skin entry in each app's `skin.ts`. Do not add behavior code to the apps. React components, hooks and overlays must consume the registry or skin mapping; they must not branch on block ids.
7. Run `npm run verify:reuse` and `npm test`. Report results.
