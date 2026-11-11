// Turn resolution for the grid adapter's interaction integration.
// Gameplay behavior comes from block effects and the shared interaction engine;
// this file contains no block ids and no interaction rule logic.
//
// Slide, launch and conveyor resolution belong to spec 03 tasks 2.2-2.4. They
// are intentionally not implemented here: `ice`, `spring` and the conveyors are
// `solid: true`, which conflicts with the grid requirement that the actor can
// stand on them. That architectural question must be resolved for spec 03.

import type { BlockDef, Effect } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import { step } from '../interactions/step.js';
import {
  DIRECTIONS,
  type Dir,
  type GridContext,
  type GridEvent,
  type GridWorld,
} from './world.js';

function blockAt(world: GridWorld, registry: Registry): BlockDef | undefined {
  return registry.get(world.grid[world.actor.y][world.actor.x]);
}

function findEffect(
  def: BlockDef | undefined,
  kind: Effect['kind']
): Effect | undefined {
  return def?.effects.find((effect) => effect.kind === kind);
}

function isSolidAt(world: GridWorld, x: number, y: number, registry: Registry): boolean {
  if (y < 0 || y >= world.grid.length) return true;

  const row = world.grid[y];
  if (x < 0 || x >= row.length) return true;

  return registry.get(row[x])?.solid === true;
}

function tryStep(world: GridWorld, dir: Dir, registry: Registry): boolean {
  const { dx, dy } = DIRECTIONS[dir];
  const x = world.actor.x + dx;
  const y = world.actor.y + dy;

  if (isSolidAt(world, x, y, registry)) return false;

  world.actor = { x, y };
  return true;
}

// Hazard, goal and swim checks for the cell the actor enters.
function enter(world: GridWorld, events: GridEvent[], registry: Registry): void {
  if (world.status !== 'playing') return;

  const def = blockAt(world, registry);

  if (findEffect(def, 'hazard')) {
    world.status = 'dead';
    events.push({ type: 'died', cause: world.grid[world.actor.y][world.actor.x] });
    return;
  }

  if (world.actor.x === world.goal.x && world.actor.y === world.goal.y) {
    world.status = 'won';
    events.push({ type: 'goal_reached' });
    return;
  }

  if (findEffect(def, 'swim')) {
    events.push({ type: 'entered_swim' });
  }
}

// A transformation may create a hazard under the actor; the engine reports the
// changes, and the adapter applies the resulting death.
function postStepHazard(world: GridWorld, events: GridEvent[], registry: Registry): void {
  if (world.status !== 'playing') return;

  const def = blockAt(world, registry);
  if (findEffect(def, 'hazard')) {
    world.status = 'dead';
    events.push({ type: 'died', cause: world.grid[world.actor.y][world.actor.x] });
  }
}

// Resolve one turn: input movement, interaction step, post-step hazard check.
// A blocked input still consumes the turn and ticks the interaction engine, so a
// player can wait for a transformation without moving.
export function move(
  world: GridWorld,
  dir: Dir,
  ctx: GridContext
): { world: GridWorld; events: GridEvent[] } {
  if (world.status !== 'playing') {
    return { world, events: [] };
  }

  const next: GridWorld = {
    grid: world.grid.map((row) => [...row]),
    actor: { ...world.actor },
    goal: { ...world.goal },
    status: 'playing',
    turn: world.turn + 1,
  };
  const events: GridEvent[] = [];

  if (!tryStep(next, dir, ctx.registry)) {
    events.push({ type: 'blocked' });
  } else {
    enter(next, events, ctx.registry);
  }

  if (next.status === 'playing') {
    const result = step(next.grid, ctx.rules);
    next.grid = result.grid;

    if (result.changes.length > 0) {
      events.push({ type: 'changed', changes: result.changes });
    }

    postStepHazard(next, events, ctx.registry);
  }

  return { world: next, events };
}
