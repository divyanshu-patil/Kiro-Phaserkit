// Integration tests for the grid adapter's use of the shared interaction engine.
import { describe, it, expect } from 'vitest';
import type { Level } from '../core/schema.js';
import { createRegistry } from '../core/registry.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import { builtinRules, type InteractionRule } from '../interactions/rules.js';
import { createGridContext, createWorld, move } from './index.js';

function makeLevel(
  tiles: string[],
  spawn: { x: number; y: number },
  goal: { x: number; y: number }
): Level {
  return { version: 1, name: 'test', mode: 'grid', tiles, spawn, goal };
}

function captureError(fn: () => void): PhaserKitError {
  try {
    fn();
  } catch (error) {
    if (error instanceof PhaserKitError) return error;
    throw error;
  }
  throw new Error('Expected the call to throw');
}

const registry = createRegistry();
const context = createGridContext(registry, builtinRules);

// Actor waits on the centre cell, a wall below makes every input move blocked.
// Fire and ice are adjacent in the top row so one interaction step must run.
const blockedLevel = () => makeLevel(['#FI', '...', '###'], { x: 1, y: 1 }, { x: 2, y: 1 });

describe('createWorld', () => {
  it('resolves the legend to block ids and copies spawn and goal', () => {
    const world = createWorld(
      makeLevel(['#I.', '.S>'], { x: 2, y: 0 }, { x: 2, y: 1 }),
      registry
    );

    expect(world.grid).toEqual([
      ['wall', 'ice', 'empty'],
      ['empty', 'spring', 'conveyor-right'],
    ]);
    expect(world.actor).toEqual({ x: 2, y: 0 });
    expect(world.goal).toEqual({ x: 2, y: 1 });
    expect(world.status).toBe('playing');
    expect(world.turn).toBe(0);
  });

  it('rejects a spawn inside a solid block', () => {
    const error = captureError(() =>
      createWorld(makeLevel(['#.'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry)
    );

    expect(error.code).toBe(PhaserKitErrorCode.SPAWN_IN_SOLID);
  });
});

describe('createGridContext', () => {
  it('validates rules once and keeps its own copy', () => {
    const rules = [...builtinRules];
    const ctx = createGridContext(registry, rules);

    expect(ctx.rules).toEqual(rules);
    expect(ctx.rules).not.toBe(rules);
  });

  it('rejects invalid rules before a turn can run', () => {
    const bad: InteractionRule[] = [
      { id: 'bad', trigger: 'missing', target: 'fire', neighborhood: 'adjacent4', result: 'empty' },
    ];

    const error = captureError(() => createGridContext(registry, bad));

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
  });
});

describe('move: interaction integration', () => {
  it('ticks the interaction engine even when the input move is blocked', () => {
    const world = createWorld(blockedLevel(), registry);

    const result = move(world, 'D', context);

    expect(result.events[0]).toEqual({ type: 'blocked' });
    expect(result.events).toContainEqual({
      type: 'changed',
      changes: [{ x: 2, y: 0, from: 'ice', to: 'water', ruleId: 'fire-melts-ice' }],
    });
    expect(result.world.actor).toEqual({ x: 1, y: 1 });
    expect(result.world.grid[0]).toEqual(['wall', 'fire', 'water']);
    expect(result.world.turn).toBe(1);
  });

  it('includes the engine change list in the turn result', () => {
    const world = createWorld(blockedLevel(), registry);

    const result = move(world, 'D', context);
    const changed = result.events.find((event) => event.type === 'changed');

    expect(changed).toBeDefined();
    expect(changed?.type === 'changed' ? changed.changes : []).toHaveLength(1);
  });

  it('kills the actor when a transformation creates a hazard underneath it', () => {
    // Custom rule: ice ignites adjacent water into fire. The actor stands on
    // water and waits, so the post-step hazard check must end the turn in death.
    const rules: InteractionRule[] = [
      ...builtinRules,
      { id: 'water-ignites', trigger: 'ice', target: 'water', neighborhood: 'adjacent4', result: 'fire' },
    ];
    const ctx = createGridContext(registry, rules);
    const world = createWorld(
      makeLevel(['###', '#WI', '...'], { x: 1, y: 1 }, { x: 0, y: 2 }),
      registry
    );

    const result = move(world, 'U', ctx);

    expect(result.world.status).toBe('dead');
    expect(result.events).toContainEqual({ type: 'died', cause: 'fire' });
    expect(result.world.grid[1][1]).toBe('fire');
  });

  it('does not tick interactions after the actor dies', () => {
    const world = createWorld(
      makeLevel(['.F', '..'], { x: 0, y: 0 }, { x: 0, y: 1 }),
      registry
    );

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('dead');
    expect(result.events).toEqual([{ type: 'died', cause: 'fire' }]);
  });

  it('does not tick interactions after the actor reaches the goal', () => {
    const world = createWorld(makeLevel(['..'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('won');
    expect(result.events).toEqual([{ type: 'goal_reached' }]);
  });
});

describe('move: enter checks', () => {
  it('emits entered_swim when the actor enters water', () => {
    const world = createWorld(makeLevel(['.W.'], { x: 0, y: 0 }, { x: 2, y: 0 }), registry);

    const result = move(world, 'R', context);

    expect(result.events).toContainEqual({ type: 'entered_swim' });
    expect(result.world.actor).toEqual({ x: 1, y: 0 });
  });

  it('freezes further moves while dead or won', () => {
    const dead = {
      ...createWorld(makeLevel(['.F', '..'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry),
      status: 'dead' as const,
    };

    const result = move(dead, 'L', context);

    expect(result.world).toEqual(dead);
    expect(result.events).toEqual([]);
  });
});

describe('move: purity and determinism', () => {
  it('does not mutate the input world and repeats equal results', () => {
    const world = createWorld(blockedLevel(), registry);
    const before = {
      grid: world.grid.map((row) => [...row]),
      actor: { ...world.actor },
      turn: world.turn,
    };

    const first = move(world, 'D', context);
    const second = move(world, 'D', context);

    expect(first).toEqual(second);
    expect(world.grid).toEqual(before.grid);
    expect(world.actor).toEqual(before.actor);
    expect(world.turn).toBe(before.turn);
  });
});
