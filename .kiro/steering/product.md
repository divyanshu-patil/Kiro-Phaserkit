# PhaserKit: Product Overview

## Purpose
PhaserKit is a small, open-source (MIT) toolkit of premade gameplay blocks (ice, spring, fire, water, spikes, conveyors) for games built on the open-source **Phaser 4** library. A block's behavior is defined once, as data, and works unchanged in a grid puzzle game and in a physics platformer.

## Target users
- Primary: developers using the open-source Phaser 4 library who are tired of hand-coding every hazard and surface (sprite + collision + behavior).
- Secondary: coding agents (through MCP) that must build levels without inventing block behavior.

## Differentiators
1. One block definition, two interpreters (grid adapter and platformer adapter), demonstrated in two separately playable games.
2. Two deliberately different applications prove the toolkit is reusable beyond a single genre: **Crypt Slide** (turn-based grid puzzle) and **Graveyard Dash** (real-time physics platformer). They share PhaserKit block definitions and semantics, not game-specific controls, level layouts, or presentation.
2. A shared v1 element interaction table (water extinguishes fire, fire melts ice) used by both games; the engine is extensible, but the initial catalogue stays intentionally small.
3. Verified blocks: every block passes a conformance suite in both adapters, and agent-authored blocks are checked before they are written to disk.
4. Lean core that stays readable (Kiroween Skeleton Crew category).

## Hackathon context
- Kiroween 2026 on Devpost, category: **Skeleton Crew** (a lean reusable foundation plus two distinct applications in two separate folders).
- Only work started on or after Oct 30, 2026 is eligible. Submission deadline: Dec 4, 2026, 2:00 PM PT. Target: submit Dec 3.
- Repo must be public, have an open-source license, and commit `/.kiro` (never gitignore it).

## Two-application demonstration contract
- `apps/puzzle-game` and `apps/platformer` are separate, playable applications, not two modes or scenes inside one game.
- Both apps consume the same registered PhaserKit block catalogue and public APIs. Neither app may reimplement block behavior.
- The same representative blocks must be shown in both games: ice, spring, fire, water, spikes, and conveyors wherever their adapter effects apply.
- The demonstration must make the difference visible: grid turns resolve discrete movement and tile changes; platformer physics resolve continuous movement, velocity, collisions, and timed tile changes.
- A shared-block comparison in the playground or demo must identify the block once and show its behavior in each adapter. Differences in presentation or physical interpretation are expected; duplicated block definitions or app-owned behavior are not.
- Each game must have its own levels, controls, win/death loop, and deployable URL.

## Interaction scope
V1 ships with the two explicit elemental transformations: water extinguishes fire, and fire melts ice into water. Other gameplay behavior (ice sliding, springs launching, hazards, swimming, and conveyors) belongs to component effects interpreted by adapters. Electricity, switches, explosives, and other multi-cell or timed interactions are deferred until their block data and richer event semantics are designed; they are not assumed to be implemented by the current rule schema.

## Non-goals
A full level editor (the playground is a small viewer/painter), multiplayer, more than about 10 blocks, any hosted backend, any dependency on Phaser AE packs or Phaser Editor.

## Success criteria
- Both games use PhaserKit only through its public API, with zero block-specific behavior code in `apps/`.
- Adding a block means one data file plus automated checks (the `/add-block` workflow).
- A 3-minute demo shows at least three shared blocks interpreted in both games, one elemental interaction, the two distinct gameplay loops, and an agent adding a block that must pass conformance.
