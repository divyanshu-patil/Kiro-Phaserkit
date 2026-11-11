# PhaserKit

**Reusable gameplay blocks for Phaser 4.**

Define a gameplay block once. Reuse its behavior across completely different games.

Ice, fire, water, electricity, spikes, springs, conveyors, portals and more — PhaserKit provides configurable, reusable gameplay mechanics with built-in behavior.

> Kiroween 2026 submission · Skeleton Crew

## Why PhaserKit?

Phaser provides the primitives: sprites, physics bodies, collisions and scenes. But developers repeatedly implement the same gameplay mechanics in every new project.

A spike hazard, moving platform or elemental interaction shouldn't need to be rebuilt from scratch every time.

**PhaserKit adds a reusable gameplay layer on top of Phaser.**

Define a block once as data, configure its properties, and reuse its behavior across different game genres.

## Project structure

```text
phaserkit/
├── packages/
│   ├── phaserkit/       # Reusable core and Phaser integration
│   │   └── assets/
│   │       └── default/ # Default starter asset library
│   └── mcp-server/      # Tools for AI coding agents
├── apps/
│   ├── puzzle-game/     # Application 1: Grid-based puzzle
│   └── platformer/      # Application 2: Physics platformer
├── playground/          # Experiment with blocks in both modes
└── .kiro/               # Specs, steering, hooks and agents
```

## Core features

- **Reusable gameplay blocks:** Define mechanics once and configure them through data.
- **Elemental interactions:** Fire, ice, water and electricity.
- **Physics mechanics:** Springs, spikes, conveyors, moving platforms and pushable objects.
- **Grid and physics modes:** Reuse the same block definitions across different gameplay environments.
- **Validated behavior:** Tests verify core mechanics and their expected interactions.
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

### 1. Puzzle Game

A grid-based game demonstrating elemental interactions, environmental hazards, switches and puzzle mechanics.

### 2. Platformer

A real-time physics platformer demonstrating movement, hazards, springs, conveyors, moving platforms and reusable interactions.

Both applications use the same PhaserKit foundation while implementing different gameplay experiences.

## Quick start

Installation and run instructions will be added once the application scaffolding and Phaser 4 integration are complete.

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