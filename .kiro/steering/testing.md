---
inclusion: fileMatch
fileMatchPattern: "**/*.test.ts"
---
# Testing conventions

- Vitest for unit tests, fast-check for property-based tests (PBT). Run with `npm test`.
- Each correctness property in a spec's `design.md` becomes one PBT, tagged in its title: `Feature: <spec-name>, Property <N>: <short name>`. Use at least 100 runs and print the seed on failure.
- Core, grid, and interaction tests are headless and never import Phaser.
- Deliberately broken fixture blocks must make the conformance suite **fail**; a suite that can never fail proves nothing.
- Do not mock the registry. Build a real registry in each test with `createRegistry()`.
- Keep tests deterministic: no timers, no randomness except fast-check generators.
