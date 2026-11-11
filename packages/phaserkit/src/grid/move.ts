// Turn resolution for the grid adapter.
// Gameplay behavior comes from block effects and the shared interaction engine;
// this file contains no block ids and no interaction rule logic.

import type { BlockDef, Effect } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import { step } from '../interactions/step.js';
import {
  DIRECTIONS,
  cloneWorld,
  isGridPassable,
  type Dir,
  type GridContext,
  type GridEvent,
  type GridWorld,
} from './world.js';

const CONVEYOR_CHAIN_LIMIT = 8;

function blockDefAt(
  world: GridWorld,
  x: number,
  y: number,
  registry: Registry
): BlockDef | undefined {
  const row = world.grid[y];
  if (!row) return undefined;

  const blockId = row[x];
  return blockId ? registry.get(blockId) : undefined;
}

function blockDefHere(world: GridWorld, registry: Registry): BlockDef | undefined {
  return blockDefAt(world, world.actor.x, world.actor.y, registry);
}

function findEffect(
  def: BlockDef | undefined,
  kind: Effect['kind']
): Effect | undefined {
  return def?.effects.find((effect) => effect.kind === kind);
}

function isPassableAt(
  world: GridWorld,
  x: number,
  y: number,
  registry: Registry
): boolean {
  return isGridPassable(blockDefAt(world, x, y, registry));
}

function tryStep(world: GridWorld, dir: Dir, registry: Registry): boolean {
  const { dx, dy } = DIRECTIONS[dir];
  const x = world.actor.x + dx;
  const y = world.actor.y + dy;

  if (!isPassableAt(world, x, y, registry)) return false;

  world.actor = { x, y };
  return true;
}

// Hazard, goal and swim checks for every cell the actor enters, including cells
// reached during slide, launch and conveyor movement.
function enter(world: GridWorld, events: GridEvent[], registry: Registry): void {
  if (world.status !== 'playing') return;

  const def = blockDefHere(world, registry);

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

// Ice and similar surfaces keep the actor moving in the input direction while
// it stays on a slide cell. The W*H bound guarantees termination even if a
// custom level creates an unusually long run.
function slide(
  world: GridWorld,
  dir: Dir,
  events: GridEvent[],
  registry: Registry
): void {
  const limit = world.grid.length * (world.grid[0]?.length ?? 0);
  let moved = 0;

  while (world.status === 'playing' && moved < limit) {
    if (!findEffect(blockDefHere(world, registry), 'slide')) break;
    if (!tryStep(world, dir, registry)) break;

    moved += 1;
    enter(world, events, registry);
  }
}

// Springs displace the actor north immediately. The launch starts whenever the
// actor is standing on a launch cell, including on a turn whose input was
// blocked, so a player can never be stuck on a spring.
function launch(world: GridWorld, events: GridEvent[], registry: Registry): void {
  if (world.status !== 'playing') return;

  const effect = findEffect(blockDefHere(world, registry), 'launch');
  if (!effect || effect.kind !== 'launch') return;

  let distance = 0;
  while (distance < effect.power && world.status === 'playing') {
    if (!tryStep(world, 'U', registry)) break;

    distance += 1;
    enter(world, events, registry);
  }

  events.push({ type: 'launched', distance });
}

// Conveyors push the actor one cell per tick while it remains on a conveyor,
// bounded to prevent an endless chain of conveyor cells.
function conveyor(world: GridWorld, events: GridEvent[], registry: Registry): void {
  let moved = 0;

  while (world.status === 'playing' && moved < CONVEYOR_CHAIN_LIMIT) {
    const effect = findEffect(blockDefHere(world, registry), 'conveyor');
    if (!effect || effect.kind !== 'conveyor') break;

    const dir: Dir = effect.direction === 'left' ? 'L' : 'R';
    if (!tryStep(world, dir, registry)) break;

    moved += 1;
    enter(world, events, registry);
  }
}

// A transformation may create a hazard under the actor; the engine reports the
// changes, and the adapter applies the resulting death.
function postStepHazard(world: GridWorld, events: GridEvent[], registry: Registry): void {
  if (world.status !== 'playing') return;

  const def = blockDefHere(world, registry);
  if (findEffect(def, 'hazard')) {
    world.status = 'dead';
    events.push({ type: 'died', cause: world.grid[world.actor.y][world.actor.x] });
  }
}

// Resolve one turn in the fixed order from the grid adapter spec:
// input movement, slide, launch, conveyor, interaction step, post-step hazard.
// Surface effects still resolve when the input move is blocked, and the
// interaction engine still ticks, so a player can wait for a transformation.
export function move(
  world: GridWorld,
  dir: Dir,
  ctx: GridContext
): { world: GridWorld; events: GridEvent[] } {
  if (world.status !== 'playing') {
    return { world, events: [] };
  }

  const next = cloneWorld(world);
  next.turn = world.turn + 1;
  next.status = 'playing';
  const events: GridEvent[] = [];

  if (!tryStep(next, dir, ctx.registry)) {
    events.push({ type: 'blocked' });
  } else {
    enter(next, events, ctx.registry);
  }

  if (next.status === 'playing') {
    slide(next, dir, events, ctx.registry);
    launch(next, events, ctx.registry);
    conveyor(next, events, ctx.registry);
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
