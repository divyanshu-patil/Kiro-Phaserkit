---
inclusion: auto
name: phaser-notes
description: Phaser 4 usage notes for scenes, Arcade physics, tilemaps and input. Use when editing files under apps/ or packages/phaserkit/src/platformer/.
---
# Phaser notes

- Target Phaser **4.x** from the open-source library. Do not use Phaser AE (a separate engine) or Phaser Editor.
- Verify every Phaser API against current docs before using it (Context7 MCP `resolve-library-id` then `get-library-docs`, or phaser.io docs). If unsure, say so instead of guessing.
- Prefer Arcade Physics: static groups for solid blocks, overlap zones for non-solid blocks (fire, water, spikes).
- Keep the pure resolver (`resolveEffect`) separate from glue. The glue only applies the returned `ActorDelta` to the player body.
- Never put block-specific logic in scenes. Scenes ask PhaserKit what a block does.
- Rebuild only the changed tiles when the interaction `step` returns `changes`.
