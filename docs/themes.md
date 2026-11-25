# Theme packs

Spec: `.kiro/specs/12-theme-packs/`. Themes: **Classic** (`default`), **Halloween** (`halloween`), **Frost** (`frost`).

## Contract
A theme changes **pixels only**. Every theme ships each kit sheet (`kit-elements`, `kit-dungeon`, `kit-platformer`,
`kit-chars`, `kit-bg`) at the default size with the default frame layout, so skins, animation keys, frame numbers,
components and levels are shared by every theme. A test (`packages/phaserkit/src/skin/themes.test.ts`) enforces the sizes.

## Use it in a scene
```ts
import { applyTheme, preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

preload() { preloadDefaultAssets(this); }          // also queues the theme sheets
create() { registerDefaultAnimations(this); applyTheme(this, 'halloween'); }
// later, mid-level: applyTheme(this, 'frost')       // instant, no restart, no state loss
```
`applyTheme` replaces each kit texture's pixel source in place (`TextureSource.updateSource`). Sprites, tile sprites and
running animations keep their frames and show the new art on the next frame. One call reskins every scene of the game.

## Use it in React
```tsx
import { ThemeSwitcher, useKitTheme } from '@phaserkit/react/ui';
const [theme, setTheme] = useKitTheme();               // persisted, mirrored on <html data-pk-theme>
useEffect(() => bridge.send({ type: 'set-theme', theme }), [theme]);
<ThemeSwitcher value={theme} onChange={setTheme} />
```
`ui.css` overrides the `--pk-*` tokens per theme. Both games show the switcher on the title screen, in Settings and in
the pause menu; the playground has a Theme select in its toolbar.

## Add a theme
1. Add it to `kitThemes` (`packages/phaserkit/src/skin/themes.ts`) and its URLs to `themeTextureUrls` (`loader.ts`).
2. Add a recolour rule and optional frame swaps in `scripts/generate-themes.ts`, then run `npx tsx scripts/generate-themes.ts`.
3. Add `:root[data-pk-theme='<id>']` token overrides in `packages/react/src/ui/ui.css`.
4. Run `npx vitest run packages/phaserkit/src/skin packages/react/src/ui`.

The Kiro power (`powers/phaserkit`) has the same steps as the `phaserkit-theme-pack` skill.

## Halloween art
| Frame | Default | Halloween |
|---|---|---|
| `kit-dungeon` 73 | crate | pumpkin |
| `kit-dungeon` 82 | barrel / explosive barrel | jack-o'-lantern (carved glowing face) |
| `kit-dungeon` 64, 65 | tombstones | gravestones |
| `kit-dungeon` 29 | banner | gargoyle statue |
| `kit-elements` 61–63 | torch flicker | candle flicker |
| `kit-platformer` 129 | checkpoint lamp | candelabra |
| `kit-platformer` 124–128, 145 | plants, mushroom, snowman | dead weeds, shrub, pumpkins |

Everything else is recoloured: night-purple stone and sky, violet dead grass, pumpkin-brown wood, ghost-green water.
Frost cools terrain to slate and ice while keeping fire, hearts and coins warm so hazards stay readable.

## Credits
Halloween sprites: **1-Bit Graveyard Pixel Art Asset Pack** from
[OpenGameArt](https://opengameart.org/content/1-bit-graveyard-pixel-art-asset-pack), **CC0**. The used files are stored
unmodified in `packages/phaserkit/assets/third-party/halloween-1bit/` and colorized at build time.
