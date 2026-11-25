# Design: Platformer Adapter

## Overview
Two layers:
1. **Pure layer** (`platformer/resolve.ts`, `testing/kinematic.ts`): effect → `ActorDelta`, plus a tiny Euler simulator for tests.
2. **Glue layer** (`platformer/phaser-glue.ts`): the only file that imports Phaser. Builds tiles, wires collisions/overlaps, calls the resolver each frame, runs the interaction tick.

## Architecture
```
platformer/resolve.ts       resolveEffect, constants (LAUNCH_UNIT, BASE_DRAG, GRAVITY)
platformer/phaser-glue.ts   buildLevel, attachPlayer, startInteractionTicks
testing/kinematic.ts        simulateKinematic
```

## Components and Interfaces
```ts
export interface ActorState { vx: number; vy: number; onGround: boolean; inputX: -1 | 0 | 1 }
export interface ActorDelta {
  vx?: number; vy?: number; dragX?: number;
  gravityScale?: number; accelX?: number; kill?: boolean;
}
export interface ResolveContext { dt: number; cause: string }
export function resolveEffect(effect: Effect, actor: ActorState, ctx: ResolveContext): ActorDelta;

export interface BuildOptions {
  tileSize?: number;      // default 32
  tickMs?: number;        // default 1000
  skin?: Skin;            // block id -> texture key or shape
  playerTexture?: string;
  playerColor?: number;
  moveAccel?: number;     // horizontal acceleration, default 1200
  inputX?: () => -1 | 0 | 1;
}
export function buildLevel(scene: Phaser.Scene, level: Level, reg: Registry, rules: InteractionRule[], opts?: BuildOptions):
  { player: Phaser.Physics.Arcade.Sprite; events: Phaser.Events.EventEmitter; destroy(): void };
```

`Skin` accepts a texture key (`'ice': 'ice-texture'`) or a shape entry
(`'ice': { color: 0x9ad9ff }`). A non-solid block with no effects is background
and renders nothing unless the skin names it. Control input is supplied by the
app through `inputX`; the glue does not read the keyboard.

## Mapping (effect → delta)
| effect | delta |
|---|---|
| slide | `dragX = BASE_DRAG * friction` (smaller friction → momentum persists) |
| launch | `vy = -LAUNCH_UNIT * power` when `onGround` contact begins |
| conveyor | `accelX = ±speed * CONVEYOR_UNIT` while grounded |
| hazard | `kill = true` |
| swim | `gravityScale = 1 - buoyancy`, `dragX = BASE_DRAG * (1 + drag)` |

## Implementation notes
- Verify all Phaser 4 Arcade APIs against current docs before use (steering: phaser-notes).
- Rebuilding a changed tile = destroy that tile's game object/body and create the new block's tile. Avoid rebuilding the whole level.
- Known limitation: conformance uses the Euler simulator, not Phaser's own integrator, so tests check **direction and ordering of effects**, not exact pixel values. State this in docs.

## Error Handling
Unknown block ids in a level are rejected earlier by `parseLevel`. The glue throws `PhaserKitError('ADAPTER_MISSING_EFFECT')` if the registry contains an effect kind the resolver does not implement.

## Testing Strategy
Unit and PBT tests on `resolveEffect` and `simulateKinematic`. Glue is verified manually with the playground and by a smoke test that builds a level in headless mode if Phaser supports it, otherwise by a documented manual checklist.

## Correctness Properties
### Property 1: Resolver purity
_For any_ effect, actor, and context, `resolveEffect` called twice SHALL return deeply equal deltas.
**Validates: Requirements 1.1, 1.2**

### Property 2: Slide preserves momentum
_For any_ initial `vx ≠ 0` with no input and any `n > 0` steps, `|vx|` on a slide surface SHALL be at least `|vx|` on a plain solid surface.
**Validates: Requirement 2.1**

### Property 3: Launch is upward
_For any_ launch effect, the resulting `vy` SHALL be negative and its magnitude SHALL be non-decreasing in `power`.
**Validates: Requirement 2.2**

### Property 4: Conveyor direction
_For any_ conveyor effect, the sign of `accelX` SHALL equal the sign of its direction.
**Validates: Requirement 2.3**

### Property 5: Hazard always kills
_For any_ actor state, resolving a `hazard` SHALL yield `kill: true`.
**Validates: Requirement 3.1**

### Property 6: Swim reduces fall speed
_For any_ swim effect with `buoyancy > 0`, terminal fall speed in `simulateKinematic` SHALL be lower than on a plain block.
**Validates: Requirement 3.2**
