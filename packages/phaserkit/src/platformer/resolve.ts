// Pure platformer effect resolver.
// This is pure TypeScript with no Phaser dependency; the glue applies the
// returned ActorDelta to a Phaser Arcade Physics body.

import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type { Effect } from '../core/schema.js';

// Physics constants. They are deliberately simple and shared with the headless
// simulator so conformance can compare direction and ordering, not pixels.
export const GRAVITY = 900; // px/s^2
export const BASE_DRAG = 400; // px/s^2, ground drag on a plain solid surface
export const LAUNCH_UNIT = 180; // px/s per point of launch power
export const CONVEYOR_UNIT = 500; // px/s^2 per point of conveyor speed; each speed out-pulls ground drag

export interface ActorState {
  vx: number;
  vy: number;
  onGround: boolean;
  inputX: -1 | 0 | 1;
}

export interface ActorDelta {
  vx?: number;
  vy?: number;
  dragX?: number;
  gravityScale?: number;
  accelX?: number;
  kill?: boolean;
}

export interface ResolveContext {
  dt: number;
  cause: string;
}

export function resolveEffect(
  effect: Effect,
  actor: ActorState,
  _ctx: ResolveContext
): ActorDelta {
  switch (effect.kind) {
    case 'slide':
      // Lower friction means less drag and longer momentum.
      return { dragX: BASE_DRAG * effect.friction };

    case 'launch':
      // A launch only fires from the surface; mid-air contact does nothing.
      return actor.onGround ? { vy: -LAUNCH_UNIT * effect.power } : {};

    case 'hazard':
      return { kill: true };

    case 'swim':
      return {
        gravityScale: 1 - effect.buoyancy,
        dragX: BASE_DRAG * (1 + effect.drag),
      };

    case 'conveyor':
      return {
        accelX:
          (effect.direction === 'left' ? -1 : 1) *
          effect.speed *
          CONVEYOR_UNIT,
      };

    default: {
      const unknown = effect as { kind?: string };
      throw new PhaserKitError(
        PhaserKitErrorCode.ADAPTER_MISSING_EFFECT,
        `No platformer resolver for effect '${unknown.kind ?? 'unknown'}'`,
        { effectKind: unknown.kind }
      );
    }
  }
}
