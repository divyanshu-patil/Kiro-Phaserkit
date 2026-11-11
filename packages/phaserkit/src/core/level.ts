// Level parser and serializer.
// This is pure TypeScript with no Phaser dependency.

import { LevelSchema, type Level } from './schema.js';
import { PhaserKitError, PhaserKitErrorCode } from './errors.js';
import type { Registry } from './registry.js';

// Default legend: maps characters to built-in block IDs
export const defaultLegend: Record<string, string> = {
  '.': 'empty',
  '#': 'wall',
  'I': 'ice',
  'S': 'spring',
  'F': 'fire',
  'W': 'water',
  '^': 'spikes',
  '>': 'conveyor-right',
  '<': 'conveyor-left',
};

function mergeLegend(levelLegend?: Record<string, string>): Record<string, string> {
  return { ...defaultLegend, ...levelLegend };
}

function resolveTile(char: string, legend: Record<string, string>, row: number, col: number): string {
  const blockId = legend[char];
  if (!blockId) {
    throw new PhaserKitError(
      PhaserKitErrorCode.UNKNOWN_TILE,
      `Unknown tile character '${char}' at row ${row}, col ${col}`,
      { tileChar: char, row, col }
    );
  }
  return blockId;
}

// Resolve a Level's characters to block ids and verify every id is registered.
// Shared by both adapters so legend handling has one implementation.
export function resolveLevelTiles(level: Level, registry: Registry): string[][] {
  const legend = mergeLegend(level.legend);

  return level.tiles.map((row, y) =>
    [...row].map((char, x) => {
      const blockId = resolveTile(char, legend, y, x);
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

export function parseLevel(json: unknown, registry: Registry): Level {
  // Validate basic structure first
  const parsed = LevelSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new PhaserKitError(
      PhaserKitErrorCode.UNKNOWN_TILE, // Reusing since it's a structural issue
      `Invalid level format: ${issue?.message || 'unknown error'}`
    );
  }

  const level = parsed.data;

  // Check for ragged rows
  const rowLength = level.tiles[0]?.length ?? 0;
  for (let y = 0; y < level.tiles.length; y++) {
    if (level.tiles[y].length !== rowLength) {
      throw new PhaserKitError(
        PhaserKitErrorCode.RAGGED_ROWS,
        `Row ${y} has ${level.tiles[y].length} columns, expected ${rowLength}`,
        { row: y }
      );
    }
  }

  const height = level.tiles.length;
  const width = rowLength;

  // Validate spawn is in bounds
  if (level.spawn.x < 0 || level.spawn.x >= width || level.spawn.y < 0 || level.spawn.y >= height) {
    throw new PhaserKitError(
      PhaserKitErrorCode.OUT_OF_BOUNDS,
      `Spawn at (${level.spawn.x}, ${level.spawn.y}) is out of bounds (${width}x${height})`,
      { x: level.spawn.x, y: level.spawn.y }
    );
  }

  // Validate goal is in bounds
  if (level.goal.x < 0 || level.goal.x >= width || level.goal.y < 0 || level.goal.y >= height) {
    throw new PhaserKitError(
      PhaserKitErrorCode.OUT_OF_BOUNDS,
      `Goal at (${level.goal.x}, ${level.goal.y}) is out of bounds (${width}x${height})`,
      { x: level.goal.x, y: level.goal.y }
    );
  }

  const legend = mergeLegend(level.legend);

  // Resolve all tiles and validate they exist in registry
  for (let y = 0; y < level.tiles.length; y++) {
    const row = level.tiles[y];
    for (let x = 0; x < row.length; x++) {
      const char = row[x];
      const blockId = resolveTile(char, legend, y, x);
      const block = registry.get(blockId);
      if (!block) {
        throw new PhaserKitError(
          PhaserKitErrorCode.UNKNOWN_TILE,
          `Tile character '${char}' resolves to unknown block '${blockId}' at row ${y}, col ${x}`,
          { tileChar: char, row: y, col: x }
        );
      }

      // Check if spawn is in solid block
      if (level.spawn.x === x && level.spawn.y === y && block.solid) {
        throw new PhaserKitError(
          PhaserKitErrorCode.SPAWN_IN_SOLID,
          `Spawn at (${x}, ${y}) is inside solid block '${blockId}'`,
          { x, y, blockId }
        );
      }

      // Check if goal is in solid block
      if (level.goal.x === x && level.goal.y === y && block.solid) {
        throw new PhaserKitError(
          PhaserKitErrorCode.SPAWN_IN_SOLID, // Reusing code for goal in solid
          `Goal at (${x}, ${y}) is inside solid block '${blockId}'`,
          { x, y, blockId }
        );
      }
    }
  }

  return level;
}

export function serializeLevel(level: Level): string {
  return JSON.stringify(level, null, 2);
}