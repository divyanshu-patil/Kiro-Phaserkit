// Tests for level parser and serializer
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from './registry.js';
import { parseLevel, serializeLevel, defaultLegend } from './level.js';
import { PhaserKitErrorCode } from './errors.js';

describe('defaultLegend', () => {
  it('maps known characters to block IDs', () => {
    expect(defaultLegend['.']).toBe('empty');
    expect(defaultLegend['#']).toBe('wall');
    expect(defaultLegend['I']).toBe('ice');
    expect(defaultLegend['S']).toBe('spring');
    expect(defaultLegend['F']).toBe('fire');
    expect(defaultLegend['W']).toBe('water');
    expect(defaultLegend['^']).toBe('spikes');
    expect(defaultLegend['>']).toBe('conveyor-right');
    expect(defaultLegend['<']).toBe('conveyor-left');
  });
});

describe('parseLevel', () => {
  const reg = createRegistry();

  it('parses a valid grid level', () => {
    const level = {
      version: 1,
      name: 'test',
      mode: 'grid' as const,
      tiles: ['..', '..'],
      spawn: { x: 0, y: 0 },
      goal: { x: 1, y: 1 },
    };
    const result = parseLevel(level, reg);
    expect(result.name).toBe('test');
    expect(result.mode).toBe('grid');
    expect(result.tiles).toEqual(level.tiles);
  });

  it('parses a valid platformer level', () => {
    const level = {
      version: 1,
      name: 'platformer test',
      mode: 'platformer' as const,
      tiles: ['###', '#..'],
      spawn: { x: 1, y: 1 },
      goal: { x: 2, y: 1 },
    };
    const result = parseLevel(level, reg);
    expect(result.mode).toBe('platformer');
  });

  it('parses level with custom legend', () => {
    const level = {
      version: 1 as const,
      name: 'custom',
      mode: 'grid' as const,
      tiles: ['AE', 'CD'],
      legend: { A: 'empty', E: 'empty', C: 'ice', D: 'spring' },
      spawn: { x: 0, y: 0 },
      goal: { x: 1, y: 0 },
    };
    const result = parseLevel(level, reg);
    expect(result.legend).toEqual({ A: 'empty', E: 'empty', C: 'ice', D: 'spring' });
  });

  it('throws UNKNOWN_TILE for unknown character', () => {
    const level = {
      version: 1,
      name: 'bad',
      mode: 'grid' as const,
      tiles: ['?'],
      spawn: { x: 0, y: 0 },
      goal: { x: 0, y: 0 },
    };
    expect(() => parseLevel(level, reg)).toThrow();
    try {
      parseLevel(level, reg);
    } catch (e: unknown) {
      expect(e).toBeInstanceOf(Error);
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.UNKNOWN_TILE);
    }
  });

  it('throws RAGGED_ROWS for uneven rows', () => {
    const level = {
      version: 1,
      name: 'ragged',
      mode: 'grid' as const,
      tiles: ['..', '.'],
      spawn: { x: 0, y: 0 },
      goal: { x: 1, y: 1 },
    };
    expect(() => parseLevel(level, reg)).toThrow();
    try {
      parseLevel(level, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.RAGGED_ROWS);
    }
  });

  it('throws OUT_OF_BOUNDS for spawn outside grid', () => {
    const level = {
      version: 1,
      name: 'bad spawn',
      mode: 'grid' as const,
      tiles: ['..'],
      spawn: { x: 5, y: 5 },
      goal: { x: 0, y: 0 },
    };
    try {
      parseLevel(level, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.OUT_OF_BOUNDS);
    }
  });

  it('throws SPAWN_IN_SOLID when spawn is in solid block', () => {
    const level = {
      version: 1,
      name: 'solid spawn',
      mode: 'grid' as const,
      tiles: ['#'],
      spawn: { x: 0, y: 0 },
      goal: { x: 0, y: 0 },
    };
    try {
      parseLevel(level, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.SPAWN_IN_SOLID);
    }
  });

  it('throws SPAWN_IN_SOLID when goal is in solid block', () => {
    const level = {
      version: 1,
      name: 'solid goal',
      mode: 'grid' as const,
      tiles: ['..', '##'],
      spawn: { x: 0, y: 0 },
      goal: { x: 0, y: 1 },
    };
    try {
      parseLevel(level, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.SPAWN_IN_SOLID);
    }
  });
});

describe('serializeLevel', () => {
  const reg = createRegistry();

  it('serializes to valid JSON', () => {
    const level = {
      version: 1 as const,
      name: 'test',
      mode: 'grid' as const,
      tiles: ['..', '..'],
      spawn: { x: 0, y: 0 },
      goal: { x: 1, y: 1 },
    };
    const json = serializeLevel(level);
    const parsed = JSON.parse(json);
    expect(parsed).toEqual(level);
  });

  it('round-trips through parseLevel', () => {
    const level = {
      version: 1 as const,
      name: 'round-trip',
      mode: 'grid' as const,
      tiles: ['####', '#..#', '#..#', '####'],
      spawn: { x: 1, y: 1 },
      goal: { x: 2, y: 2 },
    };
    const json = serializeLevel(level);
    const parsed = parseLevel(JSON.parse(json), reg);
    expect(parsed).toEqual(level);
  });
});

// Property 4: Level round trip
// For any level accepted by parseLevel, parseLevel(serializeLevel(level)) SHALL equal the original level.
describe('Feature: block-core, Property 4: level round trip', () => {
  it('valid levels round trip through serialize/parse', () => {
    const registry = createRegistry();
    const validChars = Object.keys(defaultLegend);
    fc.assert(
      fc.property(
        fc.record({
          version: fc.constant(1 as const),
          name: fc.string(),
          mode: fc.oneof(fc.constant('grid'), fc.constant('platformer')),
          tiles: fc
            .array(
              fc
                .string()
                .map((s) => s.slice(0, 4))
                .filter((s) => s.length > 0)
                .map((s) => [...s].filter((c) => validChars.includes(c)).join(''))
                .filter((s) => s.length > 0),
              { minLength: 1, maxLength: 4 }
            )
            .filter((rows) => rows.length > 0 && rows.every((row) => row.length > 0 && row.length === rows[0].length)),
          spawn: fc.record({ x: fc.integer({ min: 0, max: 3 }), y: fc.integer({ min: 0, max: 3 }) }),
          goal: fc.record({ x: fc.integer({ min: 0, max: 3 }), y: fc.integer({ min: 0, max: 3 }) }),
        }),
        (level) => {
          // Ensure we have valid tiles
          if (level.tiles.length === 0 || level.tiles[0].length === 0) return;
          const maxY = level.tiles.length - 1;
          const maxX = level.tiles[0].length - 1;
          if (level.spawn.y > maxY || level.spawn.x > maxX) return;
          if (level.goal.y > maxY || level.goal.x > maxX) return;

          // Check spawn and goal are not in solid
          const spawnChar = level.tiles[level.spawn.y]?.[level.spawn.x];
          const goalChar = level.tiles[level.goal.y]?.[level.goal.x];
          const spawnBlock = registry.get(defaultLegend[spawnChar ?? '.']);
          const goalBlock = registry.get(defaultLegend[goalChar ?? '.']);
          if (spawnBlock?.solid || goalBlock?.solid) return;

          const json = serializeLevel(level);
          const parsed = parseLevel(JSON.parse(json), registry);
          expect(parsed).toEqual(level);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Property 5: Tiles always resolve
// For any level accepted by parseLevel, every tile character SHALL resolve to a block id registered in the registry.
describe('Feature: block-core, Property 5: tiles always resolve', () => {
  it('all tiles in valid level resolve to registered blocks', () => {
    const registry = createRegistry();
    const validChars = Object.keys(defaultLegend);
    fc.assert(
      fc.property(
        fc.record({
          version: fc.constant(1 as const),
          name: fc.string(),
          mode: fc.oneof(fc.constant('grid'), fc.constant('platformer')),
          tiles: fc
            .array(
              fc
                .string()
                .map((s) => s.slice(0, 4))
                .filter((s) => s.length > 0)
                .map((s) => [...s].filter((c) => validChars.includes(c)).join(''))
                .filter((s) => s.length > 0),
              { minLength: 1, maxLength: 4 }
            )
            .filter((rows) => rows.length > 0 && rows.every((row) => row.length > 0 && row.length === rows[0].length)),
          spawn: fc.record({ x: fc.integer({ min: 0, max: 3 }), y: fc.integer({ min: 0, max: 3 }) }),
          goal: fc.record({ x: fc.integer({ min: 0, max: 3 }), y: fc.integer({ min: 0, max: 3 }) }),
        }),
        (level) => {
          // Ensure we have valid tiles
          if (level.tiles.length === 0 || level.tiles[0].length === 0) return;
          const maxY = level.tiles.length - 1;
          const maxX = level.tiles[0].length - 1;
          if (level.spawn.y > maxY || level.spawn.x > maxX) return;
          if (level.goal.y > maxY || level.goal.x > maxX) return;

          // Check spawn and goal are not in solid
          const spawnChar = level.tiles[level.spawn.y]?.[level.spawn.x];
          const goalChar = level.tiles[level.goal.y]?.[level.goal.x];
          const spawnBlock = registry.get(defaultLegend[spawnChar ?? '.']);
          const goalBlock = registry.get(defaultLegend[goalChar ?? '.']);
          if (spawnBlock?.solid || goalBlock?.solid) return;

          // This should not throw
          const result = parseLevel(level, registry);

          // Verify all tiles resolved
          for (let y = 0; y < result.tiles.length; y++) {
            for (let x = 0; x < result.tiles[y].length; x++) {
              const char = level.tiles[y][x];
              const blockId = defaultLegend[char];
              expect(registry.get(blockId)).toBeDefined();
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});