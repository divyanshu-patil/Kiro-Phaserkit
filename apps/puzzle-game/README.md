# Crypt Slide (Application 1)

**Crypt Slide** is a turn-based grid puzzle web application built with **React 19** and **Phaser 4**, powered by the **PhaserKit** toolkit.

---

## Architecture & Split of Responsibilities

```text
React Shell (UI)         App.tsx, Menu.tsx, Hud.tsx, Overlays.tsx, TouchControls.tsx
        ▲                                                │
        │ [CryptSnapshot, CryptEvent]                   │ [CryptCommand]
        ▼                                                ▼
GameBridge<S,E,C>        phaserkit/bridge (synchronous, typed, decoupled)
        ▲                                                │
        │ [publish / emit]                              │ [onCommand]
        ▼                                                ▼
Phaser Runtime           CryptScene.ts (renders tiles with skin.ts, delegates turns)
        │
        ▼
Grid Adapter             phaserkit/grid (pure move, push, undo, createWorld)
        │
        ▼
PhaserKit Core           Block registry, level parser, interaction rules engine
```

- **React owns**: application UI, menus, level select, HUD (level name, moves, hints), modal overlays (win, death, error), keyboard listeners, and component lifecycle via `<PhaserGame>`.
- **Phaser owns**: canvas rendering, grid drawing with procedural styles from `skin.ts`, tile change animations, and authoritative world state.
- **PhaserKit Core & Grid Adapter**: owns turn resolution, collision passability, undo history, and interaction rule transformations.
- **Bridge**: exchanges typed snapshots, events, and commands between React and Phaser with zero direct framework coupling.

---

## Cross-Game Block Reuse Proof

Crypt Slide uses the shared PhaserKit block registry without maintaining puzzle-specific block definitions:

| Block ID | Effect | Grid Interpretation (Crypt Slide) | Platformer Counterpart (Graveyard Dash) |
|---|---|---|---|
| `ice` | `slide` | Keeps ghost sliding in the entry direction until hitting a non-slide cell or obstacle. | Reduces horizontal friction, giving slippery movement. |
| `spring` | `launch` | Displaces the ghost upward by up to 4 tiles immediately upon stepping onto the tile. | Applies vertical velocity impulse launching player upward into the air. |
| `spikes` | `hazard` | Instant defeat upon entering the cell; recorded in death snapshot. | Fatal collision triggering player death and respawn. |
| `conveyor-right` / `conveyor-left` | `conveyor` | Pushes the ghost laterally by 1 cell in the indicated direction per turn. | Applies continuous lateral surface velocity carrying the player. |
| `fire` | `hazard` (`element: fire`) | Defeats the ghost if entered; acts as trigger to melt adjacent ice into water. | Deadly flame hazard; triggers melting of ice blocks. |
| `water` | `swim` (`element: water`) | Safe traversable fluid; acts as trigger to extinguish adjacent fire. | Viscous fluid providing buoyancy; extinguishes flames. |

---

## Shipped Levels & Solutions

All five levels are validated at startup with `parseLevel`:

1. **Level 1 — Frozen Tomb** (`01-ice.json`)
   - *Mechanic*: Introduces slick ice sliding.
   - *Solution*: `RRR` (3 turns)
2. **Level 2 — Spectral Vault** (`02-spring.json`)
   - *Mechanic*: Introduces spectral spring vertical launch.
   - *Solution*: `DDDRRRDDD` (9 turns)
3. **Level 3 — Phantom Current** (`03-conveyor-spikes.json`)
   - *Mechanic*: Introduces fatal spikes and phantom conveyor bypassing.
   - *Solution*: `UURUR` (5 turns)
4. **Level 4 — Purifying Spring** (`04-fire-water.json`)
   - *Mechanic*: Introduces hellfire hazard and holy water safe traversal.
   - *Solution*: `UURRRR` (6 turns)
5. **Level 5 — Alchemical Crypt** (`05-melt.json`)
   - *Mechanic*: Fire melts adjacent ice into water, which then extinguishes adjacent fire to open the exit path.
   - *Solution*: `RRUURR` (6 turns)

---

## Controls

- **Keyboard**:
  - `Arrow Keys` or `WASD`: Move Ghost (Up, Down, Left, Right)
  - `Z`: Undo previous move
  - `R`: Restart current level
- **On-Screen Touch**:
  - D-Pad buttons: directional moves
  - `Undo (Z)`: restores previous world state
  - `Reset (R)`: resets level state and move count
  - `Levels (📜)`: level select modal dialog

---

## Assets & Visuals Attribution

- **Procedural Graphics**: All tile rendering, highlights, grid outlines, and change particles are procedurally drawn at runtime using Phaser 4 `Graphics` primitives and mathematical geometric calculations.
- **Glyphs & Emoji**: All iconography (ghost, exit door, blocks) uses standard system Unicode glyphs/emojis (CC0 / Public Domain), requiring zero external binary asset downloads or network requests.

---

## Static Build & Deployment

Crypt Slide builds into an entirely static client-side bundle with no backend dependencies:

```bash
# Build standalone production static bundle
pnpm --filter puzzle-game build

# Preview production build locally
pnpm --filter puzzle-game preview
```

The output in `dist/` is ready for zero-config hosting on GitHub Pages, Vercel, Netlify, or any static web server (e.g. `https://phaserkit-crypt-slide.web.app` or local preview).
