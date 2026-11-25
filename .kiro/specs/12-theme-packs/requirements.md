# Requirements: Theme Packs (Halloween, Frost) and Instant Theme Switching

## Introduction
PhaserKit ships one default look built from the Kenney sheets and the generated element sheet. A theme pack retargets that same look without touching gameplay. Every kit sprite sheet is redrawn per theme with the **same frame layout**, so component definitions, skins, animations and level data stay identical. Both games and the playground get a theme switcher that swaps the theme **instantly, mid-level, without restarting the scene or losing state**.

Scope: three themes (`default`, `halloween`, `frost`). Halloween art uses CC0 sprites downloaded from OpenGameArt (1-Bit Graveyard pack) colorized to fit the kit palette, plus palette-remapped versions of the existing sheets. Supersedes the "Theme packs" entry in `docs/FUTURE_IDEAS.md`.

## Requirements

### Requirement 1: Theme registry (pure)
**User Story:** As a developer, I want a typed list of themes, so that I can offer them in my UI and validate a saved choice.
#### Acceptance Criteria
1. `phaserkit/skin` SHALL export `kitThemes`, `themeIds`, `isThemeId(x)` and the `ThemeId` type, with at least `default`, `halloween` and `frost`.
2. EACH theme SHALL declare a label, a one-line description and a swatch colour; the module SHALL stay pure (no Phaser, React or DOM).
3. `isThemeId` SHALL reject unknown strings so a stale saved value falls back to `default`.

### Requirement 2: Complete, layout-identical sheets
1. EVERY theme SHALL provide every `SkinTexture` sheet (`kit-elements`, `kit-dungeon`, `kit-platformer`, `kit-chars`, `kit-bg`).
2. EACH themed sheet SHALL have exactly the pixel dimensions of the default sheet (so every frame index means the same object). A test SHALL assert this for every theme and sheet.
3. Themed sheets SHALL be generated reproducibly by `scripts/generate-themes.ts` from the default sheets plus the stored third-party sprites; the script SHALL need no new dependencies.

### Requirement 3: Halloween art
1. THE Halloween theme SHALL replace at least: crates with pumpkins, barrels with jack-o'-lanterns, torches with flickering candles, graveyard props with gravestones, and SHALL shift the palette to night purple / pumpkin orange / ghost green.
2. Downloaded art SHALL be CC0, stored unmodified under `packages/phaserkit/assets/third-party/` with its source URL and licence, and credited in `docs/ASSETS.md` and the README.

### Requirement 4: Instant switch at runtime
**User Story:** As a player, I want to flip the theme while playing, so that the whole game reskins immediately.
1. `applyTheme(scene, id)` (Phaser runtime) SHALL swap every kit texture in place for the whole game. Existing sprites, tile sprites and running animations SHALL show the new art on the next frame. No scene restart, no level reload, no lost game state.
2. Theme sheets SHALL be queued by `preloadDefaultAssets` so a swap needs no network round trip.
3. Applying the current theme again SHALL be a no-op; applying `default` SHALL restore the original sheets.

### Requirement 5: UI tokens and switcher
1. `@phaserkit/react/ui` SHALL export `ThemeSwitcher` and `useKitTheme()`; the hook SHALL persist the choice in `localStorage` (guarded with try/catch) and set `data-pk-theme` on the document root.
2. `ui.css` SHALL define `--pk-*` token overrides for each non-default theme that win over an app's own `:root` tokens.
3. THE switcher SHALL be keyboard and touch accessible (a labelled radio group).

### Requirement 6: Games and playground
1. Elemental Escape and Graveyard Dash SHALL show the switcher on the title screen, in settings and in the pause menu; choosing a theme SHALL send a typed bridge command `set-theme`, and the scene SHALL call `applyTheme`.
2. THE scene SHALL apply the saved theme at boot.
3. Apps SHALL NOT branch on theme ids for gameplay; the theme only changes presentation.
4. THE playground SHALL offer the same switcher for its live previews.

### Requirement 7: Documentation
1. `docs/themes.md` SHALL explain the theme contract, the generator, how to add a theme, and credits.
