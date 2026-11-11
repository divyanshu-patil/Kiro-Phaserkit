// Tests for the pure platformer effect resolver.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type { Effect } from '../core/schema.js';
import {
  BASE_DRAG,
  CONVEYOR_UNIT,
  LAUNCH_UNIT,
  resolveEffect,
  type ActorState,
} from './resolve.js';

const actor: ActorState = { vx: 0, vy: 0, onGround: true, inputX: 0 };
const ctx = { dt: 1 / 60, cause: 'test' };

function captureError(fn: () => void): PhaserKitError {
  try {
    fn();
  } catch (error) {
    if (error instanceof PhaserKitError) return error;
    throw error;
  }
  throw new Error('Expected the call to throw');
}

describe('resolveEffect: slide', () => {
  it('scales ground drag by friction', () => {
    const delta = resolveEffect({ kind: 'slide', friction: 0.05 }, actor, ctx);

    expect(delta.dragX).toBeCloseTo(BASE_DRAG * 0.05);
    expect(delta.dragX).toBeLessThan(BASE_DRAG);
  });

  it('is frictionless at friction zero', () => {
    expect(resolveEffect({ kind: 'slide', friction: 0 }, actor, ctx).dragX).toBe(0);
  });
});

describe('resolveEffect: launch', () => {
  it('sets an upward velocity proportional to power when grounded', () => {
    const low = resolveEffect({ kind: 'launch', power: 1, direction: 'up' }, actor, ctx);
    const high = resolveEffect({ kind: 'launch', power: 8, direction: 'up' }, actor, ctx);

    expect(low.vy).toBe(-LAUNCH_UNIT);
    expect(high.vy).toBe(-LAUNCH_UNIT * 8);
    expect(Math.abs(high.vy ?? 0)).toBeGreaterThan(Math.abs(low.vy ?? 0));
  });

  it('does nothing in mid-air', () => {
    const inAir: ActorState = { ...actor, onGround: false };
    expect(resolveEffect({ kind: 'launch', power: 4, direction: 'up' }, inAir, ctx)).toEqual({});
  });
});

describe('resolveEffect: hazard', () => {
  it('always kills', () => {
    expect(resolveEffect({ kind: 'hazard' }, actor, ctx)).toEqual({ kill: true });
  });
});

describe('resolveEffect: swim', () => {
  it('reduces gravity and increases drag', () => {
    const delta = resolveEffect({ kind: 'swim', drag: 0.4, buoyancy: 0.6 }, actor, ctx);

    expect(delta.gravityScale).toBeCloseTo(0.4);
    expect(delta.dragX).toBeCloseTo(BASE_DRAG * 1.4);
    expect(delta.gravityScale).toBeLessThan(1);
  });
});

describe('resolveEffect: conveyor', () => {
  it('accelerates in the conveyor direction with speed scaling', () => {
    const right = resolveEffect({ kind: 'conveyor', direction: 'right', speed: 2 }, actor, ctx);
    const left = resolveEffect({ kind: 'conveyor', direction: 'left', speed: 2 }, actor, ctx);

    expect(right.accelX).toBe(2 * CONVEYOR_UNIT);
    expect(left.accelX).toBe(-2 * CONVEYOR_UNIT);
  });
});

describe('resolveEffect: guards', () => {
  it('rejects an effect kind the resolver does not implement', () => {
    const unknown = { kind: 'teleport' } as unknown as Effect;

    const error = captureError(() => resolveEffect(unknown, actor, ctx));

    expect(error.code).toBe(PhaserKitErrorCode.ADAPTER_MISSING_EFFECT);
    expect(error.details?.effectKind).toBe('teleport');
  });

  it('does not mutate the actor', () => {
    const original = { ...actor };

    resolveEffect({ kind: 'conveyor', direction: 'right', speed: 4 }, actor, ctx);

    expect(actor).toEqual(original);
  });
});

// Property 1: Resolver purity.
describe('Feature: platformer-adapter, Property 1: resolver purity', () => {
  const effectArb: fc.Arbitrary<Effect> = fc.oneof(
    fc.record({
      kind: fc.constant('slide' as const),
      friction: fc.double({ min: 0, max: 1, noNaN: true }),
    }),
    fc.record({
      kind: fc.constant('launch' as const),
      power: fc.integer({ min: 1, max: 8 }),
      direction: fc.constant('up' as const),
    }),
    fc.record({ kind: fc.constant('hazard' as const) }),
    fc.record({
      kind: fc.constant('swim' as const),
      drag: fc.double({ min: 0, max: 1, noNaN: true }),
      buoyancy: fc.double({ min: 0, max: 1, noNaN: true }),
    }),
    fc.record({
      kind: fc.constant('conveyor' as const),
      direction: fc.constantFrom('left' as const, 'right' as const),
      speed: fc.integer({ min: 1, max: 4 }),
    })
  );

  const actorArb: fc.Arbitrary<ActorState> = fc.record({
    vx: fc.double({ min: -600, max: 600, noNaN: true }),
    vy: fc.double({ min: -600, max: 600, noNaN: true }),
    onGround: fc.boolean(),
    inputX: fc.constantFrom(-1 as const, 0 as const, 1 as const),
  });

  it('returns deeply equal deltas for equal inputs', () => {
    fc.assert(
      fc.property(effectArb, actorArb, (effect, state) => {
        const before = { ...state };
        const first = resolveEffect(effect, state, ctx);
        const second = resolveEffect(effect, state, ctx);

        expect(first).toEqual(second);
        expect(state).toEqual(before);
      }),
      { numRuns: 100 }
    );
  });
});

// Property 3: Launch is upward.
describe('Feature: platformer-adapter, Property 3: launch is upward', () => {
  it('returns negative vy and grows with power', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 7 }), (power) => {
        const lower = resolveEffect(
          { kind: 'launch', power, direction: 'up' },
          actor,
          ctx
        );
        const higher = resolveEffect(
          { kind: 'launch', power: power + 1, direction: 'up' },
          actor,
          ctx
        );

        expect(lower.vy).toBeLessThan(0);
        expect(higher.vy).toBeLessThan(0);
        expect(Math.abs(higher.vy ?? 0)).toBeGreaterThanOrEqual(
          Math.abs(lower.vy ?? 0)
        );
      }),
      { numRuns: 100 }
    );
  });
});

// Property 4: Conveyor direction.
describe('Feature: platformer-adapter, Property 4: conveyor direction', () => {
  it('accelerates in the sign of the conveyor direction', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('left' as const, 'right' as const),
        fc.integer({ min: 1, max: 4 }),
        (direction, speed) => {
          const delta = resolveEffect({ kind: 'conveyor', direction, speed }, actor, ctx);

          if (direction === 'left') {
            expect(delta.accelX).toBeLessThan(0);
          } else {
            expect(delta.accelX).toBeGreaterThan(0);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 5: Hazard always kills.
describe('Feature: platformer-adapter, Property 5: hazard always kills', () => {
  it('returns kill true for any actor state', () => {
    fc.assert(
      fc.property(
        fc.double({ min: -1000, max: 1000, noNaN: true }),
        fc.double({ min: -1000, max: 1000, noNaN: true }),
        fc.boolean(),
        fc.constantFrom(-1 as const, 0 as const, 1 as const),
        (vx, vy, onGround, inputX) => {
          const state: ActorState = { vx, vy, onGround, inputX };
          expect(resolveEffect({ kind: 'hazard' }, state, ctx).kill).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
