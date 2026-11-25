# PhaserKit: Project Structure

## Repository tree

```text
phaserkit/
├── .kiro/                    # specs, steering, hooks, agents, MCP config (committed!)
├── LICENSE  README.md  package.json  pnpm-workspace.yaml
├── packages/
│   ├── phaserkit/            # Core + Phaser runtime (package name: phaserkit)
│   │   ├── assets/
│   │   │   └── default/      # optional CC0 starter asset library
│   │   └── src/
│   │       ├── core/         # schemas, registry, level parser, errors (pure)
│   │       ├── effects/      # effect vocabulary + pure resolvers (pure)
│   │       ├── blocks/       # one data file per block + index.ts (pure data)
│   │       ├── interactions/ # element rules + step/settle (pure)
│   │       ├── grid/         # grid adapter (pure)
│   │       ├── platformer/   # pure resolver + Phaser 4 glue (runtime subpath)
│   │       ├── components/   # ComponentDef, registry, shared catalog, plugin contract (pure)
│   │       ├── audio/        # AudioMap, controller, persisted prefs (pure); web.ts is browser-only
│   │       ├── bridge/       # framework-agnostic typed command/event/snapshot bridge (pure)
│   │       └── testing/      # conformance suite + kinematic sim (pure, subpath export)
│   ├── react/                # Optional React integration (package name: @phaserkit/react)
│   │   └── src/
│   │       ├── PhaserGame.tsx      # mount/unmount, game lifecycle, responsive container
│   │       ├── context.tsx         # game handle context + usePhaserGame
│   │       ├── hooks.ts            # snapshots, game events, scene events
│   │       ├── normalize-config.ts # parent/scale/config handling
│   │       └── types.ts            # public generic types
│   └── mcp-server/           # PhaserKit MCP server (stdio)
├── apps/
│   ├── puzzle-game/          # APPLICATION 1: Elemental Escape (React + Phaser)
│   │   └── src/
│   │       ├── main.tsx      # React root
│   │       ├── App.tsx       # menus, level select, HUD, overlays
│   │       ├── game/         # Phaser scene, session, bridge, config
│   │       ├── levels/       # five grid levels with solutions
│   │       └── skin.ts       # block id -> visual mapping (presentation only)
│   └── platformer/           # APPLICATION 2: Graveyard Dash (React + Phaser)
│       └── src/
│           ├── main.tsx      # React root
│           ├── App.tsx       # menus, HUD, overlays, touch controls
│           ├── game/         # Phaser scene, bridge, config
│           ├── levels/       # four platformer levels
│           └── skin.ts       # block id -> visual mapping (presentation only)
├── examples/
│   └── react-example/        # Minimal working React + PhaserKit integration example
├── playground/               # React playground, two embedded Phaser previews
├── scripts/                  # verify-no-block-logic.mjs, loc.mjs
├── powers/phaserkit/         # optional Kiro Power packaging (stretch)
└── docs/
```

## Layer boundaries

| Layer | Public entry points | Allowed imports | Forbidden imports |
|---|---|---|---|
| Core | `phaserkit`, `phaserkit/grid`, `phaserkit/testing`, `phaserkit/bridge` | TypeScript, zod, other pure core modules | `phaser`, `react`, `react-dom`, DOM APIs, app code |
| Phaser runtime | `phaserkit/platformer` | `phaser`, PhaserKit Core | `react`, `react-dom`, app code |
| React integration | `@phaserkit/react` | `react`, `react-dom`, `phaser`, PhaserKit public entries | PhaserKit internals, app code, React Native |
| Applications | app-local modules | All public PhaserKit entries, `@phaserkit/react`, Phaser, React | PhaserKit deep imports (`phaserkit/src/...`) |

- `phaserkit` and `@phaserkit/react` are separate installable packages. React must never become a dependency of the core or the Phaser runtime.
- `phaserkit/bridge` is deliberately framework-agnostic. It contains no React, Phaser or DOM code, so Phaser scenes can publish snapshots and receive commands without importing the React package.
- `phaserkit/platformer` is the Phaser runtime entry. Importing it loads Phaser glue; pure consumers use `phaserkit`, `phaserkit/grid`, or `phaserkit/testing` instead.
- Apps import **only** from the public entry points above. Deep imports are forbidden.

## Conventions
- Block ids are lowercase kebab-case (`conveyor-right`). One file per block in `src/blocks/<id>.ts`, exported from `blocks/index.ts`.
- Subpath exports: `phaserkit`, `phaserkit/grid`, `phaserkit/platformer`, `phaserkit/testing`, `phaserkit/bridge`.
- Apps never compare against block ids in code. Block ids appear only in level JSON and in each app's `skin.ts` (visual mapping). React components, hooks, overlays and HUD code must not branch on block ids.
- React owns the application shell and lifecycle. Phaser scenes own the game world, its rendering, and all per-frame or per-turn gameplay state.
- Communication uses the typed bridge: React sends commands; Phaser publishes low-frequency snapshots and meaningful events.
- Tests sit next to code as `*.test.ts` or `*.test.tsx`. Conformance and shared simulation tests live under `packages/phaserkit/src/testing/`.
- `apps/*`, `playground/` and `examples/*` are scanned by `npm run verify:reuse`; `skin.ts` is the only permitted block-id mapping location.

## v2 additions
- `phaserkit/components` and `phaserkit/audio` are new public subpaths. Games read component ids only in level data and `skin.ts`.
- Generated art lives in `packages/phaserkit/assets/generated/` (with `scripts/generate-assets.ts`); Kenney assets stay untouched in `assets/default/`.
- Design source of truth: `docs/GAME_DESIGN.md`; asset audit: `docs/ASSETS.md`; screenshots: `docs/screenshots/`.

## v3 additions (specs 12 and 13)
- Theme packs: `packages/phaserkit/assets/themes/<theme>/<sheet>.png` (generated by `scripts/generate-themes.ts`, same size and frame layout as the defaults), downloaded CC0 art unmodified in `packages/phaserkit/assets/third-party/<pack>/` with `LICENSE.md`. `phaserkit/skin` exports `kitThemes`, `applyTheme`; `@phaserkit/react/ui` exports `ThemeSwitcher`, `useKitTheme`. Themes change pixels only; never branch on a theme id in gameplay code.
- Object intros: `phaserkit/intros` (pure cards + `planIntros`), `highlightSprites` (grid-view and platformer entries), `IntroCard`/`ObjectGuide`/`useSeenIntros` in `@phaserkit/react/ui`. Game-specific cards live in each app's `skin.ts`; levels list new objects in `meta.introduces`.
- Kiro power: `powers/phaserkit/` (`POWER.md`, `plugin.json`, `mcp.json`, `skills/`). Install it from the Kiro Powers panel with a local path.
