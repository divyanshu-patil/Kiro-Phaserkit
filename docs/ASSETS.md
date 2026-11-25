# PhaserKit assets

All art and sound ships in `packages/phaserkit/assets/`. `default/` is third-party CC0 (Kenney) and is never edited; `generated/` is authored in this repo by `scripts/generate-assets.ts` (CC0 original). The machine-readable list is `ASSET_MANIFEST.json`.

## Default presentation (what a game gets for free)

```ts
import { preloadDefaultAssets, registerDefaultAnimations, defaultSkin, animKey } from 'phaserkit/skin';
// preload(): preloadDefaultAssets(this)       // queues 5 sprite sheets + the UI atlas
// create():  registerDefaultAnimations(this)  // kit:<id>:<name> animations (platformer: kit:platformer:<id>:<name>)
const e = defaultSkin.grid['fire'];            // { texture, frame, anims, origin, scale }
this.add.sprite(x, y, e.texture, e.frame).play(animKey('fire', 'idle'));
```

Sizing: draw at `cell / defaultSkin.cell[adapter] * entry.scale` (grid cell = 16 native, platformer cell = 18 native; generated 16px art on the platformer uses scale 18/16). `defaultSkin.nightTint` is a multiply tint for the graveyard.

Audio: `import { defaultSounds, defaultAudioMap, createAudioController } from 'phaserkit/audio'` plus `createWebAudioPlayer` from `phaserkit/audio/web`.

## Inventory of `assets/default/`

| Folder | Files | Contents | Suitability | Used by |
|---|---|---|---|---|
| `tilesets/dungeon/` | 134 png (132 individual 16px tiles, `tiny-dungeon-tilemap.png` spaced, `..._packed.png` 192x176, 12x11) | Tiny Dungeon: floors, brick walls, doors, crates, barrel-in-cage, chests, 15 heroes/monsters, potions, weapons | Excellent for the grid game; the packed sheet is the only one loaded | skin `kit-dungeon`: floor, wall, crate, barrel, hero/player, skeleton, ghost, bat, spider, slime, wizard, chest, potion, sword |
| `tilesets/platformer/` | 498 png (494 individual 18px tiles, spaced + packed `pixel-platformer-tilemap*.png` 360x162 20x9, plus `new-platformer-spritesheet-tiles-{default,double}.png` + xml) | Pixel Platformer terrain, platforms, ladders, coins, gems, hearts, keys, flags, springs, spikes, signs, plants, digits | Excellent for Graveyard Dash | skin `kit-platformer`: floor, wall, crate, spikes, spring, coin, gem, heart, key, checkpoint, ladder |
| `tilesets/blocks/` | 332 png (Marble/Rock/Stone/Sand, each normal + packed + 80 individual) | Pixel Platformer Blocks large block tiles | Optional terrain themes; not wired | unused |
| `characters/platformer/` | 76 png + 45 svg + xml (packed 216x72 24px 9x3; New Platformer default/double sheets; `individual/`; `vector/`) | 5 astronaut colours (idle/walk/jump/duck/climb poses), enemies in the same sheet | Good for the platformer player/enemies | skin `kit-chars`: hero, player, slime, bat |
| `enemies/platformer/` | 62 png + xml | New Platformer enemy poses (barnacle, bee, fish, ...) in spritesheets and individual frames | Usable for extra enemies; not wired | unused |
| `backgrounds/platformer/` | 42 png + 14 svg + xml (packed 192x72, 24px 8x3) | Sky/hill/ground layers in 3 colour themes, clouds | Good parallax layers | skin `kit-bg`: bg-sky, bg-hills, bg-ground (states day/sunset/forest) |
| `audio/` | 10 ogg | Kenney New Platformer SFX: jump, jump-high, coin, hurt, select, throw, magic, bump, disappear, gem | Good UI/platformer feedback | `phaserkit/audio/web` (`kenneySfxUrls`), `defaultSounds` |
| `tilemaps/dungeon/`, `metadata/platformer/` | 2 tmx + tsx, 3 tmx + 2 tsx | Kenney sample maps / Tiled tilesets | Reference only | unused |
| `licenses/` | 4 txt | Kenney CC0 license texts | n/a | n/a |

### Duplicates and unused weight
- Every `tiny-dungeon-tilemap.png`, `pixel-platformer-tilemap.png` and `...-characters.png` exists twice: spaced (1px gaps, 203x186 etc.) and `_packed` (no gaps). Only `_packed` is loaded; the spaced and `individual/` copies are redundant for Phaser (132 + 494 + 72 + 38 + 60 single-tile PNGs are the same pixels as the packed sheets).
- `new-platformer-spritesheet-*-double.*` are 2x-resolution copies of the `-default` sheets (about 2.2 MB); unused.
- `blocks/` (1.3 MB), `enemies/` (372 KB), `vector/` svgs and the Tiled metadata are not referenced by the default skin. Safe to prune in a published package; kept so the source packs stay intact.

## Generated assets (`assets/generated/`)

Regenerate with `npx tsx scripts/generate-assets.ts` (deterministic, no dependencies; PNG encoded with `node:zlib`). Style: 16x16 frames, dark `#3f2631` outline, Tiny Dungeon palette.

`elements.png` (256x64, 16x16 frames, index = row*16+col) with `elements.json`:

| Logical id | Frames (start+count) | Notes |
|---|---|---|
| fire / water / ice | 0+4 / 4+4 / 8+4 | flicker / ripple / sparkle, fps 8 / 4 / 3 |
| frost-vent | 12+2 | mist puff pulse |
| brush, cracked-wall, spikes | 14, 15, 16 | static |
| plate | 17+2 | 0 up, 1 pressed (`states.up/down`) |
| spark | 19+4 | bobbing pickup, also the UI soul icon |
| portal | 23+4 | rotating swirl |
| emitter, mirror | 27, 28 | emitter faces right, mirror is `/` (rotate/flip in code) |
| receiver | 29+2 | off / on |
| magnet | 31+2 | field pulse |
| crystal | 33+3 | idle `[0,1,2,1]` |
| conveyor | 36+4 | arrow right, rotate in code |
| spring | 40+2 | 0 extended, 1 compressed (`launch` = `[1,0]`) |
| door | 42+2 | closed / open |
| explosion | 44+6 | burst then fade |
| smoke, ember, beam | 50+3, 53, 54+2 | particles / laser segment (tile horizontally) |
| metal-crate | 56 | static |

`ui.png` (128x56 Phaser atlas, `ui.json`): `panel`, `button`, `button-down` (24x24 brass 9-slice, corner 8), `heart-full/empty`, `star-full/empty`, `soul`, `arrow-up/right/down/left`, `pause`, `play`, `undo`, `restart`, `sound-on`, `sound-off`.

## Logical id mapping (default skin)

| Logical id | Grid | Platformer |
|---|---|---|
| floor / wall | dungeon 0 / 40 | platformer 122 / 2 |
| cracked-wall, fire, water, ice, brush, frost-vent, magnet, conveyor, plate, door, portal, spark, emitter, mirror, receiver, crystal, metal-crate | generated | generated (scaled 18/16) |
| spikes | generated | platformer 68 |
| crate | dungeon 73 | platformer 26 |
| barrel | dungeon 82 | dungeon 82 |
| spring | generated | platformer 107 (launch 108,107) |
| hero, player | dungeon 85 | characters 0 (idle/run) |
| skeleton, ghost, bat, spider, slime, wizard | dungeon 86, 121, 120, 122, 108, 84 | dungeon (skeleton, ghost, spider, wizard), characters 24-26 (bat), 18-19 (slime) |
| coin, gem, heart, key, checkpoint, ladder | n/a | platformer 151, 67, 44, 27, 111, 51 |
| bg-sky / bg-hills / bg-ground | n/a | backgrounds 0 / 8 / 16 (themes: day, sunset, forest) |
| explosion, smoke, ember, beam | generated | generated |

Note: Tiny Dungeon has no true skeleton; `skeleton` is the bald fighter sprite. Swap in a game skin if a closer match is needed.

## Audio sources and licenses

| Sound | Source | License |
|---|---|---|
| jump, jump-high, coin, hurt, select, throw, magic, bump, disappear, gem | `assets/default/audio/new-platformer-sfx_*.ogg` (Kenney) | CC0 |
| step, push, slide, ignite, water, freeze, ice-break, explosion, plate, door, portal, collect, puzzle-complete, victory, fail, ui-hover, ui-click, land, damage, enemy-defeat, crate-scrape, spring, hazard-sizzle, checkpoint, death, respawn | `packages/phaserkit/src/audio/synth-recipes.ts` (oscillator/noise envelopes, rendered live by Web Audio) | CC0 original (authored in this repo) |
| Music: menu, cellar, frost, foundry, sanctum, graveyard-1..4, boss | same file: note patterns (bass + lead + arpeggio) played by the step sequencer in `audio/web.ts`, crossfaded on switch | CC0 original (authored in this repo) |

Event to sound mapping: `defaultAudioMap` in `synth-recipes.ts` (spread and override per game).

## Theme packs (`assets/themes/`, `assets/third-party/`)

`themes/<halloween|frost>/<sheet>.png` are generated by `scripts/generate-themes.ts` from the default sheets (same size and frame layout). Halloween also colorizes 14 sprites from the **1-Bit Graveyard Pixel Art Asset Pack** (https://opengameart.org/content/1-bit-graveyard-pixel-art-asset-pack, **CC0**), stored unmodified in `third-party/halloween-1bit/` with `LICENSE.md`. Details: `docs/themes.md`.

## Fonts

Elemental Escape bundles **Pixelify Sans** (`apps/puzzle-game/src/fonts/PixelifySans.ttf`, variable weight 400-700) via a local `@font-face`, so there is no network font dependency. License: SIL Open Font License 1.1 (`apps/puzzle-game/src/fonts/OFL.txt`), copyright 2021 The Pixelify Sans Project Authors. The CSS stack falls back to Trebuchet MS / system UI fonts.

## Generated additions (Elemental Escape polish)

`elements.png` gained `exit` (57+4, glowing stairs hatch, fps 6) and `torch` (61+3, wall torch flame, fps 8), skinned for both adapters. The grid view also uses Tiny Dungeon frames 0/1/12/13/24/25 (floor variety), 48-53 (sand floor, tinted per world), 40/57/58/59 (wall variants) and 29 (banner).
