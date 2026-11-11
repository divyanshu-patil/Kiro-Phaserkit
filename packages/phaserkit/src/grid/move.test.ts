// Tests for the pure grid adapter: world model, turn pipeline, history, and the
// property-based guarantees from the grid adapter design.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import type { Level } from '../core/schema.js';
import { createRegistry } from '../core/registry.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import { builtinRules, type InteractionRule } from '../interactions/rules.js';
import {
  createGridContext,
  createWorld,
  isGridPassable,
  move,
  push,
  undo,
  type Dir,
  type GridWorld,
} from './index.js';

function makeLevel(
  tiles: string[],
  spawn: { x: number; y: number },
  goal: { x: number; y: number }
): Level {
  return { version: 1, name: 'test', mode: 'grid', tiles, spawn, goal };
}

function worldFrom(
  rows: string[][],
  actor: { x: number; y: number },
  goal: { x: number; y: number } = { x: 0, y: 0 }
): GridWorld {
  return {
    grid: rows.map((row) => [...row]),
    actor: { ...actor },
    goal: { ...goal },
    status: 'playing',
    turn: 0,
  };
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

  it('rejects a spawn outside the grid', () => {
    const error = captureError(() =>
      createWorld(makeLevel(['..'], { x: 2, y: 0 }, { x: 1, y: 0 }), registry)
    );

    expect(error.code).toBe(PhaserKitErrorCode.OUT_OF_BOUNDS);
  });

  it('rejects an unknown tile character', () => {
    const error = captureError(() =>
      createWorld(makeLevel(['.?'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry)
    );

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_TILE);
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

describe('move: basic movement', () => {
  it('moves one cell in each direction', () => {
    const world = createWorld(makeLevel(['...', '...', '...'], { x: 1, y: 1 }, { x: 0, y: 0 }), registry);

    const right = move(world, 'R', context).world;
    expect(right.actor).toEqual({ x: 2, y: 1 });

    const up = move(world, 'U', context).world;
    expect(up.actor).toEqual({ x: 1, y: 0 });

    const down = move(world, 'D', context).world;
    expect(down.actor).toEqual({ x: 1, y: 2 });

    const left = move(world, 'L', context).world;
    expect(left.actor).toEqual({ x: 0, y: 1 });
  });

  it('stays in place and emits blocked for walls and grid edges', () => {
    const walled = createWorld(makeLevel(['.#', '..'], { x: 0, y: 0 }, { x: 1, y: 1 }), registry);

    const intoWall = move(walled, 'R', context);
    expect(intoWall.world.actor).toEqual({ x: 0, y: 0 });
    expect(intoWall.events).toEqual([{ type: 'blocked' }]);
    expect(intoWall.world.turn).toBe(1);

    const intoEdge = move(walled, 'L', context);
    expect(intoEdge.world.actor).toEqual({ x: 0, y: 0 });
    expect(intoEdge.events).toEqual([{ type: 'blocked' }]);
  });

  it('freezes further moves while dead or won', () => {
    const world = createWorld(makeLevel(['..'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry);
    const dead: GridWorld = { ...world, status: 'dead' };
    const won: GridWorld = { ...world, status: 'won' };

    expect(move(dead, 'R', context)).toEqual({ world: dead, events: [] });
    expect(move(won, 'R', context)).toEqual({ world: won, events: [] });
  });
});

describe('move: enter checks', () => {
  it('kills the actor on a hazard and names the cause', () => {
    const world = createWorld(makeLevel(['.F', '..'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('dead');
    expect(result.events).toEqual([{ type: 'died', cause: 'fire' }]);
  });

  it('wins when the actor enters the goal', () => {
    const world = createWorld(makeLevel(['..'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('won');
    expect(result.events).toEqual([{ type: 'goal_reached' }]);
  });

  it('emits entered_swim when the actor enters water', () => {
    const world = createWorld(makeLevel(['.W.'], { x: 0, y: 0 }, { x: 2, y: 0 }), registry);

    const result = move(world, 'R', context);

    expect(result.events).toContainEqual({ type: 'entered_swim' });
    expect(result.world.actor).toEqual({ x: 1, y: 0 });
  });
});

describe('move: slide', () => {
  it('slides across consecutive ice cells and stops before a wall', () => {
    const world = createWorld(makeLevel(['.IIII#', '......'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 4, y: 0 });
    expect(result.events).toEqual([]);
  });

  it('stops at the grid edge', () => {
    const world = createWorld(makeLevel(['.III', '....'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 3, y: 0 });
  });

  it('stops on a goal reached during the slide', () => {
    const world = createWorld(makeLevel(['.III.', '.....'], { x: 0, y: 0 }, { x: 4, y: 0 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 4, y: 0 });
    expect(result.world.status).toBe('won');
    expect(result.events).toContainEqual({ type: 'goal_reached' });
  });

  it('kills the actor on a hazard reached during the slide', () => {
    const world = createWorld(makeLevel(['.IIF#', '.....'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('dead');
    expect(result.events).toContainEqual({ type: 'died', cause: 'fire' });
    expect(result.world.actor).toEqual({ x: 3, y: 0 });
  });
});

describe('move: launch', () => {
  it('launches upward from a spring and reports the distance', () => {
    const world = createWorld(makeLevel(['...', 'S..', '...'], { x: 0, y: 2 }, { x: 2, y: 2 }), registry);

    const result = move(world, 'U', context);

    expect(result.world.actor).toEqual({ x: 0, y: 0 });
    expect(result.events).toContainEqual({ type: 'launched', distance: 1 });
  });

  it('reports zero distance when a solid block is directly above', () => {
    const world = createWorld(makeLevel(['#..', 'S..', '...'], { x: 0, y: 2 }, { x: 2, y: 2 }), registry);

    const result = move(world, 'U', context);

    expect(result.world.actor).toEqual({ x: 0, y: 1 });
    expect(result.events).toContainEqual({ type: 'launched', distance: 0 });
  });

  it('kills the actor when the launch enters a hazard', () => {
    const world = createWorld(makeLevel(['F..', 'S..', '...'], { x: 0, y: 2 }, { x: 2, y: 2 }), registry);

    const result = move(world, 'U', context);

    expect(result.world.status).toBe('dead');
    expect(result.events).toContainEqual({ type: 'died', cause: 'fire' });
  });

  it('launches even when the input move is blocked', () => {
    const world = worldFrom(
      [
        ['empty', 'empty', 'empty'],
        ['wall', 'spring', 'empty'],
        ['wall', 'wall', 'wall'],
      ],
      { x: 1, y: 1 }
    );

    const result = move(world, 'L', context);

    expect(result.events[0]).toEqual({ type: 'blocked' });
    expect(result.events).toContainEqual({ type: 'launched', distance: 1 });
    expect(result.world.actor).toEqual({ x: 1, y: 0 });
  });
});

describe('move: conveyor', () => {
  it('rides a conveyor chain and stops when it leaves conveyor cells', () => {
    const world = createWorld(makeLevel(['.>>..#', '......'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 3, y: 0 });
  });

  it('pushes left on a left conveyor', () => {
    const world = createWorld(makeLevel(['.<..', '....'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 0, y: 0 });
  });

  it('limits a conveyor chain to eight cells', () => {
    const world = createWorld(
      makeLevel(['.>>>>>>>>>>.', '............'], { x: 0, y: 0 }, { x: 0, y: 1 }),
      registry
    );

    const result = move(world, 'R', context);

    expect(result.world.actor).toEqual({ x: 9, y: 0 });
  });

  it('kills the actor when a conveyor pushes it into a hazard', () => {
    const world = createWorld(makeLevel(['.>^#', '....'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

    const result = move(world, 'R', context);

    expect(result.world.status).toBe('dead');
    expect(result.events).toContainEqual({ type: 'died', cause: 'spikes' });
  });

  it('pushes even when the input move is blocked', () => {
    const world = worldFrom(
      [
        ['empty', 'conveyor-right', 'empty'],
        ['wall', 'wall', 'wall'],
      ],
      { x: 1, y: 0 }
    );

    const result = move(world, 'D', context);

    expect(result.events[0]).toEqual({ type: 'blocked' });
    expect(result.world.actor).toEqual({ x: 2, y: 0 });
  });
});

describe('move: interaction integration', () => {
  // Actor waits on the centre cell, a wall below makes every input move blocked.
  // Fire and ice are adjacent in the top row so one interaction step must run.
  const blockedLevel = () => makeLevel(['#FI', '...', '###'], { x: 1, y: 1 }, { x: 2, y: 1 });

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
    const world = createWorld(makeLevel(['###', '#WI', '...'], { x: 1, y: 1 }, { x: 0, y: 2 }), registry);

    const result = move(world, 'U', ctx);

    expect(result.world.status).toBe('dead');
    expect(result.events).toContainEqual({ type: 'died', cause: 'fire' });
    expect(result.world.grid[1][1]).toBe('fire');
  });

  it('does not tick interactions after the actor dies', () => {
    const world = createWorld(makeLevel(['.F', '..'], { x: 0, y: 0 }, { x: 0, y: 1 }), registry);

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

describe('history', () => {
  it('restores the exact previous world', () => {
    const world = createWorld(makeLevel(['...', '...'], { x: 0, y: 0 }, { x: 2, y: 1 }), registry);
    const history = push([], world);
    const moved = move(world, 'R', context).world;

    const restored = undo(history);

    expect(restored.world).toEqual(world);
    expect(restored.history).toEqual([]);
    expect(restored.world).not.toBe(moved);
  });

  it('restores a sequence of moves in reverse order', () => {
    const initial = createWorld(makeLevel(['...', '...'], { x: 0, y: 0 }, { x: 2, y: 1 }), registry);
    let history: GridWorld[] = [];
    let world = initial;

    for (const dir of ['R', 'D', 'L'] as const) {
      history = push(history, world);
      world = move(world, dir, context).world;
    }

    for (let i = 0; i < 3; i++) {
      const restored = undo(history);
      history = restored.history;
      world = restored.world;
    }

    expect(world).toEqual(initial);
  });

  it('snapshots by value, so later mutations do not rewrite history', () => {
    const world = createWorld(makeLevel(['..'], { x: 0, y: 0 }, { x: 1, y: 0 }), registry);
    const history = push([], world);

    world.grid[0][0] = 'wall';

    expect(history[0].grid[0][0]).toBe('empty');
  });

  it('rejects undo with an empty history', () => {
    const error = captureError(() => undo([]));

    expect(error.code).toBe(PhaserKitErrorCode.EMPTY_HISTORY);
  });
});

describe('move: purity and determinism', () => {
  const blockedLevel = () => makeLevel(['#FI', '...', '###'], { x: 1, y: 1 }, { x: 2, y: 1 });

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

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

const blockIds = [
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

type WorldAndDir = { world: GridWorld; dir: Dir };

function worldAndDirArb(): fc.Arbitrary<WorldAndDir> {
  return fc.integer({ min: 1, max: 5 }).chain((width) =>
    fc.integer({ min: 1, max: 5 }).chain((height) =>
      fc
        .tuple(
          fc.array(
            fc.array(fc.constantFrom(...blockIds), { minLength: width, maxLength: width }),
            { minLength: height, maxLength: height }
          ),
          fc.integer({ min: 0, max: width - 1 }),
          fc.integer({ min: 0, max: height - 1 }),
          fc.integer({ min: 0, max: width - 1 }),
          fc.integer({ min: 0, max: height - 1 }),
          fc.constantFrom<Dir>('U', 'D', 'L', 'R')
        )
        .map(([grid, spawnX, spawnY, goalX, goalY, dir]) => {
          // A spawn cell must be passable; engine interactions only produce
          // passable cells for the two built-in rules.
          grid[spawnY][spawnX] = 'empty';

          return {
            world: {
              grid,
              actor: { x: spawnX, y: spawnY },
              goal: { x: goalX, y: goalY },
              status: 'playing' as const,
              turn: 0,
            },
            dir,
          };
        })
    )
  );
}

describe('Feature: grid-adapter, Property 1: purity and determinism', () => {
  it('returns equal results for equal inputs and never mutates the world', () => {
    fc.assert(
      fc.property(worldAndDirArb(), ({ world, dir }) => {
        const before = JSON.parse(JSON.stringify(world)) as GridWorld;

        const first = move(world, dir, context);
        const second = move(world, dir, context);

        expect(first).toEqual(second);
        expect(world).toEqual(before);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: grid-adapter, Property 2: actor stays legal', () => {
  it('keeps the actor inside bounds and on a passable cell', () => {
    fc.assert(
      fc.property(worldAndDirArb(), ({ world, dir }) => {
        const result = move(world, dir, context);
        const { actor, grid } = result.world;

        expect(actor.y).toBeGreaterThanOrEqual(0);
        expect(actor.y).toBeLessThan(grid.length);
        expect(actor.x).toBeGreaterThanOrEqual(0);
        expect(actor.x).toBeLessThan(grid[0].length);

        const blockId = grid[actor.y][actor.x];
        expect(isGridPassable(registry.get(blockId))).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: grid-adapter, Property 3: bounded resolution', () => {
  it('terminates within slide, launch, and conveyor bounds', () => {
    fc.assert(
      fc.property(worldAndDirArb(), ({ world, dir }) => {
        const width = world.grid[0].length;
        const height = world.grid.length;
        const start = { ...world.actor };

        const result = move(world, dir, context);
        const { actor } = result.world;

        const displacement = Math.abs(actor.x - start.x) + Math.abs(actor.y - start.y);
        expect(displacement).toBeLessThanOrEqual(width * height + 16);
        expect(result.world.turn).toBe(world.turn + 1);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: grid-adapter, Property 4: dead worlds are frozen', () => {
  it('returns an equal world and no events for dead or won worlds', () => {
    fc.assert(
      fc.property(
        worldAndDirArb(),
        fc.constantFrom('dead' as const, 'won' as const),
        ({ world, dir }, status) => {
          const frozen: GridWorld = { ...world, status };

          expect(move(frozen, dir, context)).toEqual({ world: frozen, events: [] });
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: grid-adapter, Property 5: undo restores', () => {
  it('restores a world equal to the original after a move', () => {
    fc.assert(
      fc.property(worldAndDirArb(), ({ world, dir }) => {
        const history = push([], world);

        move(world, dir, context);

        const restored = undo(history);
        expect(restored.world).toEqual(world);
        expect(restored.history).toEqual([]);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: grid-adapter, Property 6: hazards are never skipped', () => {
  it('dies when a slide crosses a hazard cell', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 8 }),
        fc.constantFrom('fire', 'spikes'),
        fc.integer({ min: 1, max: 7 }),
        (width, hazard, hazardOffset) => {
          const hazardX = Math.min(hazardOffset, width - 1);
          const row = Array.from({ length: width }, () => 'ice');
          row[0] = 'empty';
          row[hazardX] = hazard;

          const world = worldFrom([row], { x: 0, y: 0 });
          const result = move(world, 'R', context);

          expect(result.world.status).toBe('dead');
          expect(result.events).toContainEqual({ type: 'died', cause: hazard });
        }
      ),
      { numRuns: 100 }
    );
  });
});
