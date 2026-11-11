# PhaserKit MCP server

A local stdio MCP server that lets coding agents discover and verify PhaserKit
blocks without inventing behavior. No hosted backend and no API keys.

## Run

```bash
npm run mcp
```

The repository already wires it in `.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "phaserkit": {
      "command": "npx",
      "args": ["tsx", "packages/mcp-server/src/index.ts"],
      "autoApprove": ["list_blocks", "describe_block", "validate_level", "check_block"]
    }
  }
}
```

`write_block` is deliberately not auto-approved. Logs go to stderr so stdout
stays a clean MCP channel.

## Tools

| tool | input | what it returns |
|---|---|---|
| `list_blocks` | none | every registered block's id, tags, solid flag, element and effect kinds |
| `describe_block` | `{ id }` | full definition, interaction rules involving the block, and both adapter signatures; unknown ids get close matches |
| `validate_level` | `{ level }` | `{ valid, errors, warnings }` with parser codes and row/column positions; replays `solution`; runs bounded BFS (`solvable: true \| false \| 'unknown'`, max 200,000 states) when a grid level has none |
| `check_block` | `{ def }` | the full conformance report, never writes |
| `write_block` | `{ def, overwrite? }` | runs conformance first; writes the data file and registers it in `blocks/index.ts` only if every check passes |

## Write safety

1. The id must match `^[a-z][a-z0-9-]*$`, be at most 64 characters, and not be
   `index`.
2. Conformance runs before any file is touched; a failed check list is returned
   as a tool error.
3. The target path is resolved and must stay inside
   `packages/phaserkit/src/blocks/`.
4. Existing blocks are refused unless `overwrite: true`.
5. Generated identifiers are checked for collisions, so ids such as `a-b` and
   `a--b` cannot both register the same TypeScript symbol.
6. `blocks/index.ts` is updated through the `phaserkit:exports`, `phaserkit:imports`,
   and `phaserkit:registry` markers.

## Agents

- `.kiro/agents/level-designer.json` uses `list_blocks`, `describe_block` and
  `validate_level` before saving a level.
- `.kiro/agents/block-reviewer.json` audits drafts with `check_block` and the
  block semantics steering file.

The server is tested end to end with the official MCP TypeScript client over an
in-memory transport, including hostile-id fuzzing and a check that a failed
conformance run leaves the filesystem unchanged.
