# PhaserKit Product & Game Design (v2: Elemental Escape + Graveyard Dash)

Status: authoritative design for Specs 07, 08, 09, 10. Supersedes the "Crypt Slide" direction.
Implementation checklists live in `.kiro/specs/*/tasks.md`; this file is the shared source of truth.


## 0. Positioning rule: PhaserKit is "drei for Phaser" (binding)

Phaser provides the engine (like three.js); PhaserKit provides ready-made, highly customizable gameplay components on top (like drei). Consequences:
1. **Plain Phaser stays plain.** No base `Scene` subclass, no custom game loop, no config takeover, no required bootstrapping. Everything is opt-in functions that take an ordinary `Phaser.Scene` the developer already owns.
2. **Return real Phaser objects.** Components expose their `Phaser.GameObjects.Sprite`/`Arcade.Body` (`handle.sprite`, `handle.body`) so users can tween, add physics colliders, change depth, destroy, etc. with normal Phaser APIs.
3. **Zero-config defaults, everything overridable.** `preloadDefaultAssets(scene)` + a one-liner places a polished component; skin, animation, sounds, behavior params, collision and handlers can each be overridden per component or globally. Default art/audio ship with the kit.
4. **No lock-in.** Pure core (`phaserkit`, `phaserkit/grid`, `phaserkit/components`, `phaserkit/audio`) works without Phaser; the Phaser helpers (`phaserkit/platformer`, `phaserkit/skin`, grid view) can be used piecemeal. A game may use only the crate and spring and write everything else in plain Phaser.
5. **Backward compatible.** Existing block/registry/grid/platformer/MCP/conformance APIs and tests are never broken; new APIs are additive. Phaser stays an optional peer (`^4`), tested against the installed 4.x.
6. Typical use (target API, platformer): 
   ```ts
   preloadDefaultAssets(this);                       // in preload(), your own scene
   const kit = createPlatformerRuntime(this, { registry });   // in create()
   const crate = kit.add('crate', 200, 100);          // -> { sprite, body, props, on(event) }
   this.physics.add.collider(player, crate.sprite);   // plain Phaser still works
   kit.add('charged-crystal', 400, 120, { radius: 3 });
   kit.on('exploded', (e) => this.cameras.main.shake(120)); // events for your own logic
   ```
   Grid: `const view = createGridView(this, scene, { skin })` renders and animates a `GridScene` into the user's scene; `view.play(events)`.
7. Games in this repo (Elemental Escape, Graveyard Dash) are written exactly like third-party games would be, which is the proof.

## 1. Vision

PhaserKit proves one claim: **define a gameplay component once, and two different genres use it.**
Two shipped games and a developer playground make that visible.

| Surface | Genre | Runtime adapter | Folder |
|---|---|---|---|
| Elemental Escape | Turn-based grid puzzle adventure | grid | `apps/puzzle-game` |
| Graveyard Dash | Real-time physics platformer | platformer (Phaser Arcade) | `apps/platformer` |
| Component Playground | Developer showcase, not a game | both | `playground/` |

Folder names are kept (steering, scripts and hooks reference them); product names change.

Design priorities, in order: player enjoyment, clarity of cause and effect, reuse proof, component count.
Both games are React shells embedding Phaser; React never owns the loop.

## 2. Research-derived principles (applied, nothing copied)

Genre references studied conceptually: Baba Is You / Patrick's Parabox / Stephen's Sausage Roll / Cosmic Express style
(tiny rule sets, deep combination), Chip's Challenge / Sokoban (push + hazards), Celeste / Super Meat Boy / Rayman Legends
(tight controls, instant retry, generous assist), Fireboy & Watergirl (elemental gates), Noita (element reactions), Limbo/Inside
(physics objects as puzzles).

Applied principles:
1. **One new idea per level, then combine.** Intro level shows a mechanic in a safe room; the next level makes it a decision.
2. **Show the rule before it can kill.** First encounter of a hazard is non-lethal or telegraphed.
3. **Undo is free** (grid). Unlimited undo + instant restart; moves count only toward an optional par star.
4. **Platformer feel budget:** coyote time (90 ms), jump buffer (110 ms), variable jump height, apex gravity, fixed acceleration/decel,
   forgiving hitboxes (player body smaller than sprite), invulnerability frames, checkpoints every ~25 s of play, respawn < 600 ms.
5. **Every action answers visually and audibly within one frame/turn:** squash, particles, flash, camera nudge, SFX.
6. **Difficulty by combination not by obscurity**; optional collectibles carry the hard variants.
7. **Fairness:** enemies telegraph (wind-up 350 ms), damage is knockback + i-frames, never instant unless spikes/fire (and those are visible).

## 3. Elemental Escape (turn-based)

**Fantasy:** a young alchemist, Ember, escapes a collapsing elemental vault, one room at a time.
**Loop:** read room → plan with free undo → act (each key = one turn) → watch the chain reaction resolve → reach the exit stairs (optionally collecting 3 Sparks and beating par).
**Identity:** warm dungeon torchlight (Tiny Dungeon art), cool ice/blue and orange fire accents, chunky UI with brass frames.

### 3.1 Turn resolution (deterministic; one function `resolveTurn`)
Phases in fixed order; every phase is a list of behaviors registered through the shared behavior contract (section 7):

1. `input` player step (or push: an object in the target cell moves 1 cell if the cell beyond is free and enterable; no chains).
2. `motion` surfaces: slide (ice), conveyors (move player and objects one cell), springs (launch up to N cells), magnets pull/push.
3. `elements` tile rules (fire/water/ice via the interaction engine) and object reactions (ignite, burn, freeze, melt).
4. `fields` laser trace and crystal fields (derived, recomputed from scratch each turn).
5. `mechanisms` pressure plates → powered set → doors/gates; portals.
6. `resolve` explosions (queued, resolved breadth-first, max 8 waves), hazards, pickups, goal, status.

All phases are pure functions of the previous scene plus input. No randomness, no clocks. Scene is JSON-serializable (history = array of scenes).

### 3.2 Components used in Elemental Escape
Fire, Water, Ice, Explosive Barrel, Crate, Pressure Plate, Door, Conveyor, Spring, Hazard (spikes), Portal, Magnetic Object,
plus **Laser Emitter, Mirror, Receiver** (grid-only components in the same schema), **Cracked Wall**, **Brush** (flammable floor), **Frost Vent**,
**Spark** (collectible), **Charged Crystal** (custom component, section 8).

### 3.3 Interaction table (grid)
| Cause | Target | Result |
|---|---|---|
| Fire tile adjacent | Brush floor | becomes Fire (spreads one cell/turn) |
| Fire adjacent | Crate | crate burns (removed), leaves Fire |
| Fire/explosion/laser | Barrel | detonates |
| Water adjacent | Fire | extinguished (existing rule) |
| Fire adjacent | Ice | melts to Water (existing rule) |
| Frost Vent adjacent | Water | freezes to Ice |
| Crate pushed into Water | Water | crate sinks, cell becomes Floor ("bridge") |
| Barrel explosion (radius 1, 3x3) | Cracked Wall, Crate, Brush | destroyed; chains to other barrels; kills player in radius |
| Crate or player on Plate | Door/Gate with same `channel` | open while powered |
| Laser hits Mirror | beam | reflects 90° (`/` or `\`) |
| Laser hits Receiver | Door/Gate channel | powered |
| Laser hits Crate/Wall/Door | beam | blocked |
| Magnet Block active | Magnetic objects in line (range 3) | pulled one cell toward it |
| Charged Crystal | Magnetic objects / Plates / Receivers in radius | energises them (custom, §8) |

Player dies on Fire, Spikes, explosion radius, (and is blocked by Water, Walls, closed Doors, Cracked Walls).

### 3.4 Campaign: 4 worlds, 16 levels (every level has `purpose`, `objective`, `introduces`, `combines`, `solution`, `par`, `difficulty`, `optional`, `learns`)

World 1 — **Cinder Cellar** (tutorial; warm brick): 1 *First Steps* (move, exit), 2 *Heavy Lifting* (push crate), 3 *Hold the Door* (plate+crate+door), 4 *Mind the Spikes* (hazard, route choice), 5 *Fire & Brush* (fire spreads on brush to open path; first fire).
World 2 — **Frost Vault** (blue stone): 6 *Slippery Slope* (ice slide), 7 *Thaw* (fire melts ice → water; crate fills water), 8 *Cold Snap* (frost vent freezes a water gap), 9 *Conveyor Shuffle* (conveyors + spring + crate-on-plate).
World 3 — **Powder Foundry** (dark red): 10 *Fuse* (push barrel to cracked wall, ignite), 11 *Chain Reaction* (two barrels, one ignition), 12 *Portal Hop* (portals + barrel), 13 *Wet Powder* (water vs fire vs barrel ordering).
World 4 — **Arc Sanctum** (violet): 14 *Beam Me Up* (laser+receiver), 15 *Mirror Maze* (mirrors + crate blocker), 16 *Grand Alembic* (finale: magnets + crystal + laser + barrel + plate).
Each level: 3 optional **Sparks**; star 1 = finish, star 2 = all Sparks, star 3 = ≤ par moves. Progress in `localStorage` (React owns persistence).
Solvability is machine-checked: `solutions.test.ts` replays each `solution` and a BFS solver proves reachability and computes the minimal move count (par).

## 4. Graveyard Dash (real-time)

**Fantasy:** Wisp, a lantern-carrying kid, crosses a haunted graveyard before dawn.
**Loop:** run/jump through hazards, use physics objects (crates, barrels, springs, magnets, conveyors), stomp or blast enemies, hit checkpoints, collect Souls (optional), reach the gate.
**Identity:** moonlit night, deep purple/teal sky with parallax hills, orange lantern light, Kenney pixel platformer terrain tinted for night, tombstones and bats/ghosts/skeletons.

### 4.1 Physics model (Arcade, fixed parameters in one `PHYSICS` config)
gravity 1600; run accel 1800, max 220, ground drag 1600, air control 0.65; jump v -520, release cut 0.45, coyote 90 ms, buffer 110 ms; stomp bounce -380;
knockback (±260, -240) with 900 ms i-frames; max fall speed 700; player body 12x16 inside 18px art.

### 4.2 Components used in Graveyard Dash
Explosive Barrel, Crate, Fire (torch hazards), Water (swim pools), Ice (slippery block, melts by fire), Spring, Conveyor, Pressure Plate, Door, Portal,
Magnetic Object (metal crate pulled by Magnet), Hazard (spikes), **Charged Crystal** (electric field repels/pulls metal crates and stuns enemies), plus
Moving Platform, Checkpoint, Soul (collectible), Goal Gate (game-specific, not shared).

Enemies (distinct): **Bat** (sine-wave flyer, swoops when player under it), **Skeleton** (patrols, charges after wind-up, vulnerable to stomp and explosions),
**Ghost** (floats toward the player when player faces away; stops when looked at; only barrel/crystal stun it), **Boss: Gravedigger** (finale: throws barrels back, vulnerable only to explosions, 3 hits).

### 4.3 Campaign: 4 worlds, 8 levels + boss
World 1 **Moonlit Gate**: 1 *Run* (controls tutorial: move/jump/coyote), 2 *Crates & Springs* (push crate, spring, checkpoint, first bat).
World 2 **Drowned Crypt**: 3 *Swim* (water, ice platform formed by freezing, torch), 4 *Conveyor Cathedral* (conveyors, plates, doors, skeletons).
World 3 **Powder Vault**: 5 *Boom Barrels* (barrels vs skeletons and cracked walls), 6 *Portals* (portals + moving platforms).
World 4 **Storm Chapel**: 7 *Magnet Chapel* (magnet + metal crates + crystal field), 8 *The Gravedigger* (boss).
Each level has 3 Souls, 1–3 checkpoints, a par time, and a designed teaching beat in the first screen.
Beatability is checked by a pure **kinematic reachability test** (`testing/kinematic`) for every required jump plus a Playwright full-level run via recorded input scripts.

## 5. Component schema (public contract; section 7 for adapters)

```ts
interface ComponentDef {
  id: string;                  // kebab-case, globally unique
  name: string; category: 'object'|'surface'|'element'|'hazard'|'mechanism'|'field'|'collectible';
  kind: 'tile' | 'object';     // grid: terrain cell vs. entity; platformer: static tile vs. body
  tags: string[];              // 'flammable','metal','wood','fire','water','explosive',...
  visual: { asset: string; frame?: string|number; animations?: Record<string, AnimDef>; scale?; origin?; tint? }; // LOGICAL asset ids
  collision: { solid: boolean; pushable?: boolean; mass?: number; bounce?: number; friction?: number; shape?: 'cell'|'box'|'circle'; size?: [number, number] };
  behaviors: { kind: string; params?: Record<string, unknown> }[]; // serializable only
  properties?: Record<string, PropSpec>;  // custom per-instance config (channel, direction, radius...)
  events?: string[];           // event names the component may emit
  adapters?: { grid?: 'full'|'none'; platformer?: 'full'|'none'; reason?: string };
}
```
Behavior kinds are looked up in the **BehaviorRegistry**; each kind has a param schema and optional adapter handlers.

## 6. Shared component catalog (definition once, `packages/phaserkit/src/components/catalog/*`)

| id | grid interpretation | platformer interpretation | used in |
|---|---|---|---|
| explosive-barrel | pushable object; ignited by fire/laser/explosion; 3x3 blast destroys cracked walls, crates, kills player; chains | dynamic body; ignites on fire overlap or hard impact; radial impulse and damage; breaks cracked walls | both |
| crate | pushable; fills water; holds plates; blocks lasers; burns | dynamic body; pushable; weighs plates; burns; metal variant magnetic | both |
| fire | tile hazard; spreads on flammable; melts ice; extinguished by water | animated hazard zone; ignites barrels/crates; melts ice platforms (timer) | both |
| water | impassable liquid; crate fills it; extinguishes fire | swim zone: drag + buoyancy; extinguishes fire | both |
| ice | slide surface; melts near fire; frost vent creates it | low-friction static block; melts to water near fire | both |
| spring | launches up to power cells | impulse upward | both |
| conveyor | moves player + objects 1 cell/turn | surface velocity | both |
| pressure-plate | powered while an entity (player/crate/barrel) is on it | overlap trigger, held by weight | both |
| door | opens while its channel is powered | static body toggles | both |
| portal | pairs by `channel`; teleports entering entity, exit cell must be free | pairs by `channel`; velocity preserved, cooldown 500 ms | both |
| magnetic-object | pulled/pushed by magnets in line | metal body affected by magnet force field | both |
| hazard | lethal tile (spikes) | lethal overlap with damage/knockback | both |

## 7. Adapter extension contract

```ts
const reg = createComponentRegistry();            // pure core (phaserkit)
reg.defineBehavior({ kind, params: ParamSpec[], grid?: GridBehavior, platformer?: PlatformerBehavior });
reg.registerComponent(def);                       // validates: behaviors known, params valid, adapter coverage declared
reg.use(plugin);                                  // plugin = { components?: ComponentDef[], behaviors?: BehaviorDef[] }

GridBehavior      = { phase: 'motion'|'elements'|'fields'|'mechanisms'|'resolve'; order?: number; run(ctx: GridBehaviorContext): void }
PlatformerBehavior= { create?(ctx); update?(ctx, dt); onOverlap?(ctx, other); onCollide?(ctx, other); onEvent?(ctx, ev); destroy?(ctx) }
```
Rules:
- `GridBehavior` handlers are pure (`ctx` exposes draft scene helpers, `emit`, `queueExplosion`, `isPowered`); no Phaser, no randomness.
- `PlatformerBehavior` handlers live in the Phaser runtime entry (`phaserkit/platformer`), receive an `owner` wrapper, never import React.
- Built-in behaviors are registered through this same public contract (no private fast path).
- A component whose behavior lacks a handler for an adapter must declare `adapters.<x>: 'none'` with a `reason`; otherwise registration fails with `ADAPTER_COVERAGE_MISSING`.
- Games contain **no `switch (component.id)`**. Game-specific code supplies only presentation (skin: logical asset → texture/frame/animation/sfx).
- `verify:reuse` scans app code for component ids outside `skin.ts` and level data.

## 8. Custom component: Charged Crystal (one definition, two interpretations)

Definition (data, `packages/phaserkit/src/components/catalog/charged-crystal.ts`) registered via the **public plugin API** (`reg.use(chargedCrystalPlugin)`),
no core edits. Params: `radius` (cells/px), `polarity` ('attract'|'repel'|'power'), `strength`.

- **Grid handler** (`fields` phase): each turn, for every crystal, in radius (Chebyshev) it powers plates/receivers/doors on matching `channel`,
  and shoves `metal`-tagged objects one cell toward/away from it along the dominant axis if free. Deterministic order by (y,x).
- **Platformer handler**: creates a pulsing field zone; each frame applies force to `metal` bodies (and stuns enemies for 1.2 s) inside radius; powers plates/doors on same `channel`.
Used in Elemental Escape level 16 and 14 (power a receiver) and Graveyard Dash level 7 and 8 (boss stun). The playground shows both side by side.

## 9. Audio architecture

`packages/phaserkit/src/audio/` (pure, no Web Audio): `AudioMap` (gameplay event → sound id), `SoundSpec` (id, file or synth recipe, bus `sfx|music`, volume, cooldownMs, variants),
`createAudioController(deps)` with injected `Player` and `Storage`: buses `master/music/sfx`, mute, persisted prefs (`phaserkit:audio:<game>`), per-sound cooldown (anti-spam), music crossfade by track id, `dispose()`.
Phaser runtime `createPhaserAudioPlayer(scene.sound)` plays loaded `.ogg`/`.wav`; a `SynthPlayer` (Web Audio) renders procedural recipes (original SFX) and a pattern-sequenced music loop.
Components never call audio: behaviors **emit events** (`ignite`, `explode`, `push`, `door_open` ...); each game provides an `AudioMap` binding events → sound ids.
Scenes call `audio.dispose()` on shutdown. React owns the volume/mute UI and writes through the bridge `set-audio` command.

Sources: existing Kenney `new-platformer-sfx_*.ogg` (CC0) mapped to jump, coin, hurt, select, throw, magic, bump, disappear, gem;
all other SFX (push, slide, fire, water, ice, explosion, plate, door, portal, boom, checkpoint, victory, fail, UI) are **original procedural recipes** (CC0, authored in this repo, `apps/*/src/audio/sfx.ts`).
Music: original procedural loops per world (generated by the sequencer from note patterns); documented in `docs/ASSETS.md`.

## 10. Asset plan

Existing assets are used first (see `docs/ASSETS.md` for the full inventory and mapping).

| Need | Source | Action |
|---|---|---|
| Elemental Escape: hero, skeleton/ghost/bat, walls, floors, doors, chests, crates, barrel, potions, grates | `assets/default/tilesets/dungeon/tiny-dungeon-tilemap_packed.png` (16px, 12x11) | load as spritesheet 16x16, no slicing |
| Graveyard terrain, platforms, ladders, spikes, coins, springs, flags | `tilesets/platformer/pixel-platformer-tilemap_packed.png` (18px, 20x9) | spritesheet; night tint |
| Player/enemies (platformer) | `characters/platformer/pixel-platformer-tilemap-characters_packed.png` (24px, 9x3) + dungeon sheet for skeleton/ghost/bat | spritesheet + registered animations; extra squash/flip tweens |
| Backgrounds | `backgrounds/platformer/pixel-platformer-tilemap-backgrounds_packed.png` + procedural sky/hills gradients | parallax layers, tinted |
| Existing SFX | `audio/new-platformer-sfx_*.ogg` (10) | map to events |
| **Missing**: fire, water, ice, frost vent, brush, cracked wall, explosion, portal, laser, mirror, receiver, magnet, plate, crystal, spark, UI frame/icons, particles | **generated** by `scripts/generate-assets.ts` into `packages/phaserkit/assets/generated/` (16x16 / 18x18 frames matching Kenney outline + palette) | pixel-art frames defined in code, packed into sheets with a JSON frame map |
| Missing audio beyond the 10 oggs | procedural synthesis | `SynthPlayer` recipes (runtime), optional WAV render script |

Generated art is committed with its generator and recorded in `ASSET_MANIFEST.json` (`source: "generated"`, license CC0 original).

## 11. Animations

Elemental Escape: hero idle bob (tween), step hop, push lean, death spin/fade, victory jump; fire 4-frame flicker (generated), water 4-frame ripple, ice sparkle, barrel fuse flash + explosion 6-frame burst,
portal swirl 4 frames, laser beam shimmer, door slide, plate depress, crystal pulse.
Graveyard Dash: player idle/run(2-frame)/jump/fall/hit/duck/climb states from the character sheet; enemy walk/flap/charge/hit; torch flicker, water surface, checkpoint lantern light-up, soul bob, boss telegraph.
All registered via a `registerAnimations(scene, table)` helper from a data table (name, asset, frames, fps, repeat, origin).

## 12. UX flows (React shell)

Title → (Continue / Level Select / Settings / Credits). Level Select shows world tabs, stars, locked state. Gameplay HUD: level name, moves/par or time, sparks/souls, hearts (platformer),
undo/restart/pause. Pause: Resume, Restart, Settings (music/SFX sliders, mute), Quit. Victory: stars, stats, Next/Replay/Menu with animated count-up. Failure: cause + Restart (grid), death flash + instant respawn (platformer).
Transitions: iris/fade between scenes (CSS + scene fade). Keyboard-first, on-screen touch controls < 768px, responsive canvas (Scale FIT).

## 13. Component Playground (`playground/`)

React + two `<PhaserGame>` previews (grid + platformer). Panels: **Catalog** (all components, tags, badges per adapter), **Scene** (paint components on a shared 16x10 layout; both previews rebuild from the same data),
**Inspector** (edit `properties` and behavior params live, validated by the registry), **Interactions** (read-only rule table + step button), **Custom component** (live registration of "Charged Crystal" via `reg.use`, then place it in both previews),
**Conformance** result per component. No backend; static build.

## 14. Testing & acceptance

Automated: component schema/registry (incl. adapter coverage, duplicate, invalid params), shared-component reuse (same def object resolved by both adapters), grid engine per mechanic + determinism property (same input ⇒ same output),
solver proves every level solvable and matches `par`, platformer adapter handlers (pure parts) and kinematic reachability for required jumps, audio map/controller (throttle, persistence, mute, dispose),
event dispatch, lifecycle cleanup (real Phaser smoke tests per app), level validation, verify:reuse, conformance CLI.
Manual/Browser (Playwright/Chrome): title → level select → play level → mechanic → victory/failure → pause/settings/volume; mobile viewport; same custom component in both games; screenshots in `docs/screenshots/`.
Definition of done: section 16 of the task brief (see Spec 10 requirements 9–12).
