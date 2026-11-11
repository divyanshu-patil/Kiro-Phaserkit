// Tests for the interaction engine: step() and settle().
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { step, settle, type BlockGrid, type Change } from './step.js';
import { builtinRules, type InteractionRule } from './rules.js';
import { createRegistry } from '../core/registry.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';

const BLOCK_IDS = [
  'empty',
  'wall',
  'ice',
  'spring',
  'fire',
  'water',
  'spikes',
  'conveyor-right',
  'conveyor-left',
] as const;

const blockIdArb = fc.constantFrom(...BLOCK_IDS);

// Arbitrary legal (rectangular) grid. Rows are trimmed to the shortest
// generated row; ragged input is covered by explicit unit tests instead.
const rectangularGridArb: fc.Arbitrary<BlockGrid> = fc
  .array(fc.array(blockIdArb, { maxLength: 4 }), { maxLength: 4 })
  .map((rows) => {
    if (rows.length === 0) return [];
    const width = Math.min(...rows.map((row) => row.length));
    return rows.map((row) => row.slice(0, width));
  });

// Small acyclic rule set with a deliberate conflict: 'aaa-priority' and
// 'water-extinguishes-fire' both target fire.
const conflictRules: InteractionRule[] = [
  {
    id: 'water-extinguishes-fire',
    trigger: 'water',
    target: 'fire',
    neighborhood: 'adjacent4',
    result: 'empty',
  },
  {
    id: 'fire-melts-ice',
    trigger: 'fire',
    target: 'ice',
    neighborhood: 'adjacent4',
    result: 'water',
  },
  {
    id: 'aaa-priority',
    trigger: 'ice',
    target: 'fire',
    neighborhood: 'adjacent4',
    result: 'wall',
  },
];

const shuffledRulesArb = fc.shuffledSubarray(conflictRules, {
  minLength: conflictRules.length,
  maxLength: conflictRules.length,
});

function captureError(fn: () => void): PhaserKitError {
  try {
    fn();
  } catch (error) {
    if (error instanceof PhaserKitError) return error;
    throw error;
  }
  throw new Error('Expected the call to throw');
}

describe('step', () => {
  it('returns an empty result for an empty grid', () => {
    expect(step([], builtinRules)).toEqual({ grid: [], changes: [] });
  });

  it('returns an unchanged copy for an empty rule list', () => {
    const grid: BlockGrid = [['fire', 'water']];
    const result = step(grid, []);

    expect(result.grid).toEqual(grid);
    expect(result.changes).toEqual([]);
    expect(result.grid).not.toBe(grid);
    expect(result.grid[0]).not.toBe(grid[0]);
  });

  it('does not mutate the input grid', () => {
    const grid: BlockGrid = [
      ['ice', 'fire', 'water'],
      ['water', 'ice', 'fire'],
    ];
    const before = grid.map((row) => [...row]);

    step(grid, builtinRules);

    expect(grid).toEqual(before);
  });

  it('preserves grid dimensions and row order, including zero-width rows', () => {
    const grid: BlockGrid = [
      ['fire', 'water', 'ice'],
      ['wall', 'empty', 'spring'],
    ];
    const result = step(grid, builtinRules);

    expect(result.grid).toHaveLength(2);
    expect(result.grid[0]).toHaveLength(3);
    expect(result.grid[1]).toHaveLength(3);
    expect(step([[]], builtinRules).grid).toEqual([[]]);
  });

  it('transforms fire to empty when water is adjacent', () => {
    const result = step([['fire', 'water']], builtinRules);

    expect(result.grid).toEqual([['empty', 'water']]);
    expect(result.changes).toEqual([
      { x: 0, y: 0, from: 'fire', to: 'empty', ruleId: 'water-extinguishes-fire' },
    ]);
  });

  it('transforms ice to water when fire is adjacent', () => {
    const result = step([['ice', 'fire']], builtinRules);

    expect(result.grid).toEqual([['water', 'fire']]);
    expect(result.changes).toEqual([
      { x: 0, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' },
    ]);
  });

  it('reads triggers from the input snapshot (simultaneous update)', () => {
    // Fire melts the ice in this step, but the water it creates must not also
    // extinguish the fire until the next step.
    const result = step([['ice', 'fire']], builtinRules);

    expect(result.grid).toEqual([['water', 'fire']]);
    expect(result.changes).toHaveLength(1);

    const next = step(result.grid, builtinRules);
    expect(next.grid).toEqual([['water', 'empty']]);
  });

  it('applies multiple transformations in one step, in row-major change order', () => {
    const result = step([['ice', 'fire', 'water']], builtinRules);

    expect(result.grid).toEqual([['water', 'empty', 'water']]);
    expect(result.changes).toEqual([
      { x: 0, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' },
      { x: 1, y: 0, from: 'fire', to: 'empty', ruleId: 'water-extinguishes-fire' },
    ]);
  });

  it('resolves conflicts with the lowest rule id, regardless of array order', () => {
    const rules: InteractionRule[] = [
      { id: 'b-rule', trigger: 'water', target: 'fire', neighborhood: 'adjacent4', result: 'wall' },
      { id: 'a-rule', trigger: 'water', target: 'fire', neighborhood: 'adjacent4', result: 'empty' },
    ];
    const grid: BlockGrid = [['fire', 'water']];

    const forward = step(grid, rules);
    const reversed = step(grid, [...rules].reverse());

    expect(forward.grid).toEqual([['empty', 'water']]);
    expect(forward.changes[0].ruleId).toBe('a-rule');
    expect(reversed).toEqual(forward);
  });

  it('does not mutate the caller rule list', () => {
    const rules: InteractionRule[] = [
      { id: 'b-rule', trigger: 'water', target: 'fire', neighborhood: 'adjacent4', result: 'wall' },
      { id: 'a-rule', trigger: 'water', target: 'fire', neighborhood: 'adjacent4', result: 'empty' },
    ];

    step([['fire', 'water']], rules);

    expect(rules.map((rule) => rule.id)).toEqual(['b-rule', 'a-rule']);
  });

  it('does not wrap neighbors across row edges', () => {
    // Fire at the end of row 0 and water at the start of row 1 are not
    // orthogonal neighbors.
    const grid: BlockGrid = [
      ['empty', 'empty', 'fire'],
      ['water', 'empty', 'empty'],
    ];

    const result = step(grid, builtinRules);

    expect(result.grid).toEqual(grid);
    expect(result.changes).toEqual([]);
  });

  it('does not treat diagonal cells as neighbors', () => {
    const grid: BlockGrid = [
      ['water', 'empty'],
      ['empty', 'fire'],
    ];

    expect(step(grid, builtinRules).changes).toEqual([]);
  });

  it('leaves cells unchanged when no rule matches', () => {
    const grid: BlockGrid = [
      ['wall', 'empty'],
      ['empty', 'spring'],
    ];

    expect(step(grid, builtinRules)).toEqual({ grid, changes: [] });
  });

  it('throws INVALID_GRID_SHAPE for a ragged grid', () => {
    const error = captureError(() =>
      step(
        [
          ['fire', 'water'],
          ['ice'],
        ],
        builtinRules
      )
    );

    expect(error.code).toBe(PhaserKitErrorCode.INVALID_GRID_SHAPE);
    expect(error.details?.row).toBe(1);
  });

  it('throws INVALID_GRID_SHAPE when the first row is empty', () => {
    const error = captureError(() => step([[], ['wall']], builtinRules));

    expect(error.code).toBe(PhaserKitErrorCode.INVALID_GRID_SHAPE);
  });
});

describe('settle', () => {
  it('reports an immediate fixpoint for a stable grid', () => {
    const result = settle([['wall', 'empty']], builtinRules);

    expect(result.settled).toBe(true);
    expect(result.steps).toBe(1);
    expect(result.grid).toEqual([['wall', 'empty']]);
  });

  it('runs until stable across a multi-step chain', () => {
    const grid: BlockGrid = [['fire', 'ice', 'water']];
    const result = settle(grid, builtinRules);

    // Step 1: fire melts ice -> water.
    // Step 2: water extinguishes fire -> empty.
    // Step 3: no changes, fixpoint observed.
    expect(result.settled).toBe(true);
    expect(result.steps).toBe(3);
    expect(result.grid).toEqual([['empty', 'water', 'water']]);
  });

  it('reports not settled when maxSteps is exhausted while changes continue', () => {
    // step() trusts validated rules; this deliberately cyclic set is used only
    // to prove the safety bound, never as a registered rule set.
    const cycleRules: InteractionRule[] = [
      { id: 'fire-to-water', trigger: 'ice', target: 'fire', neighborhood: 'adjacent4', result: 'water' },
      { id: 'water-to-fire', trigger: 'ice', target: 'water', neighborhood: 'adjacent4', result: 'fire' },
    ];
    const result = settle([['fire', 'ice']], cycleRules, 5);

    expect(result.steps).toBe(5);
    expect(result.settled).toBe(false);
  });

  it('returns an input-equivalent copy when maxSteps is zero', () => {
    const grid: BlockGrid = [['fire', 'water']];
    const result = settle(grid, builtinRules, 0);

    expect(result.steps).toBe(0);
    expect(result.settled).toBe(false);
    expect(result.grid).toEqual(grid);
    expect(result.grid).not.toBe(grid);
    expect(result.grid[0]).not.toBe(grid[0]);
  });

  it('does not mutate the input grid', () => {
    const grid: BlockGrid = [['fire', 'ice', 'water']];
    const before = grid.map((row) => [...row]);

    settle(grid, builtinRules);

    expect(grid).toEqual(before);
  });

  it('validates grid shape even when maxSteps is zero', () => {
    const error = captureError(() =>
      settle(
        [
          ['fire'],
          ['ice', 'water'],
        ],
        builtinRules,
        0
      )
    );

    expect(error.code).toBe(PhaserKitErrorCode.INVALID_GRID_SHAPE);
  });
});

describe('Feature: interaction-engine, Property 1: determinism', () => {
  it('equal inputs produce deeply equal results', () => {
    fc.assert(
      fc.property(rectangularGridArb, shuffledRulesArb, (grid, rules) => {
        const first = step(grid, rules);
        const second = step(grid, rules);

        expect(first.grid).toEqual(second.grid);
        expect(first.changes).toEqual(second.changes);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: interaction-engine, Property 2: closure', () => {
  it('output cells are registered block ids', () => {
    const registry = createRegistry();

    fc.assert(
      fc.property(rectangularGridArb, (grid) => {
        const result = step(grid, builtinRules);

        for (const row of result.grid) {
          for (const blockId of row) {
            expect(registry.get(blockId)).toBeDefined();
          }
        }
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: interaction-engine, Property 3: shape and purity', () => {
  it('preserves dimensions and leaves the input untouched', () => {
    fc.assert(
      fc.property(rectangularGridArb, (grid) => {
        const before = grid.map((row) => [...row]);
        const result = step(grid, builtinRules);

        expect(result.grid).toHaveLength(grid.length);
        for (let y = 0; y < grid.length; y++) {
          expect(result.grid[y]).toHaveLength(grid[y].length);
        }
        expect(grid).toEqual(before);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: interaction-engine, Property 4: change consistency', () => {
  it('every changed cell has exactly one matching change record', () => {
    fc.assert(
      fc.property(rectangularGridArb, (grid) => {
        const result = step(grid, conflictRules);
        const byCell = new Map<string, Change>();

        for (const change of result.changes) {
          const key = `${change.x},${change.y}`;
          expect(byCell.has(key)).toBe(false);
          byCell.set(key, change);
        }

        let changedCells = 0;
        for (let y = 0; y < grid.length; y++) {
          for (let x = 0; x < grid[y].length; x++) {
            const from = grid[y][x];
            const to = result.grid[y][x];
            const change = byCell.get(`${x},${y}`);

            if (from === to) {
              expect(change).toBeUndefined();
              continue;
            }

            changedCells += 1;
            expect(change).toBeDefined();
            expect(change?.from).toBe(from);
            expect(change?.to).toBe(to);
            expect(change?.ruleId.length).toBeGreaterThan(0);
          }
        }

        expect(result.changes).toHaveLength(changedCells);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: interaction-engine, Property 5: fixpoint', () => {
  it('a settled grid produces no changes in one more step', () => {
    fc.assert(
      fc.property(rectangularGridArb, (grid) => {
        const result = settle(grid, builtinRules);

        if (result.settled) {
          expect(step(result.grid, builtinRules).changes).toHaveLength(0);
        }
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: interaction-engine, Property 7: rule-order independence', () => {
  it('permuting the rule array does not change the result', () => {
    fc.assert(
      fc.property(rectangularGridArb, shuffledRulesArb, (grid, shuffled) => {
        const expected = step(grid, conflictRules);
        const actual = step(grid, shuffled);

        expect(actual.grid).toEqual(expected.grid);
        expect(actual.changes).toEqual(expected.changes);
      }),
      { numRuns: 100 }
    );
  });
});
