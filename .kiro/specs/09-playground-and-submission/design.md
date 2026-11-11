# Design: Playground and Submission

## Overview
The playground is a small Vite app that imports `phaserkit` (all entry points) and renders two canvases: a grid-mode preview (renders the pure `GridWorld`) and a platformer-mode preview (calls `buildLevel`). It also shows the conformance table.

## Architecture
```
playground/
  index.html
  src/main.ts          layout and wiring
  src/palette.ts       blocks from registry.list()
  src/editor.ts        paintable grid → Level JSON
  src/preview-grid.ts  GridWorld preview, step button
  src/preview-plat.ts  buildLevel preview
  src/conformance.ts   run runAll(registry) and render the table
```

## Page layout
Left: palette + editor + import/export. Center: grid preview (arrow keys) and platformer preview (arrow keys + space). Right: conformance table with green/red cells and a "Copy MCP config" button.

## CI
GitHub Actions: `npm ci`, `npm run typecheck`, `npm test`, `npm run test:conformance`, `npm run verify:reuse`, `npm run loc`.

## Demo storyboard (3:00)
| time | beat |
|---|---|
| 0:00 | Hook: "Phaser gives primitives. Every game re-codes ice and fire. Here are blocks." |
| 0:20 | Playground: drop ice in the editor; it slides in grid mode and in platformer mode |
| 0:50 | Puzzle game level 5 and platformer level 4: fire melts ice, water puts out fire (same engine) |
| 1:30 | "Zero lines of block code in either app" (show `verify:reuse` pass and README table) |
| 1:50 | Kiro agent adds a new block via MCP: first attempt fails conformance (red check), fixed, passes, appears in both games |
| 2:30 | Kiro workflow montage: specs, steering, hooks firing, property tests |
| 2:50 | Close: repo + live URLs |

## Devpost write-up outline
Problem → Solution → How it works (skeleton + two apps) → How we used Kiro (one paragraph and one concrete example each for specs, steering, hooks, MCP, custom agents, PBT) → Challenges → What's next → Links.

## Schedule (today is Nov 11, 2026; deadline Dec 4, 2:00 PM PT)
| dates | focus |
|---|---|
| Nov 11 to 14 | scaffold, specs 01 to 02, conformance skeleton |
| Nov 15 to 19 | spec 03 grid adapter, puzzle game core, spec 04 pure layer |
| Nov 20 | **Decision gate**: ice and spring agree in both adapters. If not, cut platformer to 3 blocks |
| Nov 20 to 24 | Phaser glue, platformer game, spec 06 MCP server |
| Nov 25 to 29 | playground, conformance report, skin, polish |
| Nov 30 to Dec 3 | demo video, README, blog, Devpost entry; submit Dec 3 |

## Correctness Properties
### Property 1: Repo requirements hold
_For any_ commit on the main branch, `.kiro/` SHALL exist and SHALL NOT be matched by `.gitignore`, and a LICENSE file SHALL exist.
**Validates: Requirements 3.1, 3.2**

### Property 2: Docs match the registry
_For any_ registry state, `docs/blocks.md` and `docs/conformance.md` SHALL list exactly the registered block ids.
**Validates: Requirement 2.2**

## Two-game proof sequence
The playground and submission demo must make the architecture obvious to someone seeing PhaserKit for the first time:
1. Show a registered block once in the shared catalogue.
2. Show that block in Crypt Slide, where the grid adapter resolves a discrete turn.
3. Show the same block definition in Graveyard Dash, where the platformer adapter applies a real-time physics effect.
4. Repeat with at least two other shared blocks, then show one elemental transformation.
5. End by showing that both apps are separate playable applications and both import the same `phaserkit` package public API.

Do not imply that both games share the same level files or controls. They share block definitions and semantics; their levels and gameplay loops are intentionally different.
