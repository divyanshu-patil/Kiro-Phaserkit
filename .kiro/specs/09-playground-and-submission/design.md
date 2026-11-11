# Design: Playground and Submission

## Overview
The playground is a React application that imports `phaserkit` public entries and `@phaserkit/react`. React renders the palette, editor, comparison and conformance views. Two Phaser game instances, each mounted through `<PhaserGame>`, render the grid preview and the platformer preview. Neither preview is rendered by React, and neither needs a backend.

## Architecture
```text
playground/
  index.html
  vite.config.ts                  # Vite + @vitejs/plugin-react
  src/
    main.tsx                      # React root
    App.tsx                       # page layout and editor state
    palette/Palette.tsx           # registry.list() -> block buttons
    editor/Editor.tsx             # paintable grid + import/export
    editor/level.ts               # layout <-> Level JSON + parseLevel
    preview/GridPreview.tsx       # React wrapper around <PhaserGame>
    preview/PlatformerPreview.tsx # React wrapper around <PhaserGame>
    preview/grid-scene.ts         # Phaser scene for GridWorld
    preview/platformer-scene.ts   # Phaser scene using buildLevel
    preview/bridge.ts             # typed preview snapshots/events/commands
    comparison/BlockComparison.tsx
    conformance/ConformanceTable.tsx
    skin.ts                       # block id -> preview visual (only block id mapping)
```

## Page layout
- **Left:** registry palette, paintable grid editor, import/export, selected-block details.
- **Center:** two live previews side by side, each a `<PhaserGame>` in its own responsive container. Below them: interaction step button and reset.
- **Right:** conformance table (pass/fail per check) and selected-block comparison (grid interpretation vs platformer interpretation), plus a "Copy MCP config" button.

## React responsibilities
- Own editor state: tile layout, selected block id, selected preview level, current step count and import/export errors.
- Validate imported JSON with `parseLevel` and show inline errors.
- Build a `Level` object for each preview from the same layout.
- Render the palette from `registry.list()`; never hardcode block ids outside `skin.ts`.
- Render the conformance table with `runConformance`/`runAll` in the browser.
- Send commands to previews when the layout changes or the user presses Step.
- Keep preview snapshots only for small HUD/status labels; do not mirror scene internals.

## Phaser previews
### Grid preview
- A Phaser scene receives the current `Level` and a `Registry`/rule set through a command.
- It creates a `GridWorld` with `createWorld`, renders cells using the preview skin, and accepts `move` and `step` commands.
- `move` calls `move(world, dir, ctx)`; `step` applies the interaction step and republishes the world/change event.
- On layout reload, it disposes old display objects and creates a fresh world.

### Platformer preview
- A Phaser scene calls `buildLevel` with the shared level and a preview skin, then runs Arcade Physics.
- It accepts reload/reset commands and forwards `died`, `level_complete` and `tiles_changed` to React.
- It needs no app-specific block branches.

Both previews are separate game instances. `<PhaserGame>` handles creation, Strict Mode cleanup, resizing and destruction. Preview scenes remove their listeners on shutdown.

## Shared comparison
- Select one registered block from the palette.
- Show its full `BlockDef`, its conformance checks, and its grid/platformer behavior signatures from `phaserkit/testing`.
- Show the grid meaning and platformer meaning side by side, using the shared semantics table and the previews for live evidence.
- The comparison is generated from data and signatures; it must not contain a per-block `switch` in React.

## Import, export and validation
- Export the editor layout as a `Level` JSON object with `mode: 'grid'` or `'platformer'` as appropriate.
- Import: parse JSON, call `parseLevel`, report row/column errors inline.
- A valid import updates both previews through the typed bridge.
- A shared test layout must remain loadable by both adapters even though it need not be winnable in both modes.

## Lifecycle and performance
1. React creates the page state and two bridges.
2. Each `<PhaserGame>` creates its own Phaser game and scene.
3. Editor changes send commands; previews publish low-frequency snapshots/events.
4. Strict Mode may mount, clean up and mount each game twice; only the second instance remains.
5. Unmount/dispose destroys both games, canvases, scene listeners and bridge subscriptions.
6. No React state is updated per animation frame; the Step button is explicit, and platformer snapshots are throttled.

## CI
GitHub Actions runs:
```text
pnpm install --frozen-lockfile
npm run typecheck
npm test
npm run test:conformance
npm run verify:reuse
npm run loc
npm run build -w apps/puzzle-game
npm run build -w apps/platformer
npm run build -w playground
npm run build -w examples/react-example
```
A boundary check fails if `packages/phaserkit/src/**` imports React or if `packages/react` imports PhaserKit internals.

## Demo storyboard (3:00)
| time | beat |
|---|---|
| 0:00 | Hook: "Phaser gives primitives. React gives the app shell. Every game still re-codes ice and fire. Here are blocks." |
| 0:20 | Playground: drop ice in the React editor; the grid preview slides and the platformer preview shows momentum. |
| 0:50 | Puzzle game level 5 and platformer level 4: fire melts ice, water puts out fire (same engine), with React overlays/HUD. |
| 1:30 | "Zero lines of block code in either app" (show `verify:reuse` pass and README table) plus the React/Phaser layer diagram. |
| 1:50 | Kiro agent adds a new block via MCP: first attempt fails conformance (red check), fixed, passes, appears in both previews/games. |
| 2:30 | Kiro workflow montage: specs, steering, hooks, property tests, React integration tests. |
| 2:50 | Close: repo + live URLs. |

## Devpost write-up outline
Problem → Solution → Three-layer architecture (core, Phaser runtime, React) → How it works (skeleton + two React games) → How we used Kiro (one paragraph and one concrete example each for specs, steering, hooks, MCP, custom agents, PBT) → Challenges → What's next → Links.

## Schedule (today is Nov 11, 2026; deadline Dec 4, 2:00 PM PT)
| dates | focus |
|---|---|
| Nov 11 to 14 | architecture update, React integration spec, scaffold |
| Nov 15 to 19 | React integration package, bridge, tests, example app |
| Nov 20 to 24 | Crypt Slide (grid game) with React shell and Phaser world |
| Nov 25 to 28 | Graveyard Dash (platformer) with React shell and Phaser world |
| Nov 29 to Dec 1 | playground, conformance report, docs, polish |
| Dec 2 to 3 | demo video, README, blog, Devpost entry; submit Dec 3 |

## Correctness Properties
### Property 1: Repo requirements hold
_For any_ commit on the main branch, `.kiro/` SHALL exist and SHALL NOT be matched by `.gitignore`, and a LICENSE file SHALL exist.
**Validates: Requirements 3.1, 3.2**

### Property 2: Docs match the registry
_For any_ registry state, `docs/blocks.md` and `docs/conformance.md` SHALL list exactly the registered block ids.
**Validates: Requirement 2.2**

### Property 3: Previews use public APIs
_For any_ playground source file, imports SHALL use public PhaserKit entries and `@phaserkit/react`; block ids SHALL appear only in `skin.ts`.
**Validates: Requirements 1.2, 1.9, 3.5**

### Property 4: Playground stays static and low-frequency
_For any_ playground build, no backend/API key SHALL be required, and React SHALL not be updated per animation frame.
**Validates: Requirements 1.5, 1.7, 1.8**

## Two-game proof sequence
The playground and submission demo must make the architecture obvious to someone seeing PhaserKit for the first time:
1. Show a registered block once in the shared catalogue.
2. Show that block in Crypt Slide, where React renders the shell/HUD and the grid adapter resolves a discrete turn in Phaser.
3. Show the same block definition in Graveyard Dash, where React renders the shell/HUD and the platformer adapter applies a real-time physics effect in Phaser.
4. Repeat with at least two other shared blocks, then show one elemental transformation.
5. End by showing that both apps are separate React applications, both mount Phaser through the same `@phaserkit/react` package, and both import the same `phaserkit` public API.

Do not imply that both games share the same level files or controls. They share block definitions and semantics; their levels and gameplay loops are intentionally different.
