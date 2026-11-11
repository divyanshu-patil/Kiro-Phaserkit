// Integration tests for the platformer adapter's interaction ticker.
import { describe, it, expect } from 'vitest';
import type { Level } from '../core/schema.js';
import { createRegistry } from '../core/registry.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import { builtinRules, type InteractionRule } from '../interactions/rules.js';
import { createInteractionTicker } from './interaction.js';
import { createGridContext, createWorld, move } from '../grid/index.js';

function captureError(fn: () => void): PhaserKitError {
  try {
    fn();
  } catch (error) {
    if (error instanceof PhaserKitError) return error;
    throw error;
  }
  throw new Error('Expected the call to throw');
}

function makeLevel(
  tiles: string[],
  spawn: { x: number; y: number },
  goal: { x: number; y: number }
): Level {
  return { version: 1, name: 'test', mode: 'platformer', tiles, spawn, goal };
}

const registry = createRegistry();
const ticker = createInteractionTicker(builtinRules, registry);

describe('createInteractionTicker', () => {
  it('validates rules once at integration time', () => {
    const bad: InteractionRule[] = [
      { id: 'bad', trigger: 'missing', target: 'fire', neighborhood: 'adjacent4', result: 'empty' },
    ];

    const error = captureError(() => createInteractionTicker(bad, registry));

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
  });

  it('applies the shared engine rules to a tile grid', () => {
    const result = ticker.tick([['fire', 'ice', 'water']]);

    expect(result.grid).toEqual([['fire', 'water', 'water']]);
    expect(result.changes).toEqual([
      { x: 1, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' },
    ]);
  });

  it('does not mutate the grid and preserves its shape', () => {
    const grid = [
      ['fire', 'ice', 'water', 'empty'],
      ['empty', 'fire', 'ice', 'water'],
    ];
    const before = grid.map((row) => [...row]);

    const result = ticker.tick(grid);

    expect(grid).toEqual(before);
    expect(result.grid).toHaveLength(2);
    expect(result.grid[0]).toHaveLength(4);
  });

  it('is deterministic for equal inputs', () => {
    const grid = [['ice', 'fire', 'water']];

    expect(ticker.tick(grid)).toEqual(ticker.tick(grid));
  });
});

describe('cross-adapter agreement', () => {
  it('grid turns and platformer ticks produce the same engine changes', () => {
    // Actor waits on an empty cell with a wall below; fire and ice are adjacent
    // in the top row, so exactly one interaction step runs during the turn.
    const level = makeLevel(['#FI', '...', '###'], { x: 1, y: 1 }, { x: 2, y: 1 });
    const world = createWorld(level, registry);
    const context = createGridContext(registry, builtinRules);

    const turn = move(world, 'D', context);
    const changed = turn.events.find((event) => event.type === 'changed');
    const gridChanges = changed?.type === 'changed' ? changed.changes : [];

    const tick = ticker.tick(world.grid);

    expect(tick.changes).toEqual(gridChanges);
    expect(tick.grid).toEqual(turn.world.grid);
  });
});
