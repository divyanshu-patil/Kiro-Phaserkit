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

## In flight / remaining (verify each against git before starting)
1. **Elemental Escape polish** (floor/wall variety, real exit tile, star display fix, local font, 404 fix, function-based scene config, mobile/ending screenshots, audio-start check).
2. **Graveyard Dash verification**: scripted replays proving levels 2-8 completable; exercise spring/portals/magnet/moving platforms/ghost/ice/boss in a real browser; fairness fixes. Only level 1 was replay-verified at last check.
3. **Docs + Component Playground** at `playground/` (`@phaserkit/playground`): landing, tutorials with typechecked snippets, Traditional Phaser vs PhaserKit comparison, live playground, "Customize everything" interactive page (swap sprites, customize behavior, animations), cross-genre reuse page, "Built with Kiro" section and "How Kiro was used" page, media (GIFs/webm) from the running apps, `playground/vercel.json`.
4. **README redesign** with the `beautify-github-readme` skill (installed as `beautify-github-readme`; the user wrote "beautiful-github-readme"), verified commands/links/images, **highlight Kiro** (specs, steering, hooks, MCP, agents). `LICENSE` still says `Copyright (c) 2026 <YOUR NAME>`: ask the user for the name; do not guess.
5. **Final quality pass**: `npx tsc -b`, `npx tsc -p apps/puzzle-game/tsconfig.json`, `npx tsc -p apps/platformer/tsconfig.json`, `npx vitest run` (the Elemental Escape campaign test is ~3.5 min), `npm run test:conformance`, `node scripts/verify-no-block-logic.mjs`, builds for both apps and the playground; MCP: add `list_components/describe_component/check_component` tools (listed as auto-approved in `.kiro/settings/mcp.json`; implementation may be missing: check `packages/mcp-server`).
6. **Report**: write `docs/REPORT.md` (changes + current status, honest about gaps) and copy it to the clipboard with `pbcopy < docs/REPORT.md`.
7. **Last phase (only after everything above is committed): Halloween theme pack.** One PhaserKit `theme` setting (e.g. `createSkin({ theme: 'halloween' })` / `setTheme(scene, id)`) that retargets every sprite via the skin layer; **at least 3 themes available and selectable** (e.g. `default`, `halloween`, and one more such as `frost` or `neon`); generated Halloween art (pumpkin, bats, ghosts, candles, cobwebs, etc.) via `scripts/generate-assets.ts` into `packages/phaserkit/assets/generated/`, same frame layout so components keep behavior; theme switcher in the playground and both games' settings; parity test per theme; docs page.

## Verify before claiming anything
Run the commands in item 5, open the apps in a real browser (Playwright with system Chrome; `playwright-core` is installed; `ffmpeg` at `/opt/homebrew/bin/ffmpeg`), and report exactly what you saw and what you could not verify.
