# Design: Block Core

## Overview
Blocks and levels are plain data validated by zod schemas. A registry holds block definitions. Adapters (separate specs) interpret effects. Keeping the core pure makes everything testable without a browser.

## Architecture
```
core/schema.ts       zod schemas: Effect, BlockDef, Level
core/registry.ts     createRegistry, register, get, list, freeze
core/level.ts        parseLevel, serializeLevel, defaultLegend
core/errors.ts       PhaserKitError + codes
effects/vocabulary.ts effect kinds + parameter ranges (data)
blocks/*.ts          one data file per block; blocks/index.ts exports builtins
index.ts             public API
```

## Components and Interfaces
```ts
export type Effect =
  | { kind: 'slide'; friction: number }
  | { kind: 'launch'; power: number; direction: 'up' }
  | { kind: 'hazard' }
  | { kind: 'swim'; drag: number; buoyancy: number }
  | { kind: 'conveyor'; direction: 'left' | 'right'; speed: number };

export interface BlockDef {
  id: string;
  tags: string[];
  solid: boolean;
  element?: 'fire' | 'water' | 'ice';
  effects: Effect[];
  adapterOverrides?: { grid?: unknown; platformer?: unknown; reason: string };
}

export interface Registry {
  register(def: BlockDef, opts?: { overwrite?: boolean }): void;
  get(id: string): BlockDef | undefined;
  list(): BlockDef[];
  freeze(): void;
}
export function createRegistry(opts?: { builtins?: boolean }): Registry;

export interface Level {
  version: 1; name: string; mode: 'grid' | 'platformer';
  tiles: string[]; legend?: Record<string, string>;
  spawn: { x: number; y: number }; goal: { x: number; y: number };
  hint?: string; solution?: string;
}
export function parseLevel(json: unknown, reg: Registry): Level; // throws PhaserKitError
export function serializeLevel(level: Level): string;
```

## Data Models
- Grid coordinates: `x` = column, `y` = row, origin top-left, `y` grows downward ("up" = `y - 1`).
- `Level.tiles[y][x]` is a legend character; resolve to a block id through `defaultLegend` merged with `level.legend`.

## Error Handling
`PhaserKitError { code, message, details? }`. Codes: `UNKNOWN_EFFECT`, `INVALID_EFFECT_PARAM`, `DUPLICATE_BLOCK`, `OVERRIDE_WITHOUT_REASON`, `UNKNOWN_TILE`, `RAGGED_ROWS`, `OUT_OF_BOUNDS`, `SPAWN_IN_SOLID`, `REGISTRY_FROZEN`. Messages say what is wrong and where.

## Testing Strategy
- Unit tests for each error code with a minimal failing example.
- PBT with fast-check: arbitrary valid `BlockDef` and level generators.
- `npm run loc` enforces the leanness budget.

## Correctness Properties
### Property 1: Registry round trip
_For any_ valid BlockDef, registering it and then calling `get(id)` SHALL return a definition deeply equal to the input.
**Validates: Requirements 1.1, 3.1**

### Property 2: Unknown effects are rejected
_For any_ BlockDef whose effect kind is not in the vocabulary, `register` SHALL throw `UNKNOWN_EFFECT`.
**Validates: Requirements 1.2, 2.1**

### Property 3: Parameter ranges
_For any_ effect with a parameter outside its range, `register` SHALL throw `INVALID_EFFECT_PARAM`.
**Validates: Requirements 1.3, 2.2**

### Property 4: Level round trip
_For any_ level accepted by `parseLevel`, `parseLevel(serializeLevel(level))` SHALL equal the original level.
**Validates: Requirements 4.5**

### Property 5: Tiles always resolve
_For any_ level accepted by `parseLevel`, every tile character SHALL resolve to a block id registered in the registry.
**Validates: Requirements 4.2, 4.3**
