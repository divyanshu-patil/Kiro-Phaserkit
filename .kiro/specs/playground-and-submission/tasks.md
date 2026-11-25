# Implementation Plan: Playground and Submission

> Prerequisites: Spec 11 (React Integration) for the playground lifecycle; Specs 07 and 08 for the two live games and cross-game demo. Do not build a separate non-React playground.

- [ ] 1. React playground
  - [x] 1.1 Scaffold `playground/` as a Vite + React 19 app importing `phaserkit` and `@phaserkit/react`
    - _Requirements: 1.1, 1.7_
  - [x] 1.2 Implement the registry palette and paintable editor producing valid `Level` JSON; validate imports with `parseLevel`
    - _Requirements: 1.1, 1.6_
  - [x] 1.3 Implement the grid preview as a `<PhaserGame>` scene with move and interaction-step commands
    - _Requirements: 1.2, 1.5, 1.9, 1.10_
  - [x] 1.4 Implement the platformer preview as a separate `<PhaserGame>` scene using `buildLevel`
    - _Requirements: 1.2, 1.9, 1.10_
  - [ ] 1.5 Implement the shared-block comparison view using registry data and `gridSignature`/`platformerSignature` _(not done: cross-genre page and dual previews exist, but no comparison view built on gridSignature/platformerSignature)_
    - _Requirements: 1.3_
  - [ ] 1.6 Implement the conformance table with `runConformance`/`runAll` and a "Copy MCP config" button _(not done: MCP config is shown with a copy button, but there is no conformance table driven by runConformance/runAll)_
    - _Requirements: 1.4_
  - [ ] 1.7 Add responsive layout, error states, Strict Mode cleanup and real Phaser preview smoke tests _(not done: responsive layout and error states exist; no real-Phaser smoke test for the playground previews)_
    - _Requirements: 1.8, 1.9, 1.10_

- [ ] 2. Docs and repo hygiene
  - [ ] 2.1 Write README sections (React + plain Phaser quick start, three-layer diagram, games, MCP, credits, license), `docs/blocks.md`, `docs/react.md`, and regenerate `docs/conformance.md` _(not done: README, docs/react.md and docs/conformance.md exist; docs/blocks.md does not (component docs live in docs/components.md))_
    - _Requirements: 2.1, 2.2, 2.3_
  - [ ] 2.2 Add a GitHub Actions workflow for typecheck, tests, conformance, reuse, LOC and production builds of the React package, apps and playground _(not done: no .github/workflows in the repo)_
    - _Requirements: 3.1, 3.2, 3.5_
  - [x] 2.3 Add a boundary check that core/Phaser runtime do not import React
    - _Requirements: 3.5, 3.6_

- [ ] 3. Deployment
  - [ ] 3.1 Host both React apps and the playground (GitHub Pages, Netlify or Vercel) and record URLs _(not done: Vercel configs only; nothing deployed)_
    - _Requirements: 1.7, 4.4_

- [ ] 4. Submission
  - [ ] 4.1 Record the demo (under 3 minutes) following the storyboard; upload it publicly to YouTube (the 2026 rules allow YouTube only)
    - _Requirements: 4.3_
  - [ ] 4.2 Write the Devpost description with a concrete Kiro example per feature and the three-layer/React architecture; select Skeleton Crew _(not done: no Devpost draft in the repo)_
    - _Requirements: 4.1, 4.2, 4.4_
  - [ ] 4.3 Re-read the Devpost Rules tab and verify credits and any extra requirements
    - _Requirements: 4.1_
  - [ ] 4.4 Submit by Dec 3 and verify the submission shows as complete
    - _Requirements: 4.1_

- [ ]* 5. Bonus
  - [ ]* 5.1 Publish a build blog post and a social post
    - _Requirements: 5.1_
  - [x]* 5.2 Ship the PhaserKit workflows as workspace skills in `.kiro/skills/` _(a separate Power was dropped: its MCP server only runs inside this repo, which `.kiro/settings/mcp.json` already covers)_
    - _Requirements: 5.2_

- [ ] v2. Component Playground: catalog, scene painter, inspector, dual previews, custom component registration, conformance panel (Req 6) _(not done: catalog, painter, inspector, dual previews and runtime registration exist; no conformance panel)_
