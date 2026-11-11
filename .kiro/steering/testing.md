---
inclusion: fileMatch
fileMatchPattern: "**/*.test.{ts,tsx}"
---
# Testing conventions

- Vitest for unit tests, fast-check for property-based tests (PBT). Run with `npm test`.
- Each correctness property in a spec's `design.md` becomes one PBT, tagged in its title: `Feature: <spec-name>, Property <N>: <short name>`. Use at least 100 runs and print the seed on failure.
- Core, grid, bridge and interaction tests are headless and never import Phaser or React.
- Deliberately broken fixture blocks must make the conformance suite **fail**; a suite that can never fail proves nothing.
- Do not mock the registry. Build a real registry in each test with `createRegistry()`.
- Keep tests deterministic: no timers, no randomness except fast-check generators.

## React and Phaser integration tests
- React component tests use React Testing Library with a DOM environment. Assert visible UI, command calls and cleanup, not implementation details.
- Lifecycle tests must cover Strict Mode double mounting, unmount during boot, and a second mount after unmount.
- A React integration test must create a **real Phaser game instance** with a minimal scene. Do not replace `Phaser.Game` with a placeholder fake for the integration suite.
- Prefer Phaser's `HEADLESS` renderer in a DOM test environment. If the installed Phaser 4 release cannot boot that way in Vitest, use a Playwright browser test instead; do not downgrade the assertion to an illustrative mock.
- Event/command tests must prove both directions across the bridge: React command → scene handler, and scene snapshot/event → React hook.
- Cleanup tests must assert that unmount destroys the game, removes the canvas, disconnects observers and unsubscribes listeners.
- High-frequency guard: instrument snapshot publication in a test and assert that a running scene does not publish per frame. Publish only at the documented boundaries.
- App game-logic tests should target a pure session/reducer where possible (for example grid history and win/death state) so they run without Phaser. Keep one real Phaser smoke test per app for the integration path.
- React overlays and HUD must not inspect block ids. `npm run verify:reuse` scans `.tsx` files in apps, the playground and examples.
