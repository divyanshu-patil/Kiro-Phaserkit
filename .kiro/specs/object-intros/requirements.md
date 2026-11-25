# Requirements: Object Intros and Level Tours

## Introduction
New players should understand an unfamiliar object before they must use it. A reusable PhaserKit intro system shows a small
card the first time a level introduces an object (what it is, what it does, how to interact, what to watch out for) with
the real sprite and a short demonstration animation, then highlights the object in the actual game world. Both games use the
same system with different content. Supersedes "Guided level tours and object introductions" in `docs/FUTURE_IDEAS.md`.

## Requirements

### Requirement 1: Intro data (pure, configurable)
1. `phaserkit/intros` SHALL export `IntroDef` (`id`, `name`, `asset` or `sprite`, `what`, `how`, optional `watch`, `demo`), `defaultIntros` for the shared catalog, and `mergeIntros(base, overrides)`.
2. `planIntros(introduces, seen, intros)` SHALL return, in level order and without duplicates, the defined intros the player has not seen. Unknown ids (pure mechanics such as `movement`) SHALL be skipped.
3. THE module SHALL stay pure (no Phaser, React or DOM).

### Requirement 2: Intro card and object guide (React)
1. `@phaserkit/react/ui` SHALL export `IntroCard` (sprite demo, four labelled sections, step counter, "Got it"/"Next" and "Skip intros"), `ObjectGuide` (every seen object, open any card again) and `useSeenIntros(storageKey)` (guarded `localStorage`).
2. THE card SHALL draw the real kit sprite for the current theme and play a short demo (bounce, burst, teleport, pull, slide, press, open, flicker, pulse, push, float).
3. WHEN the user prefers reduced motion THE card SHALL show a still sprite and no demo animation.
4. Cards SHALL be dismissible with keyboard (Enter/Escape), mouse and touch, and readable at 360 px width.

### Requirement 3: Level tour in both games
1. WHEN a level starts and introduces unseen objects THE game SHALL pause, show their cards in sequence, mark them seen, resume, and highlight each introduced object in the world.
2. Seen objects SHALL NOT be explained again unless the player opens the Object Guide (title screen and pause menu).
3. THE highlight SHALL be a typed bridge command handled by the scene with a kit helper (`highlightSprites`), never by React.
4. Games SHALL supply game-specific intros (enemies, checkpoints) through configuration in `skin.ts` only; no component-id branching elsewhere.

### Requirement 4: Tests
1. Property tests for `planIntros` (order, dedupe, skips seen and unknown).
2. Every shared catalog component SHALL have a default intro whose `asset` exists in the default skin.
3. RTL tests for `IntroCard` (sections, next/skip, Escape) and `useSeenIntros` persistence.
