# PhaserKit: Product Overview

## Purpose
PhaserKit is a small, open-source (MIT) toolkit of premade gameplay blocks (ice, spring, fire, water, spikes, conveyors) for games built on the open-source **Phaser 4** library. A block's behavior is defined once, as data, and works unchanged in a grid puzzle game and in a physics platformer.

PhaserKit is designed to be consumed from **React web applications**. React owns the application interface and lifecycle; a Phaser game instance owns rendering, scenes, physics and real-time gameplay. React is an optional integration layer, not a dependency of the game core.

## Target users
- Primary: React web developers building games who want reusable, verified Phaser gameplay components without re-coding every hazard and surface.
- Secondary: Phaser developers who want the same block catalogue without React.
- Tertiary: coding agents (through MCP) that must build levels without inventing block behavior.

## Three-layer architecture contract
| Layer | Package / entry points | May depend on | Must not depend on |
|---|---|---|---|
| **PhaserKit Core** | `phaserkit`, `phaserkit/grid`, `phaserkit/testing`, `phaserkit/bridge` | TypeScript, zod | React, Phaser, DOM |
| **Phaser Runtime** | `phaserkit/platformer` and Phaser scene code in apps | Phaser 4, PhaserKit Core | React |
| **React Integration** | `@phaserkit/react` (separate optional package) | React, Phaser 4, PhaserKit Core/Runtime | Ownership of the game loop or authoritative gameplay state |

Rules:
- Core is framework-agnostic: no `react`, `react-dom`, `phaser`, `window`, `document`, `Math.random` or `Date.now` in core modules.
- The Phaser runtime is React-free. It creates tiles, bodies, scenes and game objects.
- React controls the application shell, menus, HUD, overlays and lifecycle. It mounts and destroys a Phaser game instance; it does not render gameplay frames.
- High-frequency gameplay state stays inside Phaser. Only meaningful snapshots and events cross into React.
- Both demonstration games are React web applications that embed a PhaserKit-powered Phaser game instance. The games are still separate, independently playable applications.

## Differentiators
1. One block definition, two interpreters (grid adapter and platformer adapter), demonstrated in two separately playable React applications.
2. A first-class React integration (`@phaserkit/react`) with typed components, hooks, lifecycle management and event/command communication — without letting React drive the game loop.
3. Two deliberately different applications prove the toolkit is reusable beyond a single genre: **Elemental Escape** (turn-based grid puzzle adventure, replaces Crypt Slide) and **Graveyard Dash** (real-time physics platformer). They share PhaserKit block definitions and semantics, not game-specific controls, level layouts, or presentation.
4. A shared v1 element interaction table (water extinguishes fire, fire melts ice) used by both games; the engine is extensible, but the initial catalogue stays intentionally small.
5. Verified blocks: every block passes a conformance suite in both adapters, and agent-authored blocks are checked before they are written to disk.
6. Lean core that stays readable (Kiroween Skeleton Crew category).

## Hackathon context
- Kiroween 2026 on Devpost, category: **Skeleton Crew** (a lean reusable foundation plus two distinct applications in two separate folders).
- Only work started on or after Oct 30, 2026 is eligible. Submission deadline: Dec 4, 2026, 2:00 PM PT. Target: submit Dec 3.
- Repo must be public, have an open-source license, and commit `/.kiro` (never gitignore it).

## Two-application demonstration contract
- `apps/puzzle-game` and `apps/platformer` are separate, playable React web applications, not two modes or scenes inside one game.
- Each app renders its application UI with React and embeds a Phaser game instance for the game world.
- Both apps consume the same registered PhaserKit block catalogue and public APIs. Neither app may reimplement block behavior.
- The same representative blocks must be shown in both games: ice, spring, fire, water, spikes, and conveyors wherever their adapter effects apply.
- The demonstration must make the difference visible: grid turns resolve discrete movement and tile changes; platformer physics resolve continuous movement, velocity, collisions, and timed tile changes.
- A shared-block comparison in the playground or demo must identify the block once and show its behavior in each adapter. Differences in presentation or physical interpretation are expected; duplicated block definitions or app-owned behavior are not.
- Each game must have its own levels, controls, win/death loop, React shell, and deployable URL.

## React integration contract
- `@phaserkit/react` is a separate package. Installing or using PhaserKit Core or the Phaser runtime must never pull React into the dependency graph.
- The integration provides a reusable game component, access to the live Phaser game and scene, typed event subscriptions, a typed command/snapshot bridge, responsive resizing, and deterministic cleanup.
- Strict Mode double-mounting must not leak a game, canvas, listener, timer or resize observer.
- React state must not mirror every frame. Snapshots are published at meaningful boundaries (turn end, status change, level start/complete, HUD interval), not per animation frame.
- React Native is not supported by this work. The integration targets React on the web only.

## Interaction scope
V1 ships with the two explicit elemental transformations: water extinguishes fire, and fire melts ice into water. Other gameplay behavior (ice sliding, springs launching, hazards, swimming, and conveyors) belongs to component effects interpreted by adapters. Electricity, switches, explosives, and other multi-cell or timed interactions are deferred until their block data and richer event semantics are designed; they are not assumed to be implemented by the current rule schema.

## Non-goals
- A full level editor (the playground is a small viewer/painter).
- Multiplayer, more than about 10 blocks, any hosted backend, any dependency on Phaser AE packs or Phaser Editor.
- Replacing Phaser's game loop, physics, or renderer with React rendering.
- Adding React to PhaserKit Core or to the React-free Phaser runtime.
- React Native or other non-web renderers.

## Success criteria
- Both games use PhaserKit only through its public API, with zero block-specific behavior code in `apps/`.
- Both games are React web applications that mount, communicate with and destroy a real Phaser instance through `@phaserkit/react`.
- Core and Phaser runtime remain React-free; `@phaserkit/react` remains optional.
- Adding a block means one data file plus automated checks (the `/add-block` workflow), with no app or React component branching on block ids.
- A 3-minute demo shows at least three shared blocks interpreted in both games, one elemental interaction, the two distinct gameplay loops, the React integration, and an agent adding a block that must pass conformance.


## v2 direction (component catalog, polished games)
- The unit of reuse is the **component** (`ComponentDef`): data + registered behaviors. Blocks remain as the tile-level projection. See `docs/GAME_DESIGN.md` (authoritative for games, art, audio, component contract).
- Three surfaces: Elemental Escape (`apps/puzzle-game`), Graveyard Dash (`apps/platformer`), Component Playground (`playground/`).
- A custom component (Charged Crystal) is registered through the public plugin API and used in both games; games never switch on component ids.
- Both games are polished indie experiences: real art (existing Kenney assets first, generated art for gaps), animation, SFX and music via the shared audio layer.

## Positioning rule (binding): PhaserKit is "drei for Phaser"
Phaser = three.js (the engine). PhaserKit = drei (premade, customizable components + defaults). Never change how people make Phaser games: no required Scene base class, no loop/config takeover; helpers take a plain `Phaser.Scene`, return real Phaser objects (sprite/body), are opt-in and piecemeal, and ship default art/audio with per-component overrides. New APIs are additive and backward compatible. Details: `docs/GAME_DESIGN.md` §0.
