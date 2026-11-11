# Design: Platformer Game

## Overview
Graveyard Dash is a React web application with an embedded Phaser game. React renders the title screen, level select, HUD, pause/win/death overlays and touch controls. A Phaser scene owns the real-time world: `buildLevel` creates tiles, colliders, zones and the player; Arcade Physics runs the loop. A typed bridge delivers low-frequency snapshots and meaningful events to React and forwards UI commands back.

The app does not implement block behavior and does not render the game world with React.

## Architecture
```text
apps/platformer/
  index.html
  vite.config.ts                  # Vite + @vitejs/plugin-react
  tsconfig.json
  src/
    main.tsx                      # React root
    App.tsx                       # menus, HUD, overlays, touch controls
    ui/
      Menu.tsx                    # title + level select
      Hud.tsx                     # level, seconds, deaths
      Overlays.tsx                # pause, death, win, error
      TouchControls.tsx           # left/right/jump held input
    game/
      config.ts                   # Phaser game config factory (Arcade)
      DashScene.ts                # Phaser scene using buildLevel
      bridge.ts                   # typed snapshot/event/command bridge
      levels.ts                   # level payloads and progression
    levels/
      01-graveyard.json ... 04-melt.json
    levels.ts                     # load + parseLevel validation
    skin.ts                       # blockId -> texture/shape (only block id mapping)
    test/
      levels.test.ts              # parse + cross-mode validity + Properties 1 and 4
      app.test.tsx                # React shell + real Phaser smoke test
```

## Layer and data flow
```text
React App
  ├─ renders Menu / Hud / Overlays / TouchControls
  ├─ creates GameBridge<DashSnapshot, DashEvent, DashCommand>
  └─ renders <PhaserGame config={createGameConfig()} bridge={bridge} />

PhaserGame (@phaserkit/react)
  └─ creates/destroys Phaser.Game and mounts DashScene

DashScene (Phaser)
  ├─ calls buildLevel(scene, level, registry, rules, { skin, inputX, tickMs })
  ├─ reads real-time keyboard; merges React touch state
  ├─ owns player body, camera, timers and level state
  ├─ listens to handle.events: died, level_complete, tiles_changed
  └─ bridge.publish(...) at level/status/integer-second boundaries

React HUD / overlays
  └─ useGameSnapshot(bridge) + useGameEvent(bridge, ...)
```

React never receives a per-frame callback or a physics body. Keyboard input stays in Phaser for latency; React touch buttons publish held-input commands that the scene merges into its input state.

## Bridge contract
```ts
import type { Change } from 'phaserkit';

export interface DashSnapshot {
  levelIndex: number;
  levelName: string;
  status: 'loading' | 'playing' | 'paused' | 'dead' | 'won' | 'error';
  deaths: number;
  elapsedSeconds: number;
  hint?: string;
}

export type DashEvent =
  | { type: 'died'; cause: string }
  | { type: 'level_complete'; seconds: number; deaths: number }
  | { type: 'tiles_changed'; changes: Change[] }
  | { type: 'error'; message: string };

export type DashCommand =
  | { type: 'start-level'; index: number }
  | { type: 'restart' }
  | { type: 'next-level' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'touch'; control: 'left' | 'right' | 'jump'; pressed: boolean };
```

`createGameBridge` comes from `phaserkit/bridge`; React hooks come from `@phaserkit/react`. Both the scene and React import only public entry points.

## Scene responsibilities
- Load a validated level, build it with `buildLevel`, and keep the returned `player`, `events` and `destroy` handle.
- Provide `inputX` by combining keyboard state (A/D or arrows) with React touch left/right state. Jump is applied to the player body on Space or a touch jump press when grounded; jump is app control, not block behavior.
- Set up camera bounds and `startFollow` on the player.
- Subscribe to `died`, `level_complete`, `tiles_changed`; update deaths/time/status and publish events/snapshots.
- Forward `restart`, `next-level`, `start-level`, `pause`, `resume` and touch commands.
- On pause, pause physics/input and publish a `paused` snapshot; on resume, restore.
- Publish elapsed-time snapshots only when the displayed integer second changes. Death, completion, pause and level changes publish immediately.
- On scene shutdown, unsubscribe scene listeners, stop timers and call the `buildLevel` destroy handle.
- Keep level/player/physics state authoritative. React only stores the last snapshot.

## React responsibilities
- Load and validate all four levels with `parseLevel` before mounting; invalid data produces an error overlay and no game.
- Render the title screen, level select, HUD, pause/death/win/error overlays and touch controls.
- `Hud` uses `useGameSnapshot(bridge)` and displays level, integer seconds and deaths.
- `Overlays` dispatches `restart`, `next-level` and `resume` commands.
- `TouchControls` sends `touch` commands with `pressed: true/false` on pointer down/up/cancel/leave; it also clears held state on unmount.
- The app never calls `buildLevel`, never touches the player body, and never recreates the game for ordinary UI changes.

## Rendering and skin
- `buildLevel` draws solid blocks as static tiles and non-solid blocks as overlap zones. `skin.ts` maps block ids to texture keys or shape descriptors.
- A missing skin entry falls back to a neutral tile plus a console warning.
- `tiles_changed` triggers a short Phaser flash/particle on the changed cells.
- React overlays are DOM elements above the canvas; they do not render the world.

## Lifecycle
1. React validates levels and creates the bridge.
2. `<PhaserGame>` creates the game after the container exists; `DashScene.create` builds the first level.
3. Keyboard/touch commands and physics run inside Phaser.
4. Low-frequency snapshots drive the React HUD and overlays.
5. On unmount or level change, scene listeners and the `buildLevel` handle are destroyed; `<PhaserGame>` destroys the game/canvas.
6. Strict Mode double mounting is handled by the integration; only the second game may remain active.

## Error handling
- Invalid level data: React error overlay with `PhaserKitError` code/message; no game mount.
- `buildLevel` failure or missing adapter effect: publish an error event and show a React fallback with retry.
- Phaser boot failure: integration calls `onError`; error boundary shows a retry button.
- Missing skin entry: fallback visual plus warning.
- Commands before the scene is ready are ignored; controls are disabled until status is `playing` or `paused`.

## Testing strategy
- `levels.test.ts`: every level parses with the built-in registry; loading either game's level with the other adapter produces a valid world (may be unwinnable).
- React shell tests: snapshot-driven HUD, overlay commands, touch pressed/released semantics, cleanup of held input.
- Real Phaser smoke test: mount `<PhaserGame>` with `DashScene` and a tiny level; assert scene ready, a snapshot arrives, pause/resume works, and unmount destroys the game/canvas.
- Manual checklist from the platformer adapter spec: ice slide, spring, fire/spikes death, water buoyancy, conveyor drift, timed melt.
- `npm run verify:reuse` for `.ts`/`.tsx`.
- Performance check: instrument snapshot publication over several seconds and assert elapsed-time snapshots do not fire per frame.

## Correctness Properties
### Property 1: Levels are valid
_For any_ shipped platformer level file, `parseLevel` SHALL succeed with the built-in registry.
**Validates: Requirements 3.1, 3.4**

### Property 2: Apps stay logic-free
_For any_ file under `apps/platformer/src` except `skin.ts`, the reuse script SHALL find no block-id literals, including `.tsx` files.
**Validates: Requirements 2.1, 2.4, 4.1, 5.1**

### Property 3: React does not receive per-frame state
_For any_ one-second interval of play, elapsed-time snapshot publication SHALL occur at most once per displayed second; physics and player state SHALL remain inside Phaser.
**Validates: Requirements 1.5, 1.6, 6.4, 6.6**

### Property 4: Same data, both modes
_For any_ shipped level of either game, loading it with the other adapter SHALL produce a valid world (it may be unwinnable but never invalid).
**Validates: Requirements 3.1, 4.1**

### Property 5: Cleanup is complete
_For any_ mount/unmount cycle, the game instance, canvas, scene listeners, input handlers and React subscriptions SHALL be removed.
**Validates: Requirements 5.1, 6.3**
