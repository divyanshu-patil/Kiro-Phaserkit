---
name: phaserkit-object-intros
description: Add first-encounter intro cards, an object guide and in-world highlights for game objects. Use when asked for tutorials, onboarding popups, level tours or explaining new mechanics to players.
---
# PhaserKit object intros

1. Content: start from `defaultIntros` (`phaserkit/intros`). Reword or add game-specific entries with `mergeIntros` in the
   app's `skin.ts` (sprite via `asset` from the default skin, or `sprite: { texture, frame, frames?, fps? }`). Describe only
   behaviour that the code really has: read the component (`describe_component`) or the enemy AI first.
2. Levels list new objects in `meta.introduces`. `planIntros(introduces, seen, intros)` returns the cards to show.
3. React: `useSeenIntros(key)`, then `IntroCard` steps while the game is paused over the bridge; `ObjectGuide` on title and pause.
4. Scene: handle a typed `highlight` command by resolving ids to sprites and calling `highlightSprites` (never from React).
5. Tests: `npx vitest run packages/phaserkit/src/intros packages/react/src/ui`, and walk through the tour in the app tests.
