// Grid world model for the turn-based adapter.
// This is pure TypeScript with no Phaser dependency.

import { defaultLegend } from '../core/level.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type { BlockDef, Level } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import { validateRules, type InteractionRule } from '../interactions/rules.js';
import type { Change } from '../interactions/step.js';

export type Dir = 'U' | 'D' | 'L' | 'R';

export interface GridWorld {
  grid: string[][]; // block ids, indexed [y][x]
  actor: { x: number; y: number };
  goal: { x: number; y: number };
  status: 'playing' | 'dead' | 'won';
  turn: number;
}

export type GridEvent =
  | { type: 'blocked' }
  | { type: 'launched'; distance: number }
  | { type: 'entered_swim' }
  | { type: 'died'; cause: string }
  | { type: 'goal_reached' }
  | { type: 'changed'; changes: Change[] };

export interface GridContext {
  registry: Registry;
  rules: InteractionRule[];
}

export const DIRECTIONS: Record<Dir, { dx: number; dy: number }> = {
  U: { dx: 0, dy: -1 },
  D: { dx: 0, dy: 1 },
  L: { dx: -1, dy: 0 },
  R: { dx: 1, dy: 0 },
};

// Effects that require the actor to occupy the cell rather than collide with
// it from outside. In the platformer these are physically solid surfaces; in
// the grid they must be enterable so the effect can resolve.
const SURFACE_EFFECTS = new Set(['slide', 'launch', 'conveyor']);

export function hasSurfaceEffect(def: BlockDef): boolean {
  return def.effects.some((effect) => SURFACE_EFFECTS.has(effect.kind));
}

// Grid passability is not the same as the platformer `solid` flag. A solid
// block is impassable in the grid unless it carries a surface effect, in which
// case the actor steps onto it and the effect decides what happens next.
export function isGridPassable(def: BlockDef | undefined): boolean {
  if (!def) return false;
  return !def.solid || hasSurfaceEffect(def);
}

export function cloneWorld(world: GridWorld): GridWorld {
  return {
    grid: world.grid.map((row) => [...row]),
    actor: { ...world.actor },
    goal: { ...world.goal },
    status: world.status,
    turn: world.turn,
  };
}

// Public integration point: registered rules are validated once, before any
// turn can run, and the adapter keeps its own copy of the array.
export function createGridContext(registry: Registry, rules: InteractionRule[]): GridContext {
  validateRules(rules, registry);
  return { registry, rules: [...rules] };
}

function resolveGrid(level: Level, registry: Registry): string[][] {
  const legend = { ...defaultLegend, ...level.legend };

  return level.tiles.map((row, y) =>
    [...row].map((char, x) => {
      const blockId = legend[char];
      if (!blockId) {
        throw new PhaserKitError(
          PhaserKitErrorCode.UNKNOWN_TILE,
          `Unknown tile character '${char}' at row ${y}, col ${x}`,
          { tileChar: char, row: y, col: x }
        );
      }
      if (!registry.get(blockId)) {
        throw new PhaserKitError(
          PhaserKitErrorCode.UNKNOWN_TILE,
          `Tile character '${char}' resolves to unknown block '${blockId}' at row ${y}, col ${x}`,
          { tileChar: char, row: y, col: x }
        );
      }
      return blockId;
    })
  );
}

export function createWorld(level: Level, registry: Registry): GridWorld {
  const grid = resolveGrid(level, registry);
  const spawnBlock = grid[level.spawn.y]?.[level.spawn.x];

  if (!spawnBlock) {
    throw new PhaserKitError(
      PhaserKitErrorCode.OUT_OF_BOUNDS,
      `Spawn at (${level.spawn.x}, ${level.spawn.y}) is out of bounds`,
      { x: level.spawn.x, y: level.spawn.y }
    );
  }
  if (registry.get(spawnBlock)?.solid) {
    throw new PhaserKitError(
      PhaserKitErrorCode.SPAWN_IN_SOLID,
      `Spawn at (${level.spawn.x}, ${level.spawn.y}) is inside solid block '${spawnBlock}'`,
      { x: level.spawn.x, y: level.spawn.y, blockId: spawnBlock }
    );
  }

  return {
    grid,
    actor: { x: level.spawn.x, y: level.spawn.y },
    goal: { x: level.goal.x, y: level.goal.y },
    status: 'playing',
    turn: 0,
  };
}
