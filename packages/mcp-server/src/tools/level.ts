// Level validation tool, including optional grid solution replay and a bounded
// breadth-first solvability search.

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  PhaserKitError,
  builtinRules,
  parseLevel,
  type Level,
  type Registry,
} from 'phaserkit';
import {
  createGridContext,
  createWorld,
  move,
  type Dir,
  type GridWorld,
} from 'phaserkit/grid';
import type { ServerContext } from '../context.js';
import { errorMessage, jsonResult } from './result.js';

export const VALIDATE_LEVEL_DESCRIPTION =
  'Validate a PhaserKit level in the shared JSON format. Returns { valid, errors, warnings }, replays a grid solution when present, and reports bounded solvability when a grid level has no solution. Read-only.';

const DIRECTIONS: Dir[] = ['U', 'D', 'L', 'R'];
const MAX_BFS_STATES = 200_000;

export interface LevelError {
  code: string;
  message: string;
  row?: number;
  col?: number;
  x?: number;
  y?: number;
  tileChar?: string;
}

export interface SolutionReplay {
  valid: boolean;
  reachedGoal: boolean;
  moves: number;
  status: GridWorld['status'];
  reason?: string;
}

export interface Solvability {
  solvable: true | false | 'unknown';
  visited: number;
}

function stateKey(world: GridWorld): string {
  return `${world.actor.x},${world.actor.y}|${world.grid
    .map((row) => row.join(','))
    .join('/')}`;
}

export function replayGridSolution(
  level: Level,
  registry: Registry,
  solution: string
): SolutionReplay {
  let world = createWorld(level, registry);
  const context = createGridContext(registry, builtinRules);
  const input = solution.replace(/\s+/g, '').toUpperCase();
  let moves = 0;

  if (world.actor.x === world.goal.x && world.actor.y === world.goal.y) {
    return { valid: true, reachedGoal: true, moves: 0, status: 'playing' };
  }

  for (const char of input) {
    if (!['U', 'D', 'L', 'R'].includes(char)) {
      return {
        valid: false,
        reachedGoal: false,
        moves,
        status: world.status,
        reason: `Invalid move '${char}' at position ${moves}`,
      };
    }

    const result = move(world, char as Dir, context);
    world = result.world;
    moves += 1;

    if (world.status === 'won') {
      return { valid: true, reachedGoal: true, moves, status: 'won' };
    }
    if (world.status === 'dead') {
      return {
        valid: true,
        reachedGoal: false,
        moves,
        status: 'dead',
        reason: 'The actor died during the solution',
      };
    }
  }

  return {
    valid: true,
    reachedGoal: false,
    moves,
    status: world.status,
    reason: 'Solution ended before reaching the goal',
  };
}

export function bfsSolvable(
  level: Level,
  registry: Registry,
  maxStates: number = MAX_BFS_STATES
): Solvability {
  const context = createGridContext(registry, builtinRules);
  const start = createWorld(level, registry);

  if (start.actor.x === start.goal.x && start.actor.y === start.goal.y) {
    return { solvable: true, visited: 0 };
  }

  const visited = new Set<string>([stateKey(start)]);
  const queue: GridWorld[] = [start];
  let head = 0;

  while (head < queue.length) {
    if (visited.size >= maxStates) {
      return { solvable: 'unknown', visited: visited.size };
    }

    const world = queue[head];
    head += 1;

    for (const dir of DIRECTIONS) {
      const result = move(world, dir, context);
      const next = result.world;

      if (next.status === 'won') {
        return { solvable: true, visited: visited.size };
      }
      if (next.status === 'dead') continue;

      const key = stateKey(next);
      if (visited.has(key)) continue;

      visited.add(key);
      queue.push(next);
    }
  }

  return { solvable: false, visited: visited.size };
}

function asLevelError(error: unknown): LevelError {
  if (error instanceof PhaserKitError) {
    return {
      code: error.code,
      message: error.message,
      ...error.details,
    };
  }

  return { code: 'INVALID_LEVEL', message: errorMessage(error) };
}

export function validateLevel(levelJson: unknown, registry: Registry) {
  let level: Level;

  try {
    level = parseLevel(levelJson, registry);
  } catch (error) {
    return {
      valid: false,
      errors: [asLevelError(error)],
      warnings: [] as Array<{ code: string; message: string }>,
    };
  }

  const warnings: Array<{ code: string; message: string }> = [];
  const result: {
    valid: true;
    errors: LevelError[];
    warnings: Array<{ code: string; message: string }>;
    solutionReplay?: SolutionReplay;
    solvable?: Solvability;
  } = { valid: true, errors: [], warnings };

  if (level.mode === 'grid') {
    if (level.solution) {
      const replay = replayGridSolution(level, registry, level.solution);
      result.solutionReplay = replay;
      if (!replay.reachedGoal) {
        warnings.push({
          code: 'SOLUTION_FAILED',
          message: replay.reason ?? 'Solution does not reach the goal',
        });
      }
    } else {
      const solvability = bfsSolvable(level, registry);
      result.solvable = solvability;
      if (solvability.solvable === false) {
        warnings.push({
          code: 'UNSOLVABLE',
          message: 'Bounded search found no path to the goal',
        });
      } else if (solvability.solvable === 'unknown') {
        warnings.push({
          code: 'SOLVABILITY_UNKNOWN',
          message: `Search stopped at ${solvability.visited} states`,
        });
      }
    }
  }

  return result;
}

export function registerLevelTools(
  server: McpServer,
  context: ServerContext
): void {
  server.registerTool(
    'validate_level',
    {
      title: 'Validate a PhaserKit level',
      description: VALIDATE_LEVEL_DESCRIPTION,
      inputSchema: {
        level: z.unknown().describe('Level JSON in the shared PhaserKit format'),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ level }) => jsonResult(validateLevel(level, context.registry))
  );
}
