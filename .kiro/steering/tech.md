# PhaserKit: Technology Stack

## Stack
- TypeScript (strict), Node 20+, npm workspaces
- Phaser 4.x as a **peer dependency** of the `phaserkit` package. Never assume Phaser 3 APIs; verify against current Phaser 4 docs (use the Context7 MCP server if available).
- Vite for the games and the playground
- Vitest for tests, fast-check for property-based tests, zod for schemas
- `@modelcontextprotocol/sdk` for the MCP server, run with `tsx`

## Hard constraints
- `packages/phaserkit/src/{core,effects,interactions,grid,testing}` must be **pure TypeScript**: no `phaser` import, no `Math.random`, no `Date.now`, no DOM.
- Phaser code lives only in `packages/phaserkit/src/platformer/phaser-glue.ts` and in `apps/*`.
- Core + effects + interactions stay under about 800 lines of non-test code (checked by `npm run loc`).
- No hosted backend. No API keys in the repo.
- Art: procedural shapes or CC0 assets (for example Kenney). Record asset credits in README.

## Commands
- `npm run typecheck`, `npm test`, `npm run test:conformance`, `npm run verify:reuse`
- `npm run dev -w apps/puzzle-game`, `npm run dev -w apps/platformer`, `npm run dev -w playground`
- `npm run mcp` starts the PhaserKit MCP server over stdio

## Style
Small modules, named exports, no default exports, no classes unless state requires it. Errors are `PhaserKitError` with a stable `code`.
