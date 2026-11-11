# PhaserKit: Product Overview

## Purpose
PhaserKit is a small, open-source (MIT) toolkit of premade gameplay blocks (ice, spring, fire, water, spikes, conveyors) for games built on the open-source **Phaser 4** library. A block's behavior is defined once, as data, and works unchanged in a grid puzzle game and in a physics platformer.

## Target users
- Primary: developers using the open-source Phaser 4 library who are tired of hand-coding every hazard and surface (sprite + collision + behavior).
- Secondary: coding agents (through MCP) that must build levels without inventing block behavior.

## Differentiators
1. One block definition, two interpreters (grid adapter and platformer adapter).
2. A shared element interaction table (water extinguishes fire, fire melts ice) used by both games.
3. Verified blocks: every block passes a conformance suite in both adapters, and agent-authored blocks are checked before they are written to disk.
4. Lean core that stays readable (Kiroween Skeleton Crew category).

## Hackathon context
- Kiroween 2026 on Devpost, category: **Skeleton Crew** (a lean reusable foundation plus two distinct applications in two separate folders).
- Only work started on or after Oct 30, 2026 is eligible. Submission deadline: Dec 4, 2026, 2:00 PM PT. Target: submit Dec 3.
- Repo must be public, have an open-source license, and commit `/.kiro` (never gitignore it).

## Non-goals
A full level editor (the playground is a small viewer/painter), multiplayer, more than about 10 blocks, any hosted backend, any dependency on Phaser AE packs or Phaser Editor.

## Success criteria
- Both games use PhaserKit only through its public API, with zero block-specific behavior code in `apps/`.
- Adding a block means one data file plus automated checks (the `/add-block` workflow).
- A 3-minute demo shows the same block behaving consistently in both games, an interaction, and an agent adding a block that must pass conformance.
