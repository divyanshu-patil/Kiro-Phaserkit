---
name: "phaserkit"
displayName: "Kiro-PhaserKit"
description: "Reusable, verified Phaser 4 gameplay components (drei for Phaser): list/describe/check components and blocks, validate levels, author theme packs. "
keywords: ["phaserkit", "phaser", "level design", "game components", "platformer", "puzzle", "theme pack", "halloween"]
---

# Kiro-PhaserKit power

PhaserKit is "drei for Phaser": premade gameplay components defined once as data and interpreted by a grid adapter
(turn-based puzzle) and a platformer adapter (Arcade physics). This power gives the agent the PhaserKit MCP server and the
workflows that keep agent output correct.

## MCP server: `phaserkit`
| Tool | Use |
|---|---|
| `list_blocks`, `describe_block` | Block catalogue and effect semantics. |
| `list_components`, `describe_component` | Component catalogue (category, tags, behaviours, properties). |
| `check_block`, `check_component` | Validate a draft before writing anything. |
| `validate_level` | Parse and check a level JSON (legend, spawn, goal, solution replay). |
| `write_block` | Write a checked block file (asks for approval). |

The server runs from the PhaserKit repository root (`npx tsx packages/mcp-server/src/index.ts`), so open the repo as the workspace.

## Rules for the agent
- Never invent component behaviour. Call `describe_component` / `describe_block` first.
- Games never branch on component ids; ids appear only in level data and each app's `skin.ts`.
- Themes change pixels only. Every theme sheet keeps the default frame layout (see the `phaserkit-theme-pack` skill).

## Skills
- `phaserkit-level-design`: design and validate a level.
- `phaserkit-add-component`: add a component through the plugin contract and the checks.
- `phaserkit-theme-pack`: add or tune a theme pack (for example Halloween) and wire the instant theme switch.
- `phaserkit-object-intros`: first-encounter intro cards, the Object Guide and in-world highlights.
