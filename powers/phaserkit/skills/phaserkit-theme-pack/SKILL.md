---
name: phaserkit-theme-pack
description: Add or change a PhaserKit theme pack (Halloween, Frost, ...) and the instant in-game theme switch. Use when asked for new art themes, seasonal skins or a theme switcher.
---
# PhaserKit theme packs

A theme changes **pixels only**: each kit sheet (`kit-elements`, `kit-dungeon`, `kit-platformer`, `kit-chars`, `kit-bg`) is
redrawn with the default size and frame layout. Skins, animations, components and levels never change.

1. Art: prefer existing sheets; source missing sprites as **CC0** only. Store downloads unmodified in
   `packages/phaserkit/assets/third-party/<pack>/` with a `LICENSE.md` (source URL, licence, date).
2. Add the theme to `kitThemes` in `packages/phaserkit/src/skin/themes.ts` (label, description, swatch) and its sheet URLs to
   `themeTextureUrls` in `loader.ts`.
3. In `scripts/generate-themes.ts` add a recolour `Rule` and optional frame swaps (frame numbers come from `skin-data.ts`).
   Run `npx tsx scripts/generate-themes.ts`, then look at the sheets.
4. Add `--pk-*` token overrides under `:root[data-pk-theme='<id>']` in `packages/react/src/ui/ui.css`.
5. Games already forward `ThemeSwitcher` choices as a `set-theme` bridge command to `applyTheme(scene, id)`, which swaps
   texture sources in place (no restart). Do not branch on theme ids in gameplay code.
6. Run `npx vitest run packages/phaserkit/src/skin packages/react/src/ui` (size parity, id guard, switcher).
