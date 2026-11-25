# Design: Object Intros and Level Tours

```text
packages/phaserkit/src/intros/index.ts   # pure: IntroDef, defaultIntros, mergeIntros, planIntros
packages/phaserkit/src/view/highlight.ts # Phaser: highlightSprites(scene, sprites, opts) pulsing world-space rings
packages/react/src/ui/intro.tsx          # IntroSprite (canvas, themed sheet), IntroCard, ObjectGuide, useSeenIntros
```

## Flow (per game)
1. React sees a new `levelIndex` with status `playing`; it computes `planIntros(level.introduces, seen, intros)`.
2. Non-empty queue: send `pause`, render `IntroCard` steps (the pause overlay is hidden while intros show).
3. On finish (or skip): mark all shown ids seen, send `resume`, then `highlight` with the shown ids.
4. Scene handler resolves ids to its own sprites (grid: objects `o<id>` and terrain cells; platformer: `rt.handles()` by `comp`)
   and calls `highlightSprites`.

## Sprite preview
`IntroSprite` loads the sheet URL for the active theme (`defaultTextureUrls` / `themeTextureUrls`), draws the frame on a
pixelated canvas and cycles the skin's idle animation frames. Demo motion is CSS (`.pk-demo-<kind>`), disabled under
`prefers-reduced-motion` (CSS media query and a JS check for frame cycling).

## Highlight
`highlightSprites` draws a stroked rounded rectangle around each sprite's world bounds (`getBounds()`, so containers and
scale are respected), pulses it three times and destroys it. `reducedMotion` keeps it static for the same time.

## Correctness properties
1. `planIntros` output is a subsequence of `introduces`, has no duplicates, and contains no seen or unknown id.
2. Every shared component id has a default intro with a skin asset.
