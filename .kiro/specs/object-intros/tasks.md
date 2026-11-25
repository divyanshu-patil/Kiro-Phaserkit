# Implementation Plan: Object Intros and Level Tours

- [x] 1. Pure intros module `phaserkit/intros` with default content for the shared catalog; property tests.
  - _Requirements: 1, 4.1, 4.2_
- [x] 2. `highlightSprites` Phaser helper (grid-view and platformer entries).
  - _Requirements: 3.3_
- [x] 3. React: `IntroSprite`, `IntroCard`, `ObjectGuide`, `useSeenIntros`, demo CSS with reduced motion; RTL tests.
  - _Requirements: 2, 4.3_
- [x] 4. Elemental Escape: intro flow, `highlight` command, Object Guide on title and pause.
  - _Requirements: 3_
- [x] 5. Graveyard Dash: same, with enemy/checkpoint intros configured in `skin.ts`.
  - _Requirements: 3_
- [x] 6. Browser check in both games: card shows on a level with new objects, game resumes, highlight visible, not shown twice.
  - _Requirements: 3_
- [x] 7. Docs (`docs/intros.md`) and the `phaserkit-object-intros` skill in `.kiro/skills/`.
