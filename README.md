# PhaserKit

**Reusable gameplay blocks for Phaser 4.**

Define a gameplay block once. Reuse its behavior across completely different games.

Ice, fire, water, spikes, springs, walls and conveyors — PhaserKit provides configurable, reusable gameplay mechanics with built-in behavior.

> Kiroween 2026 submission · Skeleton Crew

## Why PhaserKit?

Phaser provides the primitives: sprites, physics bodies, collisions and scenes. But developers repeatedly implement the same gameplay mechanics in every new project.

A spike hazard, moving platform or elemental interaction shouldn't need to be rebuilt from scratch every time.

**PhaserKit adds a reusable gameplay layer on top of Phaser.**

Define a block once as data, configure its properties, and reuse its behavior across different game genres.

It is built for React web applications: React owns the app shell and lifecycle, while a real Phaser game instance owns rendering, physics and gameplay. React is optional — the core and Phaser runtime stay framework-agnostic.

## Architecture

```text
PhaserKit Core          framework-agnostic TypeScript (no React, no Phaser)
  phaserkit             schemas, registry, levels, interactions
  phaserkit/grid        turn-based grid adapter
  phaserkit/testing     conformance suite and simulators
  phaserkit/bridge      typed snapshots, events and commands

Phaser Runtime          Phaser 4 only (no React)
  phaserkit/platformer  effect resolver, interaction ticker, buildLevel

React Integration       optional package
  @phaserkit/react      <PhaserGame>, hooks, lifecycle, responsive containers
```

Games and the playground consume the public entry points. Block behavior lives in the adapters, never in React components or app code.

## Project structure

```text
phaserkit/
├── packages/
│   ├── phaserkit/       # Core and Phaser runtime (public subpath exports)
│   │   └── assets/
│   │       └── default/ # Default starter asset library
│   ├── react/           # Optional @phaserkit/react integration
│   └── mcp-server/      # Tools for AI coding agents
├── apps/
│   ├── puzzle-game/     # Crypt Slide: React + Phaser grid puzzle
│   └── platformer/      # Graveyard Dash: React + Phaser platformer
├── examples/
│   └── react-example/   # Minimal working React + PhaserKit example
├── playground/          # React playground with two Phaser previews
└── .kiro/               # Specs, steering, hooks and agents
```

## Core features

- **Reusable gameplay blocks:** Define mechanics once and configure them through data.
- **Elemental interactions:** Water extinguishes fire; fire melts ice into water.
- **Physics and hazard effects:** Ice, springs, spikes, fire, water, walls and conveyors.
- **Grid and platformer modes:** Reuse the same block definitions across turn-based and real-time gameplay.
- **Verified behavior:** A conformance suite checks every block in both adapters before it is accepted.
- **React integration:** Mount, communicate with and destroy a real Phaser game through typed hooks and a framework-agnostic bridge.
- **Agent integration:** An MCP server allows compatible coding agents to discover blocks, validate levels and work with verified mechanics.

## Default asset library

PhaserKit includes a starter collection of CC0 game assets, organized for reuse.

Included asset packs:

- Kenney New Platformer Pack
- Kenney Pixel Platformer
- Kenney Tiny Dungeon
- Kenney Pixel Platformer Blocks

The asset library includes characters, enemies, backgrounds, tilesets, individual sprites, audio and source metadata.

Assets are stored separately from the core mechanics, allowing developers to use their own artwork without depending on the default pack.

See `packages/phaserkit/assets/default/` for the asset collection and `ASSET_MANIFEST.json` for the inventory.

## Applications

Both applications are separate React web apps. React renders menus, HUDs and overlays; Phaser renders and runs the game world.

### 1. Crypt Slide

A turn-based grid puzzle demonstrating elemental interactions, environmental hazards and reusable block effects. The grid adapter resolves each turn inside a Phaser scene.

### 2. Graveyard Dash

A real-time physics platformer demonstrating movement, hazards, springs and conveyors through Arcade Physics. The platformer adapter applies the same block definitions in real time.

Both applications mount their Phaser game through `@phaserkit/react` and import the same PhaserKit block catalogue. They intentionally use different levels, controls and gameplay loops.

## Quick start

```bash
pnpm install
npm test
npm run typecheck
npm run dev -w apps/puzzle-game
npm run dev -w apps/platformer
npm run dev -w playground
npm run dev -w examples/react-example
```

The app scaffolds are implemented in Specs 07–09. The React integration itself is specified in Spec 11.

## Credits and licensing

The default starter assets are sourced from the following creators:

- [Kenney](https://kenney.nl/) — New Platformer Pack, Pixel Platformer and Tiny Dungeon.
- [Pixel Platformer Blocks](https://kenney-assets.itch.io/pixel-platformer-blocks).

The supplied asset packs identify their artwork as **CC0 1.0**. This permits use, modification and redistribution, including commercial use.

Original license notices are preserved in `packages/phaserkit/assets/default/licenses/`.

Artwork remains credited to its original creators. PhaserKit does not claim ownership of third-party assets.

## Built with

- TypeScript
- Phaser 4
- Zod
- Vitest
- fast-check
- MCP (Model Context Protocol)

---

**PhaserKit — Build gameplay once. Reuse it everywhere.**