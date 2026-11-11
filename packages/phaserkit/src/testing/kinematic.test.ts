// Tests for the headless kinematic simulator used by conformance.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from '../core/registry.js';
import type { BlockDef } from '../core/schema.js';
import {
  MAX_FALL_SPEED,
  simulateKinematic,
  type KinematicInput,
} from './index.js';
import type { ActorState } from '../platformer/resolve.js';

const registry = createRegistry();
const block = (id: string): BlockDef => {
  const def = registry.get(id);
  if (!def) throw new Error(`missing test block ${id}`);
  return def;
};

const actor: ActorState = { vx: 0, vy: 0, onGround: true, inputX: 0 };
const still: KinematicInput = { inputX: 0, onGround: true };

describe('simulateKinematic', () => {
  it('carries momentum farther on ice than on a plain solid', () => {
    const start: ActorState = { ...actor, vx: 300 };
    const ice = simulateKinematic(start, block('ice'), still, 30);
    const solid = simulateKinematic(start, block('empty'), still, 30);

    expect(Math.abs(ice.state.vx)).toBeGreaterThan(Math.abs(solid.state.vx));
  });

  it('applies an upward launch impulse', () => {
    const result = simulateKinematic(actor, block('spring'), still, 1);

    expect(result.state.vy).toBeLessThan(0);
    expect(result.state.onGround).toBe(false);
  });

  it('accelerates in the conveyor direction while grounded', () => {
    const right = simulateKinematic(actor, block('conveyor-right'), still, 10);
    const left = simulateKinematic(actor, block('conveyor-left'), still, 10);

    expect(right.state.vx).toBeGreaterThan(0);
    expect(left.state.vx).toBeLessThan(0);
  });

  it('marks a hazard simulation as died', () => {
    const result = simulateKinematic(actor, block('fire'), still, 1);

    expect(result.died).toBe(true);
  });

  it('reduces terminal fall speed in water', () => {
    const falling: ActorState = { ...actor, onGround: false };
    const control = simulateKinematic(falling, block('empty'), { onGround: false }, 120);
    const water = simulateKinematic(falling, block('water'), { onGround: false }, 120);

    expect(Math.abs(water.state.vy)).toBeLessThan(Math.abs(control.state.vy));
    expect(Math.abs(control.state.vy)).toBeLessThanOrEqual(MAX_FALL_SPEED);
  });

  it('is deterministic and does not mutate the initial actor', () => {
    const start: ActorState = { ...actor, vx: 120 };
    const before = { ...start };

    const first = simulateKinematic(start, block('ice'), still, 20);
    const second = simulateKinematic(start, block('ice'), still, 20);

    expect(first).toEqual(second);
    expect(start).toEqual(before);
  });

  it('repeats the last input profile when fewer inputs than steps are supplied', () => {
    const result = simulateKinematic(
      actor,
      block('empty'),
      [{ onGround: false }],
      3
    );

    expect(result.trace).toHaveLength(3);
    expect(result.state.onGround).toBe(false);
  });
});

// Property 2: Slide preserves momentum.
describe('Feature: platformer-adapter, Property 2: slide preserves momentum', () => {
  it('keeps at least the speed of a plain solid surface', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 1, max: 600, noNaN: true }),
        fc.boolean(),
        fc.integer({ min: 1, max: 60 }),
        (speed, negative, steps) => {
          const start: ActorState = {
            ...actor,
            vx: negative ? -speed : speed,
          };

          const ice = simulateKinematic(start, block('ice'), still, steps);
          const solid = simulateKinematic(start, block('empty'), still, steps);

          expect(Math.abs(ice.state.vx)).toBeGreaterThanOrEqual(
            Math.abs(solid.state.vx)
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 6: Swim reduces fall speed.
describe('Feature: platformer-adapter, Property 6: swim reduces fall speed', () => {
  it('falls more slowly than a plain block after enough steps', () => {
    const swimBlock: BlockDef = {
      id: 'test-swim',
      tags: [],
      solid: false,
      element: 'water',
      effects: [{ kind: 'swim', drag: 0.4, buoyancy: 0.6 }],
    };

    fc.assert(
      fc.property(fc.double({ min: 0.01, max: 1, noNaN: true }), (buoyancy) => {
        const def: BlockDef = {
          ...swimBlock,
          effects: [{ kind: 'swim', drag: 0.4, buoyancy }],
        };
        const falling: ActorState = { ...actor, onGround: false };

        const control = simulateKinematic(
          falling,
          block('empty'),
          { onGround: false },
          120
        );
        const swim = simulateKinematic(
          falling,
          def,
          { onGround: false },
          120
        );

        expect(Math.abs(swim.state.vy)).toBeLessThan(Math.abs(control.state.vy));
      }),
      { numRuns: 100 }
    );
  });
});
