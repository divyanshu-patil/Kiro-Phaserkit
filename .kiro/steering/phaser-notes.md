---
inclusion: auto
name: phaser-notes
description: Phaser 4 usage notes for scenes, Arcade physics, tilemaps, input and React lifecycle integration. Use when editing files under apps/, examples/, playground/, packages/react/, or packages/phaserkit/src/platformer/.
---
# Phaser notes

- Target Phaser **4.x** from the open-source library. Do not use Phaser AE (a separate engine) or Phaser Editor.
- Verify every Phaser API against current docs before using it (Context7 MCP `resolve-library-id` then `get-library-docs`, or phaser.io docs). If unsure, say so instead of guessing.
- Prefer Arcade Physics: static groups for solid blocks, overlap zones for non-solid blocks (fire, water, spikes).
- Keep the pure resolver (`resolveEffect`) separate from glue. The glue only applies the returned `ActorDelta` to the player body.
- Never put block-specific logic in scenes. Scenes ask PhaserKit what a block does.
- Rebuild only the changed tiles when the interaction `step` returns `changes`.

## React + Phaser lifecycle
- React mounts a container element; the game is created in an effect after the container exists and destroyed in the effect cleanup. Do not construct a `Phaser.Game` during render.
- `PhaserGame` owns the game instance. Strict Mode runs mount → cleanup → mount in development; the first game must be fully destroyed before the second is created.
- Unmount during boot is valid. Guard asynchronous boot/scene callbacks with a disposed flag and remove every listener, timer, observer and canvas.
- The game loop stays in Phaser. React receives low-frequency snapshots and meaningful events through `phaserkit/bridge`; it never receives a callback per frame.
- Keyboard input for real-time games can stay in the Phaser scene for latency. Touch controls and menus live in React and send commands or held-input state over the bridge.
- Use the Phaser Scale Manager for responsive containers. Observe the container with `ResizeObserver`, call `game.scale.resize` with clamped positive dimensions, and disconnect the observer on cleanup.
- Scene-level subscriptions created by an app must be removed when the scene shuts down. The React integration only owns the game and its own listeners.
- Do not import React into `phaserkit/platformer`; do not import Phaser into PhaserKit Core entry points.
