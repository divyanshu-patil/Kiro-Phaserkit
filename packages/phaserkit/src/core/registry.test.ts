// Property tests for registry and block definitions
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from './registry.js';

// Property 1: Registry round trip
// For any valid BlockDef, registering it and then calling get(id) SHALL return
// a definition deeply equal to the input.
describe('Feature: block-core, Property 1: registry round trip', () => {
  it('valid BlockDef round trips through registry', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string().filter((s) => /^[a-z][a-z0-9-]*$/.test(s) && s.length > 0),
          tags: fc.array(fc.string()),
          solid: fc.boolean(),
          element: fc.oneof(fc.constant(undefined), fc.constant('fire'), fc.constant('water'), fc.constant('ice')),
          effects: fc
            .array(
              fc.oneof(
                fc.record({ kind: fc.constant('slide'), friction: fc.float({ min: 0, max: 1, noDefaultInfinity: true }) }),
                fc.record({ kind: fc.constant('launch'), power: fc.integer({ min: 1, max: 8 }), direction: fc.constant('up') }),
                fc.record({ kind: fc.constant('hazard') }),
                fc.record({
                  kind: fc.constant('swim'),
                  drag: fc.float({ min: 0, max: 1, noDefaultInfinity: true }),
                  buoyancy: fc.float({ min: 0, max: 1, noDefaultInfinity: true }),
                }),
                fc.record({ kind: fc.constant('conveyor'), direction: fc.oneof(fc.constant('left'), fc.constant('right')), speed: fc.integer({ min: 1, max: 4 }) })
              )
            )
            .filter((effs) => effs.every((e) => 'kind' in e)),
          adapterOverrides: fc.oneof(fc.constant(undefined), fc.record({ reason: fc.string({ minLength: 1 }) })),
        }),
        (def) => {
          // Filter out NaN values
          const hasNaN = def.effects.some((e) => {
            if ('drag' in e && typeof e.drag === 'number' && Number.isNaN(e.drag)) return true;
            if ('buoyancy' in e && typeof e.buoyancy === 'number' && Number.isNaN(e.buoyancy)) return true;
            if ('friction' in e && typeof e.friction === 'number' && Number.isNaN(e.friction)) return true;
            return false;
          });
          if (hasNaN) return;

          const reg = createRegistry({ builtins: false });
          reg.register(def);
          const result = reg.get(def.id);
          expect(result).toEqual(def);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 2: Unknown effects are rejected
// For any BlockDef whose effect kind is not in the vocabulary, register SHALL throw UNKNOWN_EFFECT.
describe('Feature: block-core, Property 2: unknown effects rejected', () => {
  it('rejects BlockDef with unknown effect kind', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.string().filter((s) => /^[a-z][a-z0-9-]*$/.test(s) && s.length > 0),
          tags: fc.array(fc.string()),
          solid: fc.boolean(),
          effects: fc
            .array(
              fc.record({
                kind: fc.string().filter((k) => !['slide', 'launch', 'hazard', 'swim', 'conveyor'].includes(k)),
              })
            )
            .filter((effs) => effs.length > 0),
        }),
        (def) => {
          const reg = createRegistry({ builtins: false });
          // Cast to bypass strict typing - this tests runtime validation
          expect(() => reg.register(def as Parameters<typeof reg.register>[0])).toThrow();
        }
      ),
      { numRuns: 50 }
    );
  });
});

// Property 3: Parameter ranges
// For any effect with a parameter outside its range, register SHALL throw INVALID_EFFECT_PARAM.
describe('Feature: block-core, Property 3: parameter ranges', () => {
  it('rejects slide friction outside 0..1', () => {
    const reg = createRegistry({ builtins: false });
    expect(() =>
      reg.register({
        id: 'test-slide',
        tags: [],
        solid: true,
        effects: [{ kind: 'slide', friction: 1.5 }],
      })
    ).toThrow();
    expect(() =>
      reg.register({
        id: 'test-slide-2',
        tags: [],
        solid: true,
        effects: [{ kind: 'slide', friction: -0.1 }],
      })
    ).toThrow();
  });

  it('rejects launch power outside 1..8', () => {
    const reg = createRegistry({ builtins: false });
    expect(() =>
      reg.register({
        id: 'test-launch',
        tags: [],
        solid: true,
        effects: [{ kind: 'launch', power: 10, direction: 'up' }],
      })
    ).toThrow();
    expect(() =>
      reg.register({
        id: 'test-launch-2',
        tags: [],
        solid: true,
        effects: [{ kind: 'launch', power: 0, direction: 'up' }],
      })
    ).toThrow();
  });

  it('rejects conveyor speed outside 1..4', () => {
    const reg = createRegistry({ builtins: false });
    expect(() =>
      reg.register({
        id: 'test-conveyor',
        tags: [],
        solid: true,
        effects: [{ kind: 'conveyor', direction: 'right', speed: 5 }],
      })
    ).toThrow();
  });
});

describe('Registry built-ins', () => {
  it('creates registry with built-in blocks by default', () => {
    const reg = createRegistry();
    const blockIds = reg.list().map((b) => b.id);
    expect(blockIds).toContain('empty');
    expect(blockIds).toContain('wall');
    expect(blockIds).toContain('ice');
    expect(blockIds).toContain('spring');
    expect(blockIds).toContain('fire');
    expect(blockIds).toContain('water');
    expect(blockIds).toContain('spikes');
    expect(blockIds).toContain('conveyor-right');
    expect(blockIds).toContain('conveyor-left');
  });

  it('creates empty registry when builtins: false', () => {
    const reg = createRegistry({ builtins: false });
    expect(reg.list()).toHaveLength(0);
  });

  it('gets built-in block by id', () => {
    const reg = createRegistry();
    const wall = reg.get('wall');
    expect(wall).toBeDefined();
    expect(wall?.id).toBe('wall');
    expect(wall?.solid).toBe(true);
  });
});

describe('Registry errors', () => {
  it('throws DUPLICATE_BLOCK on duplicate registration', () => {
    const reg = createRegistry({ builtins: false });
    reg.register({ id: 'test', tags: [], solid: true, effects: [] });
    expect(() => reg.register({ id: 'test', tags: [], solid: true, effects: [] })).toThrow();
  });

  it('allows overwrite when option provided', () => {
    const reg = createRegistry({ builtins: false });
    reg.register({ id: 'test', tags: [], solid: true, effects: [] });
    reg.register({ id: 'test', tags: ['modified'], solid: true, effects: [] }, { overwrite: true });
    expect(reg.get('test')?.tags).toContain('modified');
  });

  it('throws REGISTRY_FROZEN after freeze', () => {
    const reg = createRegistry({ builtins: false });
    reg.freeze();
    expect(() => reg.register({ id: 'test', tags: [], solid: true, effects: [] })).toThrow();
  });
});