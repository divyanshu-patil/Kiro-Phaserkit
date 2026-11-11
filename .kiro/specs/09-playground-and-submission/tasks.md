# Implementation Plan: Playground and Submission

> Prerequisites: Spec 11 (React Integration) for the playground lifecycle; Specs 07 and 08 for the two live games and cross-game demo. Do not build a separate non-React playground.

- [ ] 1. React playground
  - [ ] 1.1 Scaffold `playground/` as a Vite + React 19 app importing `phaserkit` and `@phaserkit/react`
    - _Requirements: 1.1, 1.7_
  - [ ] 1.2 Implement the registry palette and paintable editor producing valid `Level` JSON; validate imports with `parseLevel`
    - _Requirements: 1.1, 1.6_
  - [ ] 1.3 Implement the grid preview as a `<PhaserGame>` scene with move and interaction-step commands
    - _Requirements: 1.2, 1.5, 1.9, 1.10_
  - [ ] 1.4 Implement the platformer preview as a separate `<PhaserGame>` scene using `buildLevel`
    - _Requirements: 1.2, 1.9, 1.10_
  - [ ] 1.5 Implement the shared-block comparison view using registry data and `gridSignature`/`platformerSignature`
    - _Requirements: 1.3_
  - [ ] 1.6 Implement the conformance table with `runConformance`/`runAll` and a "Copy MCP config" button
    - _Requirements: 1.4_
  - [ ] 1.7 Add responsive layout, error states, Strict Mode cleanup and real Phaser preview smoke tests
    - _Requirements: 1.8, 1.9, 1.10_

- [ ] 2. Docs and repo hygiene
  - [ ] 2.1 Write README sections (React + plain Phaser quick start, three-layer diagram, games, MCP, credits, license), `docs/blocks.md`, `docs/react.md`, and regenerate `docs/conformance.md`
    - _Requirements: 2.1, 2.2, 2.3_
  - [ ] 2.2 Add a GitHub Actions workflow for typecheck, tests, conformance, reuse, LOC and production builds of the React package, apps and playground
    - _Requirements: 3.1, 3.2, 3.5_
  - [ ] 2.3 Add a boundary check that core/Phaser runtime do not import React
    - _Requirements: 3.5, 3.6_

- [ ] 3. Deployment
  - [ ] 3.1 Host both React apps and the playground (GitHub Pages, Netlify or Vercel) and record URLs
    - _Requirements: 1.7, 4.4_

- [ ] 4. Submission
  - [ ] 4.1 Record the 3-minute demo following the storyboard; upload to YouTube/Vimeo
    - _Requirements: 4.3_
  - [ ] 4.2 Write the Devpost description with a concrete Kiro example per feature and the three-layer/React architecture; select Skeleton Crew
    - _Requirements: 4.1, 4.2, 4.4_
  - [ ] 4.3 Re-read the Devpost Rules tab and verify credits and any extra requirements
    - _Requirements: 4.1_
  - [ ] 4.4 Submit by Dec 3 and verify the submission shows as complete
    - _Requirements: 4.1_

- [ ]* 5. Bonus
  - [ ]* 5.1 Publish a build blog post and a social post
    - _Requirements: 5.1_
  - [ ]* 5.2 Verify the Power manifest against the Powers docs and package `powers/phaserkit`
    - _Requirements: 5.2_

- [ ] v2. Component Playground: catalog, scene painter, inspector, dual previews, custom component registration, conformance panel (Req 6)
