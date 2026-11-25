# Design: Theme Packs

## Overview
A theme is **only pixels**. Every theme ships a full copy of each kit sheet with the same frame layout, so nothing above the texture level changes: skins, animation keys, frame numbers, component definitions and level data are shared by every theme.

```text
packages/phaserkit/
  assets/themes/<id>/<sheet>.png      # generated, same size as the default sheet
  assets/third-party/halloween-1bit/  # downloaded CC0 sprites (unmodified) + LICENSE.txt
  src/skin/themes.ts                  # pure: ThemeId, kitThemes, isThemeId
  src/skin/loader.ts                  # Phaser: preload theme sheets, applyTheme(scene, id)
packages/react/src/ui/theme.tsx       # useKitTheme(), ThemeSwitcher
scripts/generate-themes.ts            # decode -> recolour -> overlay sprites -> encode
```

## Instant swap
Phaser 4 `TextureSource.updateSource(image)` replaces a texture's pixel source and re-uploads it to the GPU while keeping the
`Texture` and `Frame` objects. Sprites, tile sprites and `AnimationFrame`s hold references to those frames, so they draw
the new pixels on the next render. Because the sizes match (Requirement 2.2), frame rectangles stay valid.

```ts
applyTheme(scene, 'halloween'):
  for key of SkinTexture:
    original = stash(key)                    // first call stores the default image per TextureManager
    image = id === 'default' ? original : textures.get(`${key}@${id}`).getSourceImage()
    textures.get(key).source[0].updateSource(image)
```

Textures belong to the game's TextureManager, so one call reskins every scene of that game. The current theme is stored per
TextureManager (a `WeakMap`), which makes repeated calls no-ops.

## Generator
`scripts/generate-themes.ts` (no dependencies; PNG decode/encode with `node:zlib`):
1. Decode each default sheet (8-bit RGBA/RGB/palette, non-interlaced).
2. Recolour per theme with an HSL rule (`halloween`: greens -> dead violet, blues -> night purple, warm tones -> pumpkin;
   `frost`: everything cooled and lightened toward ice blue).
3. Overlay replacement sprites into specific frames (Halloween): 1-bit sprites are colorized (white -> ramp, black -> outline),
   centred in the target frame (16, 18 or 24 px).
4. Encode PNG and assert the size equals the source.

## UI tokens
`ui.css` adds `:root[data-pk-theme='halloween'] { --pk-* }` (specificity 0,2,0), which beats each app's `:root` (0,1,0) tokens.
`useKitTheme()` reads and writes `localStorage['phaserkit:theme']` and sets `document.documentElement.dataset.pkTheme`.

## Game wiring
- Bridges gain `{ type: 'set-theme'; theme: ThemeId }`.
- Scenes call `applyTheme(scene, data.theme)` in `create()` and on the command. React never touches Phaser directly.

## Correctness properties
1. For every theme and sheet, themed width/height equal the default (test).
2. `isThemeId(x)` is true exactly for keys of `kitThemes` (test).
3. `applyTheme` with the current id performs no texture update (test with a stub TextureManager).
