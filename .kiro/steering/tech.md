# PhaserKit: Technology Stack

## Stack
- TypeScript (strict), Node 20+, **pnpm 12 workspaces** (`pnpm-workspace.yaml`; root scripts remain runnable with `npm run`).
- **Phaser 4.x** as an optional peer dependency of the `phaserkit` package, required only for the `phaserkit/platformer` runtime entry. Never assume Phaser 3 APIs; verify against current Phaser 4 docs (use the Context7 MCP server if available).
- **React 19** for the applications, playground and example. `@phaserkit/react` declares React 18.2+ / 19 as a peer range so consumers are not forced onto one major.
- **Vite** with `@vitejs/plugin-react` for React apps and the playground.
- **Vitest** for tests, `fast-check` for property-based tests, `zod` for schemas, React Testing Library for React component tests.
- `@modelcontextprotocol/sdk` for the MCP server, run with `tsx`.

## Package layout
- `packages/phaserkit` — Core and Phaser runtime. Public subpaths: `phaserkit`, `phaserkit/grid`, `phaserkit/platformer`, `phaserkit/testing`, `phaserkit/bridge`.
- `packages/react` — Optional React integration, package name `@phaserkit/react`.
- `packages/mcp-server` — Local stdio MCP server.
- `apps/puzzle-game`, `apps/platformer` — The two separately playable React web games.
- `examples/react-example` — Minimal working React + PhaserKit integration example.
- `playground` — `@phaserkit/playground`: the documentation site AND Component Playground (React + Vite, hash routes, no docs framework). Real snippets live in `playground/src/snippets` and `playground/src/tutorials`, are typechecked and shown via Vite `?raw`; `playground/src/generated/*.json` come from `playground/scripts/gen-*.mjs` (run `npm run gen:playground`; a test fails if stale).

## Hard constraints
- `packages/phaserkit/src/{core,effects,interactions,grid,bridge,testing}` must be **pure TypeScript**: no `phaser` import, no `react`/`react-dom` import, no `Math.random`, no `Date.now`, no DOM.
- Phaser code lives only in `packages/phaserkit/src/platformer/`, `@phaserkit/react` where it manages a real Phaser instance, and in app/playground/example game scenes. The Phaser runtime must not import React.
- React code lives only in `packages/react`, `apps/*`, `playground`, and `examples/react-example`. Core and Phaser runtime must not import React.
- React owns the application shell and lifecycle; Phaser owns the game loop, rendering and physics. Never replace Phaser's loop with React rendering.
- Do not mirror per-frame gameplay state into React. Publish snapshots only at meaningful boundaries (turn end, level start/complete, death, integer-second HUD updates).
- React Native is **out of scope**. This integration targets React on the web only.
- Core + effects + interactions stay under about 800 lines of non-test code (checked by `npm run loc`).
- No hosted backend. No API keys in the repo.
- Art: procedural shapes or CC0 assets (for example Kenney). Record asset credits in README.
- Keep `phaser` an optional peer of `phaserkit` (`peerDependenciesMeta`) so pure-core consumers are not forced to install it.

## Commands
- `npm run typecheck` — core, runtime, React package, MCP server and app type checks.
- `npm test` — Vitest unit, property, React and integration tests.
- `npm run test:conformance`, `npm run verify:reuse`, `npm run loc`.
- `npm run dev -w apps/puzzle-game`, `npm run dev -w apps/platformer`, `npm run dev -w playground`, `npm run dev -w examples/react-example`.
- `npm run build -w apps/puzzle-game`, `npm run build -w apps/platformer`, `npm run build -w playground`, `npm run build -w examples/react-example`.
- `npm run mcp` starts the PhaserKit MCP server over stdio.
- `npm run dev:playground` / `npm run build:playground` (pnpm filter `@phaserkit/playground`), `npm run capture:media` (Playwright + system Chrome + ffmpeg into `playground/public/media/`; needs `vite preview` of the playground running on port 4173).

Equivalent pnpm filters are allowed, for example `pnpm --filter @phaserkit/react test`.

## Style
Small modules, named exports, no default exports except React components where a default export improves ergonomics, no classes unless state requires it. Errors are `PhaserKitError` with a stable `code`. Public React APIs are generic and typed; no `any` in exported signatures.

## v2 additions
- Audio: pure controller in `phaserkit/audio`; `audio/web.ts` (Web Audio) is runtime-only. SFX = existing Kenney `.ogg` + original procedural recipes (CC0).
- Component code: `packages/phaserkit/src/components/**` is pure (same ban list as core). Platformer handlers live under `src/platformer/`.
- Browser verification uses Playwright/Chrome scripts in `scripts/`; screenshots go to `docs/screenshots/`.

- Compatibility: PhaserKit helpers must work in an unmodified Phaser 4 scene (preload/create/update owned by the user). Do not subclass or monkey-patch Phaser classes, do not require a custom `Phaser.Game` config, and expose underlying Phaser objects on every handle.
