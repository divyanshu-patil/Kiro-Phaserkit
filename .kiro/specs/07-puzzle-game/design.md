# Design: Puzzle Game

## Overview
Crypt Slide is a React web application with a Phaser game embedded in one region of the page. React renders menus, level selection, HUD and overlays. A Phaser scene renders the grid world and owns the authoritative `GridWorld` and history. A typed bridge carries low-frequency snapshots and events to React, and commands from React to the scene.

The game does not render the world with React and does not implement block behavior. The pure grid adapter resolves every turn.

## Architecture
```text
apps/puzzle-game/
  index.html
  vite.config.ts                  # Vite + @vitejs/plugin-react
  tsconfig.json
  src/
    main.tsx                      # React root
    App.tsx                       # menus, level select, HUD, overlays
    ui/
      Menu.tsx                    # title and level select
      Hud.tsx                     # level name, moves, hint
      Overlays.tsx                # death, win, error, loading
      TouchControls.tsx           # React direction/undo/restart buttons
      useKeyboardCommands.ts      # keyboard -> bridge commands
    game/
      config.ts                   # Phaser game config factory
      CryptScene.ts               # Phaser scene: world rendering + commands
      session.ts                  # pure GridWorld/history/level session
      bridge.ts                   # typed snapshot/event/command bridge
    levels/
      01-ice.json ... 05-melt.json
    levels.ts                     # load + parseLevel validation
    skin.ts                       # blockId -> { color, glyph } (only block id mapping)
    test/
      solutions.test.ts           # headless replay of every solution
      session.test.ts             # undo/death/win/snapshot properties
      app.test.tsx                # React shell + real Phaser smoke test
```

## Layer and data flow
```text
React App
  ├─ renders Menu / Hud / Overlays / TouchControls
  ├─ creates GameBridge<CryptSnapshot, CryptEvent, CryptCommand>
  └─ renders <PhaserGame config={createGameConfig()} bridge={bridge} />

PhaserGame (@phaserkit/react)
  └─ creates/destroys Phaser.Game and mounts CryptScene

CryptScene (Phaser)
  ├─ owns CryptSession (GridWorld, history, level index)
  ├─ subscribes to bridge commands
  ├─ calls move / undo from phaserkit/grid
  ├─ renders world with Phaser graphics using skin.ts
  └─ bridge.publish(...) + bridge.emit(...) at meaningful boundaries

React HUD / overlays
  └─ useGameSnapshot(bridge) + useGameEvent(bridge, ...)
```

React never receives a callback per animation frame. The scene publishes after a command resolves and when status or level changes.

## Bridge contract
```ts
import type { Change } from 'phaserkit';
import type { Dir, GridWorld } from 'phaserkit/grid';

export interface CryptSnapshot {
  levelIndex: number;
  levelName: string;
  moves: number;
  status: 'loading' | 'playing' | 'dead' | 'won' | 'error';
  hint?: string;
  canUndo: boolean;
  deathCause?: string;
}

export type CryptEvent =
  | { type: 'died'; cause: string }
  | { type: 'won'; moves: number }
  | { type: 'changed'; changes: Change[] }
  | { type: 'error'; message: string };

export type CryptCommand =
  | { type: 'move'; dir: Dir }
  | { type: 'undo' }
  | { type: 'restart' }
  | { type: 'load-level'; index: number }
  | { type: 'next-level' };
```

`createGameBridge` comes from `phaserkit/bridge`; it is framework-agnostic. React hooks from `@phaserkit/react` subscribe to it. The scene never imports React.

## Pure session
`session.ts` wraps the adapter so game rules can be tested without Phaser:

```ts
export interface CryptSession {
  readonly world: GridWorld | null;
  readonly moves: number;
  readonly history: GridWorld[];
  load(level: Level, registry: Registry, rules: InteractionRule[]): void;
  move(dir: Dir): { world: GridWorld; events: GridEvent[] };
  undo(): GridWorld;
  restart(): void;
  snapshot(): CryptSnapshot;
}
```

- `load` creates a world with `createWorld` and a grid context with `createGridContext`.
- `move` uses `push(history, world)` before replacing the world with `move(world, dir, ctx).world`.
- `undo` uses the adapter's `undo(history)` and returns the restored world.
- Status, move count and undo availability are derived from the world/history.
- The session contains no block ids and no block-specific branches.

## Scene responsibilities
- Create the scene with validated level data from the boot payload or the `load-level` command.
- Build display objects once per level; update cell visuals from the block id through `skin.ts`.
- Subscribe to bridge commands in `create`, remove the subscription in `shutdown`/`destroy`.
- Resolve commands:
  - `move`: call `session.move(dir)`, rerender changed cells, publish snapshot and events.
  - `undo`: call `session.undo()`, rerender the whole grid, publish snapshot.
  - `restart`: recreate the session for the current level, publish snapshot.
  - `load-level` / `next-level`: load the requested validated level, publish snapshot.
- Animate `changed` cells with a short flash or particle; do not add block-specific animation branches.
- Keep camera/layout fitting inside the scene; React controls only the container size.
- Publish `died`, `won` and `changed` events in addition to the snapshot.

## React responsibilities
- `App` loads and validates all five levels with `parseLevel` before rendering the game. Invalid levels produce an error overlay and no game mount.
- `App` owns UI state only: selected level index, menu visibility, audio mute if present, and the latest bridge snapshot.
- `Hud` uses `useGameSnapshot(bridge)` and renders level name, moves and hint.
- `Overlays` renders death/win/error/loading states from the snapshot; buttons dispatch commands.
- `TouchControls` renders direction, undo and restart buttons; all dispatch commands.
- `useKeyboardCommands` attaches window key handlers while the game is active and removes them on unmount. Arrow/WASD send `move`, `Z` sends `undo`, `R` sends `restart`.
- Menus and level selection are React; selecting a level sends `load-level` rather than recreating the game.

## Rendering and skin
- Phaser draws one rectangle/glyph per cell. `skin.ts` maps block ids to color/glyph/shape; it is the only app file with block ids.
- Unknown non-solid blocks or missing skin entries use a neutral fallback and a console warning.
- React overlays are DOM elements positioned over the game container; they never render the grid.
- The canvas container is responsive; the React layout gives it a stable aspect ratio and the integration resizes the Phaser game.

## Lifecycle
1. React validates levels and creates the bridge.
2. `<PhaserGame>` creates the Phaser game in an effect after the container exists.
3. `CryptScene.create` builds the first world and publishes the initial snapshot.
4. Commands flow through the bridge until the app unmounts or the level changes.
5. On unmount, `<PhaserGame>` destroys the game, scene listeners and canvas. The app's keyboard listener and bridge subscriptions are removed.
6. Strict Mode may mount, clean up and mount again; the second game is the only active instance.

## Error handling
- Invalid level data: React error screen with the `PhaserKitError` code/message and position; game is not mounted.
- Phaser boot/scene failure: React error boundary/fallback with a retry button that remounts the game.
- Unknown or missing skin entry: fallback visual plus console warning; never a crash.
- Undo with empty history: the scene ignores the command and keeps the snapshot unchanged.
- A command received before the session is ready is ignored; the UI disables controls until status is not `loading`.

## Testing strategy
- `solutions.test.ts`: replay every shipped `solution` with `createWorld`/`move`; assert `status: 'won'`.
- `session.test.ts`: undo exactness, restart, move counting, death/win snapshots, and generated command sequences.
- `app.test.tsx`: render the React shell with the real `@phaserkit/react` integration and a real Phaser instance; assert HUD updates and overlay states for a short command sequence.
- Lifecycle smoke: mount in Strict Mode, unmount, assert the game/canvas and bridge subscriptions are gone.
- `npm run verify:reuse` must pass for `.ts` and `.tsx` files.
- Manual playtest of all five levels before recording the demo.

## Correctness Properties
### Property 1: Shipped solutions work
_For any_ shipped level, replaying its `solution` from the initial world SHALL end with `status: 'won'`.
**Validates: Requirement 2.3**

### Property 2: Undo is exact
_For any_ sequence of moves followed by the same number of undos, the world SHALL equal the initial world and the move count SHALL return to zero.
**Validates: Requirement 1.4**

### Property 3: Apps stay logic-free
_For any_ file under `apps/puzzle-game/src` except `skin.ts`, the reuse script SHALL find no block-id literals, including `.tsx` files.
**Validates: Requirements 3.1, 3.2, 3.4**

### Property 4: Snapshots match the world
_For any_ command sequence, the last published snapshot's `status`, `moves`, `levelIndex` and `canUndo` SHALL match the scene's session state.
**Validates: Requirements 1.6, 6.4**
