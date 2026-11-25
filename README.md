<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="Kiro-PhaserKit: ready-made gameplay components for Phaser 4. One component definition runs in both a turn-based grid runtime and a real-time platformer runtime.">
</p>

<p align="center">
  <a href="#why-use-it">Why</a> ·
  <a href="#see-it-running">Demo</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#use-it-in-your-game">Usage</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#plain-phaser-vs-kiro-phaserkit">Compare</a> ·
  <a href="#built-with-kiro">Built with Kiro</a> ·
  <a href="./docs/components.md">Component guide</a>
</p>

**Kiro-PhaserKit is a component toolkit for Phaser 4, in the way drei is for three.js.** Phaser gives you the engine; PhaserKit gives you ready-made, customizable gameplay components (crates, barrels, springs, conveyors, doors, portals, fire, ice, magnets...) so you stop rewriting the same mechanics in every project.

## Why use it

- **One line instead of one afternoon.** `rt.add('spring', x, y)` gives you the overlap wiring, the "only when falling" launch rule, the squash animation, the sound and a `launched` event. The same goes for plates and doors, conveyors, portals, fire, ice and explosive barrels.
- **Write a mechanic once, use it in any genre.** The same `ComponentDef` runs in a turn-based grid puzzle and in a real-time Arcade platformer. The Charged Crystal in the demo below is one definition used by both games.
- **It's still plain Phaser.** There's no base `Scene` class to extend, no custom game loop and no config takeover. Every handle exposes the real `sprite` and `body`, so `crate.sprite.setTint(...)` and your own colliders just work.
- **Customize without forking.** Set per-instance properties (`{ radius: 3 }`), override sprites per component, or register your own components and behaviors through the same plugin API the built-ins use.
- **Looks and sounds finished on day one.** Default sprites, animations and sounds ship in the box, with an audio controller (volumes, mute, saved preferences). Replace any of it when your art is ready.
- **No leaks, fewer bugs.** `rt.destroy()` runs on scene shutdown and removes every sprite, body, collider, listener and tween it created. The grid engine is deterministic, with a BFS solver and a conformance suite for testing levels and behaviors.
- **Works with your stack.** There's an optional React wrapper (`<PhaserGame>`, hooks, UI kit) and an MCP server, so coding agents can list, check and write components and levels.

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

> Status: packages are **not published to npm yet**; use the workspace.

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

## Plain Phaser vs Kiro-PhaserKit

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
- Not deployed anywhere yet; deployment files are prepared (see below).
- The platformer `launch` behavior emits `launched` every frame while a body rests on a spring (the playground filters it).

## Built with Kiro

This project was built with [Kiro](https://kiro.dev) using its spec-driven workflow. Everything below is in [`.kiro/`](./.kiro) and committed.

| Kiro feature | What this repo uses |
|---|---|
| **Specs** | 13 specs in `.kiro/specs/` (requirements, design, tasks): block core, interaction engine, grid and platformer adapters, conformance suite, MCP server, the two games, playground, component composition, React integration, theme packs, object intros |
| **Steering** | 7 files in `.kiro/steering/`: product, tech, structure, testing, Phaser notes, block semantics, and an `/add-block` workflow |
| **Hooks** | 6 hooks: typecheck on save, conformance when core changes, block-saved verification, component-saved verification, reuse check for apps, theme sheet parity |
| **Agents** | 2 custom agents: `level-designer`, `block-reviewer` |
| **Skills** | `.kiro/skills/phaserkit-*`: level design, adding components, theme packs and object intros, loaded from the workspace |
| **MCP** | `phaserkit` server (`list_blocks`, `describe_block`, `check_block`, `write_block`, `validate_level`, `list_components`, `describe_component`, `check_component`) and `context7` in `.kiro/settings/mcp.json` |

Start with [`docs/KIRO_GUIDE.md`](./docs/KIRO_GUIDE.md) and the design source of truth, [`docs/GAME_DESIGN.md`](./docs/GAME_DESIGN.md). Run the MCP server with `npm run mcp`.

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

Three static Vite apps, one Vercel project each: the docs/playground, Elemental Escape and Graveyard Dash. Configs are in each app's `vercel.json`; nothing is deployed yet. Step-by-step guide: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

## Contributing

Read `.kiro/steering/` first. Add components or behaviors through the public registry contract (no component-id switches in apps), add tests next to the code, keep PhaserKit additive and backward compatible, and run the checks above. Kiro users: the `/add-block` steering workflow and the component hook (`.kiro/hooks/components-saved.json`) automate most of the checks.

## Credits and license

Art: [Kenney](https://kenney.nl) (Tiny Dungeon, Pixel Platformer, New Platformer; CC0) plus generated sprites in this repo. Halloween theme sprites: [1-Bit Graveyard Pixel Art Asset Pack](https://opengameart.org/content/1-bit-graveyard-pixel-art-asset-pack) (OpenGameArt, CC0), colorized by `scripts/generate-themes.ts`. Sounds: Kenney CC0 effects plus original synthesized audio. Details in [`docs/ASSETS.md`](./docs/ASSETS.md).

Licensed under the MIT License (see [`LICENSE`](./LICENSE)).
