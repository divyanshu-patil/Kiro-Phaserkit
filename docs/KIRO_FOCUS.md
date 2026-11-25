# Kiro features to focus on for Kiroween 2026

Goal: make it obvious to judges that **Kiro built PhaserKit**, not just that the project lives in a folder Kiro opened.

Source: the official Devpost Rules and Overview pages (rules updated Nov 16, 2026).

**Deadline: Dec 4, 2026, 2:00 PM PT (Dec 5, 3:30 AM IST). No extensions.** Category: **Skeleton Crew**.

## What the rules require (checked against this repo)
| Rule | Status |
|---|---|
| Public GitHub repo with all source, assets and run instructions | Not pushed public yet |
| Open source license visible in the repo's About section | `LICENSE` is MIT (name filled in). GitHub must detect it after the push |
| `/.kiro` at the repo root, not in `.gitignore` | OK |
| Skeleton Crew: "2 separate repo folders for the 2 separate applications" | OK: `apps/puzzle-game` and `apps/platformer`, each with its own `package.json`, README and `vercel.json` |
| URL to the working app(s) | **Missing: deploy both apps** (plus the playground) |
| Public YouTube demo under 3 minutes, showing it running, no copyrighted music | **Missing** |
| Text description, and a write-up on how Kiro was used | **Missing** |
| New project built in the Submission Period (Oct 30 – Dec 4); disclose pre-existing work | OK: first commit Nov 11. Kenney and OpenGameArt CC0 art is credited in the README and `docs/ASSETS.md` |
| Category and any bonus prizes chosen on the form | To do |

No file or folder naming rules exist beyond the two-app-folder rule.

## Judging (official)
- **Stage One (pass/fail):** fits the theme and "reasonably applies the required tools". "Insufficient use of Kiro will result in disqualification."
- **Stage Two:** five criteria, 20% each:
  - **Potential Impact:** a real problem for a real audience.
  - **Technological Implementation:** how thoroughly and skilfully Kiro is used, the variety of Kiro tools, experimentation.
  - **Design:** a complete product, not a proof of concept.
  - **Innovation/Idea.**
  - **Presentation:** the video works end to end and explains the problem, the audience and why it matters.
- Judging "may utilize … automated AI-driven analysis". Expect the repo and its git history to be read by tools. Keep the history honest.
- Winners are verified on their "role in the creation of the Submission". Tampering or unsportsmanlike conduct means disqualification.

## The write-up must answer these (from the rules)
1. **Kiro IDE / CLI / Web / Crew:** which you used, and how they differed.
2. **Custom agents:** `.kiro/agents/level-designer.json` and `block-reviewer.json`. Say which Kiro app you ran them in and what they changed.
3. **Agent hooks:** 6 hooks in `.kiro/hooks/`. Name the workflows they automated: the conformance suite on core edits, the reuse guard on app edits, typecheck on save, theme sheet parity. Record one firing on save for the video.
4. **Spec-driven development:** 13 specs in `.kiro/specs/`. Explain how they were structured (EARS requirements, then design with correctness properties, then tasks) and compare that with vibe coding (where you used chat for polish and asset tweaks).
5. **Steering:** 7 files using all four inclusion modes. Give the strategy that mattered most (`block-semantics.md` kept behaviour in data, not in apps), with one before/after example.
6. **MCP:** the own `phaserkit` server (list/describe/check/validate). Explain what it made possible: levels proven solvable and components shown to conform before any code was written. Most entrants only *consume* MCP servers.
7. **Property-based testing:** fast-check tests built from the "Correctness Properties" in the designs. Name one bug they caught.
8. **Kiro powers:** the question is *which powers you used*. Install one or two real ones from kiro.dev/powers in the Kiro IDE (for example a deploy or docs power you actually need) and describe them honestly. The home-made `powers/phaserkit` was removed: Kiro would reject its manifest, and its MCP server only runs inside this repo. Its skills now live in `.kiro/skills/`.

## Priority before the deadline
1. Deploy both games and the playground, and record the URLs.
2. Push the repo public and check that the MIT license shows in About.
3. Record the video (under 3 minutes): both games built on the same components, a theme switch, then Kiro on screen: a spec task, a hook firing on save, an MCP tool call.
4. Write the description and the Kiro write-up (the 8 answers above).
5. In Kiro: confirm every hook is valid in the Agent Hooks panel, the `phaserkit` MCP server is connected, and both custom agents can call `@phaserkit` tools.

## Bonus prizes worth the effort
- **Blog** (2,000 credits, top 100): a public post that mentions it is written for Kiroween 2026.
- **Social Blitz** (5 winners): the post must *start* with `#KiroweenHackathon26`. Judged on original thoughts, not AI writing.
- **Best Demo:** automatic, based on the Presentation score.
- **Best Student Project: Skeleton Crew:** only if you are a student. Needs a LinkedIn profile, a student email, and your year and degree.
- **Kiro Crew app:** needs a separate repo and app. Skip it this late.
