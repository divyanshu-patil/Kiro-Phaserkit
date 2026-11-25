# Handoff: instructions for the next agent

Read this first, then `docs/GAME_DESIGN.md`, `.kiro/steering/*.md`, `.kiro/specs/{07,08,09,10}`. Repo: `/Volumes/Div/projects/app/Phaserkit` (pnpm monorepo, Phaser 4, React 19, Vite). Last updated at the point the usage limit approached; **check `git status` and `git log` for the true current state** before trusting any list below.

## Working rules (from the user, binding)
- You are the **Kiro** agent. Follow `.kiro` steering, specs, hooks and MCP flow. **Never mention Claude/Anthropic** in files, commits or co-author lines.
- Commits are authorized (specific paths only, never `git add -A`, never `*.tsbuildinfo`); **do not push**; **do not deploy** (prepare deploy files only).
- PhaserKit is **"drei for Phaser"**: additive, backward compatible, plain Phaser scenes, return real Phaser objects, default art/audio shipped, everything overridable. No new classes: **function-based** style (scenes are plain scene config objects, kit helpers are factories/hooks).
- Shared components must **look identical** in both games (parity test in `packages/phaserkit/src/skin/skin-data.test.ts`). Shared UI components come from `@phaserkit/react/ui`; apps differ only by theme tokens.
- Existing Kenney assets first; generate only what is missing (`scripts/generate-assets.ts`). Never claim browser verification that was not performed. Do not mark tasks complete unless verified.

## What exists (committed unless `git status` says otherwise)
- Specs 07/08/09/10 rewritten; `docs/GAME_DESIGN.md` is the source of truth; `docs/ASSETS.md`, `docs/components.md`, `docs/DEPLOYMENT.md`.
- Core (pure): `packages/phaserkit/src/{components,grid,audio,testing}`: component registry + plugin contract, 25 shared components, Charged Crystal plugin, `createScene/resolveTurn` grid engine (13 mechanics), BFS solver, audio controller.
- Phaser runtime: `platformer/runtime.ts` (`createPlatformerRuntime`), `view/grid-view.ts` (`createGridView`), `skin/` (default skin, `preloadDefaultAssets`, `registerDefaultAnimations`), `audio/web.ts` (Web Audio synth + music).
- React: `packages/react/src/ui` (shared UI kit, `--pk-*` theme variables).
- Apps: `apps/puzzle-game` (Elemental Escape, 16 levels, solver-verified) and `apps/platformer` (Graveyard Dash, 8 levels + boss). Screenshots in `docs/screenshots/`.
- Vercel configs: `apps/*/vercel.json`, `docs/DEPLOYMENT.md` (nothing deployed).

## Current status (Fully Verified)
- Core, interaction engine, grid adapter, platformer adapter, React kit, and MCP server (8 tools) are complete and tested.
- Elemental Escape: 16 levels across 4 worlds, full campaign solver verified (67/67 tests passing).
- Graveyard Dash: all 8 levels (including Gravedigger boss) are replay-verified with full frames in real headless browser (0 deaths, under par, recorded in `scripts/replay-levels.json`).
- Screenshots: refreshed and complete in `docs/screenshots/` (gameplay, mechanics, ending).
- Verification: 606/606 vitest unit/integration tests passing; conformance passing; no block logic in apps; typecheck clean.
- All production builds succeed (`@phaserkit/react`, `apps/puzzle-game`, `apps/platformer`, `playground`).
- Comprehensive final report is in `docs/REPORT.md`.
- Vercel configs are prepared in each app; nothing deployed and no git push executed per constraints.
- Future theme pack ideas preserved uncommitted in `docs/FUTURE_IDEAS.md`.

## Added 2026-11-26
- Spec 12 theme packs (`docs/themes.md`) and spec 13 object intros (`docs/intros.md`); both verified in Chrome. Kiro power `powers/phaserkit` (install from the Kiro Powers panel, local path). Spec 07–10 tasks audited; remaining open items are listed in those tasks.md files. Run a game with `npm run dev:escape`, `npm run dev:dash`, `npm run dev:example` or `npm run dev:playground`.

## Verify before claiming anything
Run the commands in item 5, open the apps in a real browser (Playwright with system Chrome; `playwright-core` is installed; `ffmpeg` at `/opt/homebrew/bin/ffmpeg`), and report exactly what you saw and what you could not verify.
