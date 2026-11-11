// Step and settle functions for the interaction engine.
// This is pure TypeScript with no Phaser dependency.

import type { InteractionRule } from './rules.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';

export type BlockGrid = string[][]; // block ids, indexed [y][x]

export interface Change {
  x: number;
  y: number;
  from: string;
  to: string;
  ruleId: string;
}

export interface StepResult {
  grid: BlockGrid;
  changes: Change[];
}

export interface SettleResult {
  grid: BlockGrid;
  steps: number;
  settled: boolean;
}

function cloneGrid(grid: BlockGrid): BlockGrid {
  return grid.map((row) => [...row]);
}

// Validate that the grid is rectangular. An empty grid is valid.
// This runs at every public boundary so malformed external level data fails
// predictably instead of producing an incidental runtime error.
function validateGridShape(grid: BlockGrid): void {
  const height = grid.length;
  if (height === 0) return;

  const width = grid[0].length;
  for (let y = 0; y < height; y++) {
    const rowWidth = grid[y].length;
    if (rowWidth !== width) {
      throw new PhaserKitError(
        PhaserKitErrorCode.INVALID_GRID_SHAPE,
        `Grid row ${y} has ${rowWidth} columns, expected ${width}`,
        { row: y }
      );
    }
  }
}

// Deterministic code-unit ordering. localeCompare is locale-dependent, so it
// must not be used where equal inputs have to produce equal outputs everywhere.
function compareRuleIds(a: InteractionRule, b: InteractionRule): number {
  if (a.id < b.id) return -1;
  if (a.id > b.id) return 1;
  return 0;
}

// Check the four orthogonal neighbors of (x, y) in the supplied grid snapshot.
// Positions outside the grid never match, so neighbors do not wrap at edges.
function hasNeighbor(grid: BlockGrid, x: number, y: number, blockId: string): boolean {
  const height = grid.length;
  const width = grid[0].length;

  if (y > 0 && grid[y - 1][x] === blockId) return true;
  if (y + 1 < height && grid[y + 1][x] === blockId) return true;
  if (x > 0 && grid[y][x - 1] === blockId) return true;
  if (x + 1 < width && grid[y][x + 1] === blockId) return true;

  return false;
}

// Apply one simultaneous interaction step.
// Triggers are read from the input snapshot; replacements are written to a copy.
// Rules are expected to have passed validateRules and are sorted by id so the
// caller's array order never changes the result.
export function step(grid: BlockGrid, rules: InteractionRule[]): StepResult {
  validateGridShape(grid);

  const next = cloneGrid(grid);
  if (grid.length === 0 || grid[0].length === 0) {
    return { grid: next, changes: [] };
  }

  const sortedRules = [...rules].sort(compareRuleIds);
  const height = grid.length;
  const width = grid[0].length;
  const changes: Change[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = grid[y][x];

      // The first matching rule in sorted order wins for this cell.
      for (const rule of sortedRules) {
        if (rule.target !== from) continue;
        if (!hasNeighbor(grid, x, y, rule.trigger)) continue;

        if (rule.result !== from) {
          next[y][x] = rule.result;
          changes.push({ x, y, from, to: rule.result, ruleId: rule.id });
        }
        break;
      }
    }
  }

  return { grid: next, changes };
}

// Repeat step until no changes occur or maxSteps is reached.
// `steps` counts every step call, including the final no-change call that proves
// the fixpoint. `settled` is true only when that fixpoint was actually observed.
// maxSteps is a safety bound, not a guarantee that arbitrary grids settle in 64.
export function settle(
  grid: BlockGrid,
  rules: InteractionRule[],
  maxSteps: number = 64
): SettleResult {
  validateGridShape(grid);

  if (maxSteps <= 0) {
    return { grid: cloneGrid(grid), steps: 0, settled: false };
  }

  let current = grid;
  let steps = 0;

  while (steps < maxSteps) {
    const result = step(current, rules);
    steps += 1;
    current = result.grid;

    if (result.changes.length === 0) {
      return { grid: current, steps, settled: true };
    }
  }

  return { grid: current, steps, settled: false };
}
