// Public API checks and the worked example used in docs/interactions.md.
import { describe, it, expect } from 'vitest';
import { builtinRules, createRegistry, settle, step, validateRules } from './index.js';
import type {
  BlockGrid,
  Change,
  InteractionRule,
  SettleResult,
  StepResult,
} from './index.js';

describe('public API', () => {
  it('exports the interaction engine from the root entry point', () => {
    expect(typeof step).toBe('function');
    expect(typeof settle).toBe('function');
    expect(typeof validateRules).toBe('function');
    expect(Array.isArray(builtinRules)).toBe(true);
  });

  it('exposes the public interaction types', () => {
    const rules: InteractionRule[] = builtinRules;
    const grid: BlockGrid = [['fire', 'ice']];
    const result: StepResult = step(grid, rules);
    const changes: Change[] = result.changes;
    const settled: SettleResult = settle(grid, rules);

    expect(changes).toHaveLength(1);
    expect(settled.settled).toBe(true);
  });
});

describe('worked example: fire melts ice, then water extinguishes fire', () => {
  it('runs the documented sequence', () => {
    const registry = createRegistry();
    expect(() => validateRules(builtinRules, registry)).not.toThrow();

    const grid: BlockGrid = [['fire', 'ice', 'water']];

    // Step 1: fire melts the neighbouring ice into water.
    const first = step(grid, builtinRules);
    expect(first.grid).toEqual([['fire', 'water', 'water']]);
    expect(first.changes).toEqual([
      { x: 1, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' },
    ]);

    // Step 2: the new water extinguishes the adjacent fire.
    const second = step(first.grid, builtinRules);
    expect(second.grid).toEqual([['empty', 'water', 'water']]);
    expect(second.changes).toEqual([
      { x: 0, y: 0, from: 'fire', to: 'empty', ruleId: 'water-extinguishes-fire' },
    ]);

    // Step 3: the grid is stable.
    const settled = settle(grid, builtinRules);
    expect(settled.settled).toBe(true);
    expect(settled.steps).toBe(3);
    expect(settled.grid).toEqual([['empty', 'water', 'water']]);
  });
});
