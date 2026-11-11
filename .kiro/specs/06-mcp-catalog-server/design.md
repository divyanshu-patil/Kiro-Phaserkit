# Design: MCP Catalog Server

## Overview
A thin adapter from MCP tools to PhaserKit functions. All logic (parsing, conformance, simulation) already lives in `phaserkit`; the server only validates inputs, calls it, and formats results.

## Architecture
```
packages/mcp-server/src/
  index.ts        create server, register tools, connect stdio
  tools/list.ts   list_blocks, describe_block
  tools/level.ts  validate_level (+ optional BFS)
  tools/block.ts  check_block, write_block
  safe-write.ts   path-safe writer + index registration
```

## Components and Interfaces
| tool | input | output |
|---|---|---|
| `list_blocks` | none | `[{ id, tags, solid, element?, effects: string[] }]` |
| `describe_block` | `{ id }` | `{ def, rules, signatures: { grid, platformer } }` |
| `validate_level` | `{ level }` | `{ valid, errors[], warnings[], solutionReplay?, solvable? }` |
| `check_block` | `{ def }` | `ConformanceReport` |
| `write_block` | `{ def, overwrite? }` | `{ written: string[], report }` or tool error |

Inputs are validated with zod. Results are returned as JSON text content so every agent can read them.

## Write safety
1. Re-run `runConformance`; abort on failure.
2. Check `id` against `^[a-z][a-z0-9-]*$`.
3. Resolve the target path and assert it starts with `packages/phaserkit/src/blocks/`.
4. Write `<id>.ts` (data only, generated from a template) and add one export line to `blocks/index.ts` between marker comments.

## Error Handling
Tool errors use the MCP error result (`isError: true`) with a short message and, for conformance failures, the failing checks.

## Testing Strategy
Start the server in-process with the MCP SDK client transport in Vitest. Test each tool, plus fuzz `write_block` with hostile ids (`../x`, `a/b`, empty, very long, unicode).

Implemented in `packages/mcp-server/test/mcp.test.ts` with
`InMemoryTransport.createLinkedPair()` and the official `Client`. Writes are
tested against a temporary workspace containing the real marker layout, and the
filesystem is snapshotted before and after every rejected write.

## Implementation notes
- `safe-write.ts` resolves the target and checks `dirname(target) === blocksDir`
  in addition to the id regex, rejects the reserved id `index`, enforces the 64
  character limit, and rejects identifier collisions before touching a file.
- `blocks/index.ts` contains `phaserkit:exports`, `phaserkit:imports` and
  `phaserkit:registry` markers used for registration.
- `validate_level` returns parser codes and flat `row`/`col` (or `x`/`y`)
  positions. A failed solution is a warning, not an invalid level; bounded BFS
  runs only for grid levels without a solution and returns `unknown` at the
  200,000-state cap.
- `npm run mcp` starts the stdio server. Manual start verification: stdout is
  empty, `[phaserkit-mcp] connected on stdio` goes to stderr.

## Correctness Properties
### Property 1: Catalog matches registry
_For any_ registry state, `list_blocks` ids SHALL equal the registry's ids.
**Validates: Requirement 2.1**

### Property 2: Every listed block is describable
_For any_ id returned by `list_blocks`, `describe_block` SHALL succeed.
**Validates: Requirements 2.1, 2.2**

### Property 3: No path escape
_For any_ string id, `write_block` SHALL either reject it or write only inside `packages/phaserkit/src/blocks/`.
**Validates: Requirement 3.5**

### Property 4: Failed checks write nothing
_For any_ definition failing conformance, `write_block` SHALL leave the file system unchanged.
**Validates: Requirement 3.2**

### Property 5: Validation agrees with the parser
_For any_ level JSON, `validate_level.valid` SHALL equal whether `parseLevel` succeeds.
**Validates: Requirement 2.4**
