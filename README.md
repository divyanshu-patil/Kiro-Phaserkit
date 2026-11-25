<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Kiro-PhaserKit: gameplay components for Phaser 4. Define once, use in any genre. Built with Kiro for Kiroween 2026.">
</p>

<p align="center">
  <a href="#built-with-kiro">Built with Kiro</a> ·
  <a href="#one-skeleton-two-games">Skeleton Crew</a> ·
  <a href="#see-it-running">Demo</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#why-use-it">Why</a> ·
  <a href="#use-it-in-your-game">Usage</a> ·
  <a href="#how-it-works">How it works</a>
</p>

**Kiro-PhaserKit is a component toolkit for Phaser 4, in the way drei is for three.js.** Phaser gives you the engine; PhaserKit gives you ready-made, customizable gameplay components (crates, barrels, springs, conveyors, doors, portals, fire, ice, magnets...) so you stop rewriting the same mechanics in every project.

**Play it live:** [Docs + Component Playground](https://phaserkit-docs.vercel.app) · [Elemental Escape](https://elemental-escape-flame.vercel.app) · [Graveyard Dash](https://graveyard-dash-delta.vercel.app)

> **Kiroween 2026 · Skeleton Crew.** A lean, reusable skeleton (`packages/phaserkit`) and two very different games built on it, each in its own folder: a turn-based grid puzzle (`apps/puzzle-game`) and a real-time physics platformer (`apps/platformer`). Built spec-first with Kiro; everything Kiro used is committed in [`.kiro/`](./.kiro).

## Built with Kiro

<p align="center">
  <img src="./assets/readme/kiro-workflow.svg" width="100%" alt="Kiro workflow: every feature goes from EARS requirements to a design with correctness properties to a task list to code, with steering, hooks on save, the PhaserKit MCP server, custom agents and skills as guardrails.">
</p>

### Our process

1. **Steering and specs before code.** The first commit has the 7 steering files and the first 9 specs and no package code. `product.md`, `tech.md` and `structure.md` are always in context; `block-semantics.md`, which defines what every block does, loads whenever block code is open.
2. **One spec per feature, in order.** Each of the 13 specs has three files. Requirements use EARS (*"WHEN a block definition is registered THE registry SHALL validate it…"*). The design lists correctness properties (*"For any valid BlockDef, registering it and then calling `get(id)` SHALL return a definition deeply equal to the input"*). Tasks link back to requirements.
3. **Task-sized commits.** Tasks ran one at a time and the git history follows the plan, for example `Add registry, errors, built-in blocks, property tests (tasks 3.1-3.4, 2.3)`. The core, the interaction engine, both adapters, the conformance suite and the MCP server (specs 01 to 06) all landed on the first day.
4. **Change the spec, then the code.** When we replaced the first game idea (Crypt Slide) with Elemental Escape and Graveyard Dash, the commit `spec: redesign Specs 07/08/10…` came first and the game code followed.
5. **Hooks as guardrails.** Every save re-runs the typecheck, the conformance suite or the reuse check, depending on which file changed. App code that branches on a block id is flagged right away.
6. **MCP and agents for content.** The `level-designer` agent may only use blocks from the catalog our MCP server returns, and must call `validate_level` before it saves a level. A BFS solver then proves every Elemental Escape level is solvable within par.

### Kiro features used

| Feature | In this repo | Why it mattered |
|---|---|---|
| **Specs** | 13 in [`.kiro/specs/`](./.kiro/specs) | Reviewable plan per feature: block core → adapters → MCP → games → React → themes |
| **Steering** | 7 files, all four inclusion modes: `always` (product, tech, structure), `fileMatch` (block semantics, testing), `manual` (`/add-block`), `auto` (Phaser 4 notes) | Kept behavior in data, not in apps; Phaser 4 notes load only when relevant |
| **Hooks** | 6 `PostFileSave` hooks: typecheck, conformance on core change, reuse check for apps, theme sheet parity, plus two agent hooks that verify block and component files | Regressions caught on save, not at review time |
| **MCP** | Our own `phaserkit` server with 8 tools (`list_blocks`, `check_block`, `validate_level`, `check_component`…) plus `context7` for current Phaser 4 docs | Agents check components and prove levels before writing files |
| **Custom agents** | `level-designer` (read/write + MCP), `block-reviewer` (read-only audits) | Narrow, safe roles with steering loaded as resources |
| **Skills** | `.kiro/skills/phaserkit-*`: level design, adding components, theme packs, object intros | Repeatable workflows for the most common changes |
| **Property-based testing** | fast-check tests in 12 test files, built from the designs' correctness properties | Determinism, round trips and rule validity checked across generated inputs |

<details>
<summary><b>Spec progress (tasks done / total)</b></summary>

| Spec | Tasks |
|---|---|
| block-core, interaction-engine, grid-adapter, platformer-adapter, conformance-suite, mcp-catalog-server | all done |
| platformer-game (Graveyard Dash), theme-packs, object-intros | all done |
| react-integration | 52 / 53 |
| puzzle-game (Elemental Escape) | 17 / 19 |
| component-composition | 34 / 75 |
| playground-and-submission | 6 / 23 (deploy, video and Devpost entry still open) |

</details>

Guides: [`docs/KIRO_GUIDE.md`](./docs/KIRO_GUIDE.md) (how each Kiro feature is set up here) and [`docs/GAME_DESIGN.md`](./docs/GAME_DESIGN.md) (design source of truth). Run the MCP server with `npm run mcp`.

## One skeleton, two games

| Folder | What it is | Built on |
|---|---|---|
| [`packages/phaserkit`](./packages/phaserkit) | The skeleton: component registry, grid engine, platformer runtime, default skin and audio | Pure TypeScript + Phaser 4 |
| [`apps/puzzle-game`](./apps/puzzle-game) | **Elemental Escape**: turn-based grid puzzle, 16 levels in 4 worlds | `phaserkit/grid` |
| [`apps/platformer`](./apps/platformer) | **Graveyard Dash**: real-time physics platformer, 8 levels and a boss | `phaserkit/platformer` |
| [`playground/`](./playground) | Docs site and live Component Playground | both runtimes |

Both games use the same component catalog. A hook and `npm run verify:reuse` keep component logic out of the apps, so every mechanic lives in the skeleton and the apps only add levels, UI and presentation.

## See it running

Real captures from the running apps (no mockups).

| Barrel ignition + explosion | One custom component, grid runtime | The same component, platformer runtime |
|---|---|---|
| <img src="./playground/public/media/barrel-explosion.gif" width="260" alt="Explosive barrel igniting and exploding in the playground"> | <img src="./playground/public/media/crystal-grid.gif" width="260" alt="Charged Crystal powering a plate and opening a door in the grid runtime"> | <img src="./playground/public/media/crystal-platformer.gif" width="260" alt="Charged Crystal powering a plate and opening a door in the platformer runtime"> |

| Elemental Escape (grid puzzle) | Graveyard Dash (platformer) |
|---|---|
| <img src="./docs/screenshots/elemental-fire-spread.png" width="420" alt="Elemental Escape: fire spreading along brush toward a barrel"> | <img src="./docs/screenshots/dash-gameplay.png" width="420" alt="Graveyard Dash: a lantern-carrying character on a moonlit graveyard path"> |

Two games built on the same components, and a developer playground:

- **Elemental Escape** (`apps/puzzle-game`): turn-based grid puzzle adventure, 16 levels in 4 worlds. Every level's solution is replayed and its par is checked by a BFS solver.
- **Graveyard Dash** (`apps/platformer`): real-time physics platformer, 8 levels including a boss, with enemies, checkpoints and souls.
- **Docs + Component Playground** (`playground/`): interactive documentation where you change a component's properties, behaviors and sprite live and watch real runtimes react.

## Quick start

**From npm** (core package):

```bash
npm install kiro-phaserkit phaser
```

On npm the package is called **`kiro-phaserkit`**, so import from `kiro-phaserkit/platformer`, `kiro-phaserkit/skin` and so on. Inside this repo the same package is the workspace package `phaserkit`, which is why the snippets below say `phaserkit/...`. The React integration (`@phaserkit/react`) and the MCP server are workspace-only for now.

**From this repo** (the games, the playground and every package):

```bash
pnpm install
pnpm --filter puzzle-game dev        # Elemental Escape
pnpm --filter platformer dev         # Graveyard Dash
pnpm dev:playground                  # docs + Component Playground
```

A component in your own Phaser scene (adapted from [`playground/src/snippets/hero.ts`](./playground/src/snippets/hero.ts), the typechecked original):

```ts
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

export const scene = {
  key: 'demo',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    const barrel = rt.add('explosive-barrel', 350, 240);
    rt.add('charged-crystal', 220, 240, { radius: 3 });   // the custom component
    rt.on('exploded', () => this.cameras.main.shake(200, 0.008));
    barrel.props.ignited = true;
  },
};
```

The scene is a plain Phaser scene config object; PhaserKit uses function-style APIs throughout.

## Why use it

- **One line instead of one afternoon.** `rt.add('spring', x, y)` gives you the overlap wiring, the "only when falling" launch rule, the squash animation, the sound and a `launched` event. The same goes for plates and doors, conveyors, portals, fire, ice and explosive barrels.
- **Write a mechanic once, use it in any genre.** The same `ComponentDef` runs in a turn-based grid puzzle and in a real-time Arcade platformer. The Charged Crystal in the demo below is one definition used by both games.
- **It's still plain Phaser.** There's no base `Scene` class to extend, no custom game loop and no config takeover. Every handle exposes the real `sprite` and `body`, so `crate.sprite.setTint(...)` and your own colliders just work.
- **Customize without forking.** Set per-instance properties (`{ radius: 3 }`), override sprites per component, or register your own components and behaviors through the same plugin API the built-ins use.
- **Looks and sounds finished on day one.** Default sprites, animations and sounds ship in the box, with an audio controller (volumes, mute, saved preferences). Replace any of it when your art is ready.
- **No leaks, fewer bugs.** `rt.destroy()` runs on scene shutdown and removes every sprite, body, collider, listener and tween it created. The grid engine is deterministic, with a BFS solver and a conformance suite for testing levels and behaviors.
- **Works with your stack.** There's an optional React wrapper (`<PhaserGame>`, hooks, UI kit) and an MCP server, so coding agents can list, check and write components and levels.

## Use it in your game

The most common tasks, in a few lines each. Full contract: [`docs/components.md`](./docs/components.md).

**Place and tune components.** Per-instance props override the definition's defaults.

```ts
rt.addTiles(['..........', '#####..###'], { '#': 'wall' });
const spring = rt.add('spring', 300, 300, { dir: 'U' });
rt.add('pressure-plate', 400, 300, { channel: 'A' });   // plate and door share a channel
rt.add('door', 500, 250, { channel: 'A' });
rt.setPlayer(player);                                    // plates, hazards and pickups now see your player
```

**React to what happens.** The runtime emits events; your game decides what they mean.

```ts
rt.on('exploded', () => this.cameras.main.shake(200, 0.008));
rt.on('player_damaged', ({ cause }) => this.respawn(cause));
spring.on('launched', () => this.addScore(10));         // events for one entity only
```

**Reskin without touching logic.** Override sprites per component or asset id, or use plain Phaser on the handle.

```ts
const rt = createPlatformerRuntime(this, { skin: { crate: { frame: 12 } } });
const crate = rt.add('crate', 200, 100);
crate.sprite.setTint(0xffddaa);                         // plain Phaser from here on
```

**Add your own component.** Register a plugin of behaviors and components. Built-ins use the same API.

```ts
import { createDefaultComponentRegistry } from 'phaserkit/components';

const registry = createDefaultComponentRegistry();
registry.use(myPlugin);              // { name, behaviors: BehaviorDef[], components: ComponentDef[] }
const rt = createPlatformerRuntime(this, { registry });
```

Worked example: [`charged-crystal.ts`](./packages/phaserkit/src/components/catalog/charged-crystal.ts), one file covering both genres. The playground also has nine typechecked tutorials (`pnpm dev:playground`).

## How it works

<p align="center">
  <img src="./assets/readme/how-it-works.svg" width="100%" alt="A ComponentDef is data; its behaviors are registered by kind with grid and platformer handlers; the grid adapter and the platformer adapter interpret the same definition.">
</p>

Every Phaser game re-implements the same things: a spring is an overlap callback, a "only when falling" guard and a squash tween; an explosive barrel is a fuse, a radius query, impulses and cleanup. And a grid puzzle can't reuse the platformer's version at all. PhaserKit splits that work into three layers:

1. **Components are data.** A `ComponentDef` holds identity, tags, visual (logical asset id), collision, behaviors with params, properties and events.
2. **Behaviors are registered by kind.** Each kind can have a `grid` handler, a `platformer` handler, or both, through one public contract (`registry.defineBehavior`, `registry.use(plugin)`). Built-ins use the same API as your plugins.
3. **Adapters interpret.** The grid engine (`resolveTurn`) is deterministic and pure. The platformer runtime (`createPlatformerRuntime`) creates real Arcade sprites and bodies inside your own `Phaser.Scene`.

Default sprites, animations and sounds ship in the box and are overridable per component; shared components look the same in both games (a test enforces it). PhaserKit is additive: no base `Scene` class, no custom game loop, no config takeover. Handles expose the real Phaser `sprite` and `body`.

<details>
<summary><b>Plain Phaser vs Kiro-PhaserKit, side by side</b></summary>

A launch pad. Both snippets are real files, typechecked in this repo (`playground/src/snippets/compare/`) and run side by side on the docs site.

<table>
<tr><th>Plain Phaser 4</th><th>With Kiro-PhaserKit</th></tr>
<tr><td valign="top">

```ts
const spring = body(this.add.rectangle(240, 250, 32, 12, 0x3fb68b), true);
this.physics.add.collider(crates, floor);

this.physics.add.overlap(crates, spring, (obj) => {
  const b = (obj as Phaser.GameObjects.Rectangle)
    .body as Phaser.Physics.Arcade.Body;
  if (b.velocity.y < -50) return;      // already going up
  b.setVelocityY(-3 * 190);            // power 3
  this.tweens.add({ targets: spring,
    scaleY: 0.5, yoyo: true, duration: 80 });
});
```

</td><td valign="top">

```ts
preloadDefaultAssets(this);            // in preload()
registerDefaultAnimations(this);
const rt = createPlatformerRuntime(this, {
  tileSize: 32, autoUpdate: true });

rt.add('spring', 240, 240, { dir: 'U' });
rt.add('crate', p.worldX, 60);
```

</td></tr>
</table>

What the runtime handles for you: overlap/collider wiring, the launch rule, surfaces, animation from the skin, events (`launched`, `exploded`, `plate_pressed`...), audio mapping and cleanup. The plain-Phaser versions on the docs site use plain rectangles, so they are not feature-equal to the skinned PhaserKit ones; compare mechanics, not looks. Six side-by-side cases are in the docs (barrel, plate and door, spring, conveyor, custom component, cross-genre reuse).

</details>

## Features

**Stable (implemented, tested in this repo)**
- Component registry and plugin contract: 24 shared components, 19 behavior kinds, custom components via `registry.use(plugin)` (example: the Charged Crystal, one definition used in both games).
- Deterministic grid engine with push, ice slide, conveyors, springs, magnets, portals, plates and doors, fire spread, water, freezing, explosions, lasers and mirrors, plus a BFS solver (`phaserkit/testing`).
- Platformer runtime: Arcade bodies for components, surfaces (ice, conveyor, water), explosions with radial impulse, plates, doors, portals, magnets.
- Default skin, generated element sprites, and a synthesized sound/music set (plus the bundled Kenney sounds). Audio controller with volumes, mute, persisted prefs and anti-spam.
- React integration: `<PhaserGame>` (accepts classes or scene config objects), hooks, a themeable UI kit (`@phaserkit/react/ui`).
- MCP server (8 tools: blocks, levels and components).

**Experimental / known limits**
- Graveyard Dash: all 8 levels (including the 3-phase Gravedigger boss fight) are fully replay-verified in real browser runs (0 deaths, under par) via deterministic input recordings in `scripts/replay-levels.json`.
- The platformer `launch` behavior emits `launched` every frame while a body rests on a spring (the playground filters it).

## Documentation

- Interactive docs and playground: run `pnpm dev:playground` (28 pages: quick start, architecture, component catalog, nine tutorials with typechecked code, the Plain Phaser vs PhaserKit comparison, cross-genre reuse, API reference).
- [`docs/components.md`](./docs/components.md) component and plugin contract
- [`docs/react.md`](./docs/react.md) React integration · [`docs/mcp.md`](./docs/mcp.md) MCP server · [`docs/conformance.md`](./docs/conformance.md) · [`docs/interactions.md`](./docs/interactions.md)
- [`docs/ASSETS.md`](./docs/ASSETS.md) asset inventory, licenses, generated art and audio
- [`docs/intros.md`](./docs/intros.md) object intro cards, Object Guide and level tours
- [`docs/themes.md`](./docs/themes.md) theme packs (Classic, Halloween, Frost) and the instant in-game theme switcher

## Reference

<details>
<summary><b>Architecture (package layers)</b></summary>

```text
Core (pure TypeScript, no Phaser/React)
  phaserkit             component registry, schemas, levels, grid engine, interactions
  phaserkit/grid        turn-based grid adapter (blocks + component scenes)
  phaserkit/components  ComponentDef, BehaviorDef, plugins, default registry
  phaserkit/audio       AudioMap, controller, defaults (audio/web = Web Audio player)
  phaserkit/testing     conformance suite, kinematic sim, solver
  phaserkit/bridge      typed snapshots, events, commands

Phaser runtime (Phaser 4, no React)
  phaserkit/platformer  createPlatformerRuntime, behaviors, presentation helpers
  phaserkit/grid-view   createGridView: renders and animates a grid scene
  phaserkit/skin        default skin, preloadDefaultAssets, registerDefaultAnimations

React integration (optional package)
  @phaserkit/react      <PhaserGame>, hooks, lifecycle
  @phaserkit/react/ui   shared UI kit (--pk-* theme variables)
```

React owns the app shell; Phaser owns rendering, physics and the game loop; high-frequency state never goes through React.

</details>

<details>
<summary><b>Project structure</b></summary>

```text
packages/
  phaserkit/      core + Phaser runtime (subpath exports), assets (Kenney CC0 + generated)
  react/          optional @phaserkit/react (+ ui kit)
  mcp-server/     MCP tools for coding agents
apps/
  puzzle-game/    Elemental Escape (React + Phaser, grid)
  platformer/     Graveyard Dash (React + Phaser, real-time)
playground/       docs site + Component Playground
examples/         minimal React + PhaserKit example
scripts/          asset generator, media capture, reuse check, replay tools
.kiro/            specs, steering, hooks, agents, MCP config
```

</details>

## Development and testing

```bash
pnpm install
npx tsc -b && npm run typecheck      # type checks (core, MCP, both apps, playground)
npm test                             # vitest (the Elemental Escape campaign test re-solves all levels and takes minutes)
npm run test:conformance             # conformance suite
npm run verify:reuse                 # apps must contain no component-specific logic
```

## Deployment

Three static Vite apps, one Vercel project each: the docs/playground, Elemental Escape and Graveyard Dash. Configs are in each app's `vercel.json`. Live: [docs](https://phaserkit-docs.vercel.app), [Elemental Escape](https://elemental-escape-flame.vercel.app), [Graveyard Dash](https://graveyard-dash-delta.vercel.app). Step-by-step guide: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

## Contributing

Read `.kiro/steering/` first. Add components or behaviors through the public registry contract (no component-id switches in apps), add tests next to the code, keep PhaserKit additive and backward compatible, and run the checks above. Kiro users: the `/add-block` steering workflow and the component hook (`.kiro/hooks/components-saved.json`) automate most of the checks.

## Credits and license

Art: [Kenney](https://kenney.nl) (Tiny Dungeon, Pixel Platformer, New Platformer; CC0) plus generated sprites in this repo. Halloween theme sprites: [1-Bit Graveyard Pixel Art Asset Pack](https://opengameart.org/content/1-bit-graveyard-pixel-art-asset-pack) (OpenGameArt, CC0), colorized by `scripts/generate-themes.ts`. Sounds: Kenney CC0 effects plus original synthesized audio. Details in [`docs/ASSETS.md`](./docs/ASSETS.md).

Licensed under the MIT License (see [`LICENSE`](./LICENSE)).
