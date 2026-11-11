# Platformer adapter playtest checklist

This checklist verifies the Phaser 4 glue (`buildLevel`) in a real browser, where
Arcade Physics is available. The pure resolver and headless simulator are covered
by automated tests; the glue is covered here and by the Graveyard Dash app.

## Setup

A minimal scene:

```ts
import * as Phaser from 'phaser';
import { createRegistry } from 'phaserkit';
import { builtinRules } from 'phaserkit';
import { buildLevel } from 'phaserkit/platformer';
import type { Level } from 'phaserkit';

export class Play extends Phaser.Scene {
  create() {
    const registry = createRegistry();
    const level: Level = {
      version: 1,
      name: 'Smoke',
      mode: 'platformer',
      tiles: ['....', '.SI.', '.###'],
      spawn: { x: 0, y: 1 },
      goal: { x: 3, y: 1 },
    };

    const built = buildLevel(this, level, registry, builtinRules, {
      tileSize: 32,
      tickMs: 1000,
      inputX: () => (this.input.keyboard?.addKey('LEFT').isDown ? -1 : 0) +
        (this.input.keyboard?.addKey('RIGHT').isDown ? 1 : 0),
      skin: {
        wall: { color: 0x4b4b52 },
        ice: { color: 0x9ad9ff },
        spring: { color: 0xffc857 },
        fire: { color: 0xff6b35, alpha: 0.85 },
        water: { color: 0x3d8bff, alpha: 0.5 },
        spikes: { color: 0xc0c0c0 },
        'conveyor-left': { color: 0x8a6cff },
        'conveyor-right': { color: 0x8a6cff },
      },
    });

    built.events.on('died', ({ cause }: { cause: string }) => console.log('died:', cause));
    built.events.on('level_complete', () => console.log('complete'));
    built.events.on('tiles_changed', (changes: unknown) => console.log('changed', changes));
  }
}
```

The glue sets world gravity to `GRAVITY` (900) only when the scene's world
gravity is still zero, so a scene that configures its own gravity keeps it.
`inputX` is the caller's job because control schemes are app-specific.

## Checks

- [ ] **Walk and collide**: the player stands on `wall` tiles, cannot pass
  through them, and is bounded by the level edges.
- [ ] **Ice slides**: running onto a row of `ice` and releasing the key keeps the
  player moving noticeably farther than on a plain `wall` floor. Reversing
  input changes direction without an instant stop.
- [ ] **Spring launches**: landing on `spring` sets an upward velocity that
  scales with its `power`. Landing repeatedly does not stack into unbounded
  height.
- [ ] **Fire kills**: overlapping `fire` emits `died` with `cause: "fire"`, and
  the player respawns at the level spawn with zero velocity.
- [ ] **Spikes kill**: the same happens for `spikes`, with
  `cause: "spikes"`.
- [ ] **Water buoyancy**: while overlapping `water` the player falls and
  accelerates more slowly than in air, and drag is visibly higher.
- [ ] **Conveyors push**: standing on `conveyor-right` adds rightward
  acceleration; `conveyor-left` adds leftward acceleration. Both speeds
  out-pull ground drag.
- [ ] **Goal**: overlapping the goal emits `level_complete` exactly once.
- [ ] **Timed interaction**: a `fire` adjacent to `ice` turns the ice into
  `water` after one `tickMs`, and `tiles_changed` names the changed cell.
- [ ] **Incremental rebuild**: only the changed tile is replaced; the player does
  not fall through the level and the rest of the tiles keep their bodies.
- [ ] **Skin**: texture keys and shape colours from `skin` are applied; unknown
  non-solid blocks fall back to a grey rectangle.
- [ ] **Teardown**: `built.destroy()` stops the update listener and timer, removes
  the player, tiles, goal, and colliders, and a second scene builds cleanly.

## Known limitation

Conformance and unit tests use the explicit-Euler `simulateKinematic` simulator,
not Phaser's integrator. They verify the direction and ordering of effects, not
exact pixel values or frame-perfect collisions. This checklist and the
Graveyard Dash app are the real-engine verification.
