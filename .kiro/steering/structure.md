# PhaserKit: Project Structure

```
phaserkit/
├── .kiro/                    # specs, steering, hooks, agents, MCP config (committed!)
├── LICENSE  README.md  package.json
├── packages/
│   ├── phaserkit/             # THE SKELETON: the reusable core (package name: phaserkit)
│   │   └── src/
│   │       ├── core/         # schemas, registry, level parser, errors
│   │       ├── effects/      # effect vocabulary + pure resolvers
│   │       ├── blocks/       # one data file per block + index.ts
│   │       ├── interactions/ # element rules + step/settle
│   │       ├── grid/         # grid adapter (pure)
│   │       ├── platformer/   # pure resolver + phaser-glue.ts
│   │       └── testing/      # conformance suite + kinematic sim (subpath export)
│   └── mcp-server/           # PhaserKit MCP server (stdio)
├── apps/
│   ├── puzzle-game/          # APPLICATION 1 (grid puzzle)
│   └── platformer/           # APPLICATION 2 (physics platformer)
├── playground/               # hosted block playground (the working-app URL)
├── scripts/                  # verify-no-block-logic.mjs, loc.mjs
├── powers/phaserkit/          # optional Kiro Power packaging (stretch)
└── docs/
```

## Conventions
- Block ids are lowercase kebab-case (`conveyor-right`). One file per block in `src/blocks/<id>.ts`, exported from `blocks/index.ts`.
- Subpath exports: `phaserkit`, `phaserkit/grid`, `phaserkit/platformer`, `phaserkit/testing`.
- Apps import **only** from those public entry points. Deep imports (`phaserkit/src/...`) are forbidden.
- Apps never compare against block ids in code. Block ids appear only in level JSON and in each app's `skin.ts` (visual mapping).
- Tests sit next to the code as `*.test.ts`; conformance tests live in `packages/phaserkit/test/conformance/`.
