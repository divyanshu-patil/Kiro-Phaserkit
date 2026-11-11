# Graveyard Dash (Application 2)

A real-time 2D physics platformer: **React 19** shell, **Phaser 4** Arcade game, built entirely from **PhaserKit** parts the way a
third-party game would use them (plain scene config, kit helpers, shared component catalog, shared UI kit, shared audio layer).
Wisp, a lantern-carrying kid, crosses four haunted worlds (8 levels, 3 souls each, a boss) before dawn.

## Run

```bash
npm run dev -w apps/platformer      # http://localhost:3002  (add ?level=N to jump into level N)
npm run build -w apps/platformer
node scripts/verify-no-block-logic.mjs && npx vitest run apps/platformer
```

## Controls

| Input | Action |
|---|---|
| Arrows / A D | run (momentum, air control, ice slides, conveyors carry you) |
| Space / Z / W / Up | jump (hold = higher, tap = hop; 90 ms coyote time, 110 ms jump buffer; swim stroke in water) |
| Esc / P | pause (also pauses when the tab is hidden) |
| On-screen buttons (< 768 px) | left / right / jump, sent as held-input commands |

Stomp bats and skeletons (stomp bounce; hold jump for more), blast things with explosive barrels, hearts: 3, damage = knockback +
900 ms i-frames; spikes, fire and falling cost a heart and respawn at the last lantern (under 0.5 s).

## Enemies

| Enemy | Behaviour | How to beat it |
|---|---|---|
| Bat | sine-wave flyer, 350 ms shake telegraph then swoops when you are below it | stomp, explosion; crystal field stuns |
| Skeleton | patrols, winds up 350 ms, charges | stomp (even while charging), explosion |
| Ghost | drifts toward you only when you face away; freezes when looked at | never defeated: look at it, explosion or crystal stuns it |
| Gravedigger (boss) | throws lit barrels (telegraphed), 3 phases, speeds up | only explosions hurt him: bait a barrel next to him; crystals stun; defeating him opens the gate |

## Architecture

```text
React shell (App.tsx, ui/)   screens, progress (localStorage), audio controller, @phaserkit/react/ui kit
      |  DashSnapshot / DashEvent (boundaries only)       ^  DashCommand (pause, restart, held touch input)
      v                                                    |
GameBridge (phaserkit/bridge)
      |
DashScene.ts   plain scene CONFIG from a factory (no class); one `run.ts` per level
   run.ts      createPlatformerRuntime + addTiles/addMany, moving platforms, checkpoints, camera, fixed-step sim on WORLD_STEP
   player.ts   stepPlayer (physics.ts) over an Arcade sprite; foes.ts  pure AI (enemies.ts) over actor sprites
   audio.ts    createAudioController + createWebAudioPlayer, DASH_AUDIO_MAP (events -> sounds)
```

- React owns screens, progress and audio prefs, never gameplay state. Snapshots are published only on level start, damage, collect,
  checkpoint, pause/resume, win and the integer-second timer (a test asserts no per-frame publishing).
- Fixed 60 Hz simulation runs on Arcade's `WORLD_STEP`, so physics feel does not depend on the display refresh rate.
- Only `src/skin.ts` names shared component ids (terrain legend, art overrides, actor frames). `node scripts/verify-no-block-logic.mjs`
  keeps the rest of the app free of component ids.
- Audio: every sound is routed through the AudioMap by event name (`stepped`, `jumped`, `launched`, `exploded`, `door_opened`, ...);
  per-world music (`graveyard-1..4`), `boss` and `menu` cross-fade; resumed on the first gesture; disposed with the app.
- Night mood is scene lighting (dark wash, lantern glow, glowing torches/crystals/souls, parallax moon/stars/hills/fog); shared
  components keep exactly the kit's art so they look identical in Elemental Escape.

## Shared components vs Elemental Escape

Both games use the same definitions from `phaserkit/components`; each interprets them in its own adapter.

| Component | Graveyard Dash (real time) | Elemental Escape (turn based) |
|---|---|---|
| crate | pushable Arcade body, weighs plates, burns | pushed one cell, fills water, burns |
| explosive-barrel | explodes on fire/torch; radial impulse + damage; boss ammo | ignited by fire/laser; 3x3 blast |
| spring | impulse upward | launch up to N cells |
| conveyor / ice | belt momentum / low friction | one cell per turn / slide |
| fire, spikes, water | damage + respawn, swim zone | lethal / impassable |
| pressure-plate, door | overlap + weight -> channel -> gate | same data, turn-resolved |
| portal | teleport with velocity, 500 ms cooldown | cell teleport |
| magnetic-object, magnet-block | force field on metal bodies | pull along a line |
| charged-crystal (plugin) | pulsing field: stuns enemies, powers plates | powers receivers, shoves metal |
| cracked-wall, brush, frost-vent, spark | broken by blasts, soul pickup | same |

Game-specific (not shared): player, enemies, moving platforms, checkpoints, goal gate, souls scoring.

## Levels

World 1 Moonlit Gate: 1 Run, 2 Crates & Springs. World 2 Drowned Crypt: 3 Swim, 4 Conveyor Cathedral. World 3 Powder Vault:
5 Boom Barrels, 6 Portals. World 4 Storm Chapel: 7 Magnet Chapel, 8 The Gravedigger. Levels are tile + object layers
(`src/levels/`), validated with zod before mount; `src/game/reach.ts` checks every required jump with the PHYSICS numbers.

Scripted input replay (real input path, real browser): `node scripts/replay-script.mjs 1 '[[13,300],[26.3,150],[28.5,480],[36.2,380]]'`
completes level 1 (see docs for status of the other levels). Screenshots: `node scripts/dash-screenshots.mjs`.

## Credits

- Art: Kenney Pixel Platformer, Tiny Dungeon and Background packs (CC0), plus generated element sprites from this repo (CC0).
- Sound: Kenney New Platformer SFX (CC0) and original procedural recipes; music: original note patterns played by the kit's sequencer.
- Built with Phaser 4, React 19 and PhaserKit.
