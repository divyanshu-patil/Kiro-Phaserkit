# Requirements: MCP Catalog Server

## Introduction
A local stdio MCP server that lets any coding agent (Kiro, Claude Code, Cursor) use PhaserKit safely: discover real blocks, validate levels, and add new blocks only if they pass conformance. No hosted backend and no API keys.

## Requirements

### Requirement 1: Server and transport
**User Story:** As an agent user, I want to connect PhaserKit with one config entry, so that my agent knows the real blocks.

#### Acceptance Criteria
1. THE server SHALL run over stdio using the official MCP TypeScript SDK and start with `npm run mcp`.
2. THE server SHALL write logs to stderr only, never to stdout.
3. EVERY tool name SHALL match `^[a-zA-Z][a-zA-Z0-9_]*$`, be at most 64 characters, and have a non-empty description under 10,000 characters.

### Requirement 2: Read tools
#### Acceptance Criteria
1. WHEN `list_blocks` is called THE server SHALL return every registered block's id, tags, solid flag, element and effect kinds.
2. WHEN `describe_block` is called with an id THE server SHALL return its full definition, the interaction rules involving it, and its behavior signatures from both adapters.
3. IF the id is unknown THEN THE server SHALL return a tool error listing close matches.
4. WHEN `validate_level` is called with level JSON THE server SHALL return `{ valid, errors[], warnings[] }` using `parseLevel`, with error codes and row/column positions.
5. WHEN the level mode is `grid` and a `solution` is present THE server SHALL replay it and report whether it reaches the goal.

### Requirement 3: Check and write tools
#### Acceptance Criteria
1. WHEN `check_block` is called with a draft definition THE server SHALL return the full conformance report and SHALL NOT write any file.
2. WHEN `write_block` is called THE server SHALL run conformance first and write nothing if any check fails.
3. WHEN conformance passes THE server SHALL write `packages/phaserkit/src/blocks/<id>.ts` and register it in `blocks/index.ts`.
4. THE server SHALL refuse to overwrite an existing block unless `overwrite: true` is given.
5. THE server SHALL reject ids that do not match `^[a-z][a-z0-9-]*$` so paths can never escape the blocks directory.

### Requirement 4: Kiro integration
#### Acceptance Criteria
1. THE repo SHALL include `.kiro/settings/mcp.json` configuring the server, with `autoApprove` limited to the four read-only tools and `write_block` requiring approval.
2. THE repo SHALL include the `level-designer` and `block-reviewer` custom agents that use these tools.

### Requirement 5: Stretch, solvability
#### Acceptance Criteria
1. WHERE a grid level has no `solution` THE server SHOULD run a bounded breadth-first search (max 200,000 states) over `move` and report `solvable: true | false | 'unknown'` in `validate_level`.
