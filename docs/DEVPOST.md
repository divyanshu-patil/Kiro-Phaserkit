# Devpost submission: Kiro-PhaserKit (Kiroween 2026)

Paste each section into the matching Devpost field. Items marked **[FILL]** need your first-hand answer; do not submit with them left in.

- **Category:** Skeleton Crew
- **Deadline:** Dec 4, 2026, 2:00 PM PT (target: submit Dec 3)

---

## Project name

Kiro-PhaserKit

## Elevator pitch (≤ 200 characters)

> Drei for Phaser: ready-made gameplay components (springs, doors, fire, portals) defined once as data and reused across genres, proven by a grid puzzle and a platformer.

## Links ("Try it out")

- Repository: https://github.com/divyanshu-patil/Kiro-Phaserkit (**must be public before submitting**)
- Docs + Component Playground: https://phaserkit-docs.vercel.app
- Elemental Escape (grid puzzle): https://elemental-escape-flame.vercel.app
- Graveyard Dash (platformer): https://graveyard-dash-delta.vercel.app
- npm: https://www.npmjs.com/package/kiro-phaserkit (**only after `npm publish` succeeds**)
- Demo video (YouTube, public, < 3 min): **[FILL]**

## Built with

`kiro` · `typescript` · `phaser` · `react` · `vite` · `vitest` · `fast-check` · `zod` · `model-context-protocol` · `pnpm` · `vercel`

---

## About the project

### Inspiration

Every Phaser game rebuilds the same mechanics. A spring is an overlap callback, an "only when falling" guard and a squash tween. A pressure plate and door is an overlap, a flag, a collider toggle and an animation. Then the next game needs them again, and a grid puzzle can't reuse the platformer's version at all. Three.js has drei for this kind of reusable building block; Phaser has nothing like it. **[FILL: one or two sentences of your own on why you wanted to build this.]**

### What it does

Kiro-PhaserKit is a component toolkit for Phaser 4. A component (crate, explosive barrel, spring, conveyor, pressure plate, door, portal, fire, ice, water, magnet, laser, mirror…) is **defined once as data** and interpreted by a **runtime adapter**:

- the **grid adapter**: a deterministic, pure turn resolver for puzzle games;
- the **platformer adapter**: real Arcade physics bodies inside your own `Phaser.Scene`.

Same definition, different genre. To prove it, the skeleton powers two very different games, each in its own folder:

- **Elemental Escape** (`apps/puzzle-game`): a turn-based grid puzzle, 16 levels in 4 worlds. Every level is solved from scratch by a BFS solver in the test suite, and its par is checked.
- **Graveyard Dash** (`apps/platformer`): a real-time physics platformer, 8 levels including a three-phase boss. All 8 levels are replay-verified in a real browser.

A third app, the **Docs + Component Playground**, lets you change a component's properties, behaviors and sprite live and watch both runtimes react.

PhaserKit is additive: no base `Scene` class, no custom game loop, no config takeover. Handles expose the real Phaser `sprite` and `body`. Default sprites, animations and sounds ship in the box, and three theme packs (Classic, Halloween, Frost) switch instantly mid-level.

### How we built it

**Architecture, in three layers:**
1. **Core:** pure TypeScript with no Phaser or React. It holds the component registry, schemas, the grid engine, interactions, the solver and the conformance suite.
2. **Phaser runtime:** `createPlatformerRuntime`, the grid view and the default skin.
3. **React integration (optional):** `<PhaserGame>`, hooks and a themeable UI kit. React owns the app shell; Phaser owns rendering, physics and the game loop. High-frequency state never goes through React.

**Behaviors are registered by kind.** Each kind can have a grid handler, a platformer handler, or both, through one public contract (`registry.use(plugin)`). The built-in components use the same API as user plugins. The Charged Crystal is a custom component written only against that public API, and it works in both games without touching core.

**Built spec-first with Kiro.** See "How we used Kiro" below.

### Challenges we ran into

- **One definition, two physics models.** A spring in a turn-based grid is a discrete launch, but in Arcade physics it's an impulse that must only fire when falling. Keeping one `ComponentDef` meant splitting every behavior into per-adapter handlers behind one contract, with a conformance suite that runs every block in both adapters.
- **Proving levels are fair.** The Graveyard Dash level 2 spring jump was impossible as first designed (a 4-tile horizontal gap). Level 5 needed more ceiling clearance over barricades, and level 6 needed moving-platform and elevator timing. Each fix was verified by deterministic input replays in headless Chromium, and all 8 levels now finish with 0 deaths, under par.
- **Keeping the apps free of mechanics.** It's tempting to write `if (block === 'spring')` in a game. A save hook runs `verify-no-block-logic.mjs` and fails on any block-id branch in app code.
- **Instant theme switching.** Theme sheets had to keep the default frame layout exactly, or every frame index breaks. A hook re-runs the theme/skin parity tests whenever the generator or skin table changes.
- **[FILL: anything that was hard for you personally, e.g. in Kiro, Phaser 4 or the deadline.]**

### Accomplishments that we're proud of

- 24 shared components and 19 behavior kinds; one custom component (Charged Crystal) runs in both genres.
- 619 passing tests, including fast-check property tests built from the specs' correctness properties, a 9/9 conformance suite and 15 MCP server tests.
- The core, effects and interactions fit in 672 lines (budget 800). The skeleton stays lean.
- Two complete games: 16 solver-verified puzzle levels and 8 replay-verified platformer levels with a boss.
- Our own MCP server, so coding agents can check components and validate levels before writing files.

### What we learned

**[FILL: in your own words. Judges read this for genuine reflection. Prompts:]**
- What did writing EARS requirements and correctness properties up front change, compared with prompting directly?
- Which steering file or hook saved you the most time?
- What surprised you about Phaser 4 or about giving an agent its own MCP tools?

### What's next for Kiro-PhaserKit

- Publish the React integration to npm alongside `kiro-phaserkit`.
- More adapters (top-down action) on the same component definitions.
- A visual level editor in the playground backed by the MCP `validate_level` tool.
- Publish the MCP server to npm so any project can use it.

---

## How we used Kiro

*(Paste into the Kiro write-up field. Each answer names concrete files a judge can open.)*

**1. Kiro IDE / CLI / Web / Crew.** **[FILL: which Kiro app(s) you actually used, for what, and how they differed. Do not list one you didn't use.]**

**2. Spec-driven development.** 13 specs live in `.kiro/specs/`, each with three files:
- `requirements.md`: user stories plus EARS criteria, e.g. *"WHEN a block definition is registered THE registry SHALL validate it against the BlockDef schema"*.
- `design.md`: architecture, interfaces and **correctness properties**, e.g. *"For any valid BlockDef, registering it and then calling `get(id)` SHALL return a definition deeply equal to the input"*.
- `tasks.md`: a checkbox plan linked back to requirements.

The first commit contains the 7 steering files and the first 9 specs and no package code. The git history then follows the task plan, e.g. `Add registry, errors, built-in blocks, property tests (tasks 3.1-3.4, 2.3)`. Specs 01–06 (block core, interaction engine, both adapters, conformance suite, MCP server) all landed on day one. When the first game concept (Crypt Slide) was replaced, the spec changed first (`spec: redesign Specs 07/08/10…`) and the code followed. **[FILL: one sentence comparing spec-driven work with vibe coding: where you used plain chat instead and why.]**

**3. Steering.** 7 files in `.kiro/steering/`, using all four inclusion modes:
- **always:** `product.md`, `tech.md`, `structure.md`;
- **fileMatch:** `block-semantics.md` (loads on block, effect and interaction files) and `testing.md` (loads on `*.test.ts`);
- **manual:** `add-block.md`, used as the `/add-block` workflow;
- **auto:** `phaser-notes.md`, matched by description when Phaser code is involved.

The strategy that mattered most was `block-semantics.md`, which keeps behavior in data, not in the apps. As a result, the Charged Crystal was added as a plugin with no changes to either game.

**4. Agent hooks.** 6 `PostFileSave` hooks in `.kiro/hooks/`:
- typecheck on any `.ts`/`.tsx` save;
- the conformance suite when core blocks, effects, interactions or adapters change;
- `verify-no-block-logic` when app code changes, which is the Skeleton Crew proof of reuse;
- theme sheet parity when the theme generator or skin changes;
- two **agent** hooks that, when a block or component file is saved, check its registration, call the MCP `check_block` tool, and confirm docs and skins exist.

**[FILL: one moment a hook caught something for you.]**

**5. MCP.** We built our own MCP server (`packages/mcp-server`, configured in `.kiro/settings/mcp.json`) with 8 tools:
- blocks: `list_blocks`, `describe_block`, `check_block`, `write_block`;
- levels: `validate_level`;
- components: `list_components`, `describe_component`, `check_component`.

Read-only tools are auto-approved; `write_block` still asks. This let the agent prove a level is solvable and a component conforms *before* writing any file. `context7` is also configured, for current Phaser 4 docs.

**6. Custom agents.** Two agents live in `.kiro/agents/`:
- `level-designer`: read/write plus `@phaserkit`; uses only catalog blocks and validates every level before saving.
- `block-reviewer`: read-only plus `@phaserkit`; audits block definitions against the semantics and conformance rules.

Both load the steering files as resources. **[FILL: which Kiro app you ran them in and one concrete thing each produced or caught.]**

**7. Property-based testing.** The designs' correctness properties became fast-check tests in 12 test files, covering:
- registry round trips and unknown-effect rejection;
- level parse and serialize round trips;
- interaction rules and step determinism;
- conformance, the bridge, and MCP. 

**[FILL: one bug a property test caught. If none, say what the properties gave you confidence in.]**

**8. Agent Skills / Powers.** Agent Skills in `.kiro/skills/` cover level design, adding a component, theme packs and object intros, loaded from the workspace. **[FILL: any Kiro Power you installed from kiro.dev/powers and used; otherwise state that none were used.]**

---

## Demo video script (target 2:45, hard limit 3:00)

No copyrighted music. Show it running, not slides.

| Time | Show | Say (short) |
|---|---|---|
| 0:00–0:15 | README header, then the playground home | "Every Phaser game rebuilds springs, doors and fire. PhaserKit makes them reusable components, for any genre." |
| 0:15–0:45 | Elemental Escape: fire spreading to a barrel, ice slide, spring | "A turn-based puzzle on the grid adapter. Every level is proven solvable by a solver." |
| 0:45–1:15 | Graveyard Dash: the same spring, ice, fire and barrel in real-time physics | "The same component definitions, now real Arcade bodies in a platformer." |
| 1:15–1:30 | Charged Crystal in both games (the `crystal-grid` / `crystal-platformer` clips) | "One custom component, one file, two genres. No game code changed." |
| 1:30–1:45 | Theme switch mid-level | "Theme packs swap instantly, mid-level." |
| 1:45–2:00 | Playground: edit a property, live preview reacts; the plain-Phaser vs PhaserKit page | "Five lines instead of fifty." |
| 2:00–2:40 | **Kiro on screen**: open a spec (requirements, then design properties, then tasks); save a file so a hook fires (typecheck/conformance); run an MCP tool call (`validate_level` or `check_component`) | "Built spec-first in Kiro. Hooks guard every save, and our own MCP server lets the agent prove levels before writing them." |
| 2:40–2:50 | Live URLs + repo | "Play it now. Links below." |

## Image gallery (suggested, already in the repo)

1. `assets/readme/hero.svg`. Export a PNG; Devpost doesn't take SVG.
2. `docs/screenshots/elemental-fire-spread.png`
3. `docs/screenshots/dash-gameplay.png`
4. `docs/screenshots/dash-boss.png`
5. `docs/screenshots/playground-playground.png`
6. `docs/screenshots/playground-compare.png`
7. `assets/readme/kiro-workflow.svg`. Export a PNG.

## Pre-submit checklist

- [ ] Repo is **public**; GitHub shows the MIT license in About
- [ ] `/.kiro` committed at the repo root (not gitignored), which it already is
- [ ] Live URLs open (docs + both games)
- [ ] YouTube video public, under 3 minutes, no copyrighted music
- [ ] Every **[FILL]** above replaced with your own answer
- [ ] Category: Skeleton Crew; bonus prizes chosen on the form (Blog post: must say it was written for Kiroween 2026; Social Blitz: post must *start* with `#KiroweenHackathon26`)
- [ ] Pre-existing work disclosed: Kenney and OpenGameArt CC0 art (credited in README and `docs/ASSETS.md`)
