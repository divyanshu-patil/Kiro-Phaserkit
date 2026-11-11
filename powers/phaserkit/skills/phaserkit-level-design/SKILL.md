---
name: phaserkit-level-design
description: Design and validate levels using PhaserKit blocks. Use when asked to create or tweak a puzzle or platformer level.
---
# PhaserKit level design

1. Call `list_blocks`, then `describe_block` for each block you plan to use.
2. Draft the level in the shared JSON format (`version`, `name`, `mode`, `tiles`, `legend`, `spawn`, `goal`).
3. Call `validate_level`; fix every error.
4. For puzzle levels add a `solution` string and make sure it replays to the goal.
5. Never invent block behavior. If a block is missing, use the `/add-block` workflow.
