# Kiro IDE guide for PhaserKit

Checked against the Kiro docs (IDE 1.x) on Nov 11, 2026. Items I could not confirm are listed at the end.

## 1. Getting started
1. Create a repo named `phaserkit`. Copy everything in this folder into it (keep the dot-folder `.kiro/`).
2. Open the folder in Kiro IDE. In the Kiro panel you should see 9 specs, 7 steering files, 4 hooks and 2 custom agents.
3. Work the specs in order, `01` to `09`. For each spec: open `requirements.md` (optionally run **Analyze Requirements**), open `design.md` (use **Refine** if you change requirements), then run `tasks.md` one task at a time. "Run all" lets Kiro run independent tasks in parallel waves.
4. Treat these files as strong drafts: Kiro normally generates them through its own gated flow, so read them, edit them, and let Kiro refine.

## 2. Features: what they are and when to use them

| Feature | Where it lives | What it is | Use it for (PhaserKit) |
|---|---|---|---|
| **Specs** | `.kiro/specs/<name>/` | Three files per feature: `requirements.md` (user stories + EARS: WHEN... THE SYSTEM SHALL...), `design.md` (architecture, interfaces, correctness properties), `tasks.md` (checkbox plan linked to requirements). | Every package/app. Gives structure and a reviewable plan; the judges' "spec-driven development" evidence. |
| **Spec workflows** | "Let's build" screen / chat | Requirements-First, Design-First, **Quick Spec** (no approval gates), **Plan**, **Bug Fix**. | Quick Spec for small features; Bug Fix spec when something breaks after a spec is done. |
| **Correctness (property-based testing)** | `design.md` "Correctness Properties" | Properties of the form "For any X, Y SHALL hold" that become property tests (IDE only). | Solver-style guarantees: determinism, round trips, no path escape. We use fast-check. |
| **Steering** | `.kiro/steering/*.md` | Persistent project context. Foundation files `product.md`, `tech.md`, `structure.md` are always included. Front matter changes inclusion: `always`, `fileMatch` (by glob), `manual` (use `#name` or `/name` in chat), `auto` (matched by description). | Block rules (`fileMatch` on block files), test conventions, the `/add-block` checklist (`manual`), Phaser notes (`auto`). |
| **Hooks** | `.kiro/hooks/*.json` | Event-triggered actions: run a shell **command**, or inject an **agent** prompt. Triggers include PostFileSave, PostToolUse, Stop, etc. | Run conformance after core changes, typecheck on save, verify apps stay block-logic-free, and an agent checklist when a block file is saved. |
| **MCP** | `.kiro/settings/mcp.json` | Connects the agent to tools/servers over the Model Context Protocol. | Our own `phaserkit` server (list blocks, validate levels, check/write blocks) and Context7 for current Phaser docs. |
| **Custom agents** | `.kiro/agents/*.json` | Specialized agents with their own prompt, tools, resources. | `level-designer` (designs/validates levels via MCP) and `block-reviewer` (read-only audits). |
| **Powers** | directory with `plugin.json`, `skills/`, optional `mcp.json` | Installable bundles of MCP tools + knowledge that activate on keywords. | Stretch: package `powers/phaserkit` so others can install PhaserKit's tools in Kiro. |
| **Agent Skills** | `skills/<name>/SKILL.md` | Portable instruction packages for specific tasks. | `phaserkit-level-design`, bundled inside the Power. |
| **Permissions** | `permissions.yaml` (capability rules: allow/ask/deny) | Fine-grained control of what the agent may do on top of Autopilot/Supervised. | Deny dangerous shell patterns while allowing `npm *`. |
| **Memory, compaction, checkpoints, `.kiroignore`** | built in | Long-session context handling, rewind to earlier states, files hidden from the agent. | Use checkpoints before big refactors; add `node_modules`/`dist` to `.kiroignore`. |
| **Kiro Crew** | separate product | Docs list Bots, Chat, Apps, "Running 24/7". The Devpost page mentions a bonus prize for a Crew app. | Not used in these specs. Read the Crew quick start before deciding. |

## 3. What is MCP and how do I connect it?
MCP (Model Context Protocol) is a standard way for an agent to call external tools and read context. Instead of guessing how PhaserKit works, the agent calls `list_blocks`, `describe_block`, `validate_level`, `check_block`, `write_block`.

Connect in Kiro IDE:
1. Settings (`Ctrl/Cmd + ,`), search "MCP", make sure MCP support is enabled.
2. Command palette, then **Kiro: Open workspace MCP config (JSON)**. This opens `.kiro/settings/mcp.json` (project-level; `~/.kiro/settings/mcp.json` is user-level; workspace wins on conflicts).
3. Paste/keep the `mcpServers` entries from this repo. Save. Servers reconnect automatically.
4. Open the MCP servers tab in the Kiro panel and confirm it shows connected. If not: Output tab, choose **Kiro - MCP Logs**.
5. Servers needing secrets use `${ENV_VAR}` and Kiro asks you to approve those variables (setting: "Mcp Approved Env Vars"). PhaserKit needs none.
6. `autoApprove` lists tools that run without a prompt. Only read-only tools are auto-approved here; `write_block` still asks.

Tool names must match `^[a-zA-Z][a-zA-Z0-9_]*$`, be at most 64 characters, and have a description, or Kiro excludes them. The MCP server is built in spec `06`; until then the `phaserkit` entry will fail to start, which is expected.

## 4. Suggested workflow for this project
- Spec `01`/`02`: use Requirements-First; the property tests come from Correctness.
- Specs `03`/`04`/`05`: after each task, watch the hooks run (typecheck, conformance).
- Spec `06`: build the MCP server, then try the `level-designer` agent from the chat agent picker.
- Specs `07`/`08`: ask `level-designer` for levels; keep the apps free of block logic (the hook checks it).
- Adding a block later: type `/add-block` in chat (manual steering).
- Custom agents do **not** auto-load steering; the agents here include `file://.kiro/steering/**/*.md` in `resources`.

## 5. Not verified: check these first
- **Hook schema:** the docs show two slightly different shapes (the 0.x reference page uses `when`/`then`; the current Hooks page uses `trigger`/`matcher`/`action`). These files follow the current Hooks page. If a hook shows as invalid, click **+** in Agent Hooks and ask Kiro to recreate it.
- **Power manifest:** `plugin.json` fields are my best guess from the Powers page; verify with "Create powers" before publishing.
- **Context7:** the package name `@upstash/context7-mcp` is from memory; confirm in the MCP server directory.
- **Phaser 4 APIs:** nothing here assumes specific Phaser 4 calls; verify each in docs while building.
- **Devpost details:** re-read the Rules tab for credits, bonus prizes and any requirement beyond what is in spec `09`.
