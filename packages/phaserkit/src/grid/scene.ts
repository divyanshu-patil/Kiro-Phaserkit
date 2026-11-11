// Component-based grid scene (pure, JSON-serializable) and level v2 parsing.
import { z } from 'zod';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type { ComponentDef } from '../components/types.js';
import type { ComponentRegistry } from '../components/registry.js';

export type Dir = 'U' | 'D' | 'L' | 'R';
export const DIRS: Record<Dir, { dx: number; dy: number }> = {
  U: { dx: 0, dy: -1 }, D: { dx: 0, dy: 1 }, L: { dx: -1, dy: 0 }, R: { dx: 1, dy: 0 },
};
export const OPPOSITE: Record<Dir, Dir> = { U: 'D', D: 'U', L: 'R', R: 'L' };

export interface GridObject { id: number; c: string; x: number; y: number; props: Record<string, unknown> }
export interface Beam { x: number; y: number; dir: Dir; channel?: string }

export interface GridScene {
  w: number; h: number;
  terrain: string[][];          // component ids, [y][x]
  objects: GridObject[];
  nextId: number;
  player: { x: number; y: number };
  goal: { x: number; y: number };
  sparks: number; sparksTotal: number;
  status: 'playing' | 'dead' | 'won';
  cause?: string;
  turn: number;
  powered: string[];            // derived each turn
  beams: Beam[];                // derived each turn (rendering)
}

export type GridEvent = { type: string; x: number; y: number; [k: string]: unknown };

export type Entity = { kind: 'player' } | { kind: 'object'; obj: GridObject };

export type GridPhase = 'motion' | 'elements' | 'forces' | 'fields' | 'mechanisms' | 'resolve';

export interface BehaviorInstance {
  def: ComponentDef;
  params: Record<string, unknown>;
  readonly x: number;
  readonly y: number;
  obj?: GridObject;
}

export interface GridBehaviorContext {
  scene: GridScene;               // mutable draft
  before: GridScene;              // snapshot at phase start (for simultaneous rules)
  self: BehaviorInstance;
  registry: ComponentRegistry;
  moved: Map<string, Dir>;        // entities moved by input/motion this turn
  emit(type: string, data?: Record<string, unknown>, at?: { x: number; y: number }): void;
  inBounds(x: number, y: number): boolean;
  terrainAt(x: number, y: number): ComponentDef | undefined;
  objectsAt(x: number, y: number): GridObject[];
  occupantAt(x: number, y: number): Entity | undefined;
  entitiesAt(x: number, y: number): Entity[];
  def(obj: GridObject): ComponentDef;
  hasTag(c: ComponentDef | undefined, tag: string): boolean;
  neighborHasTag(x: number, y: number, tag: string, source?: 'before' | 'now'): boolean;
  tryMove(e: Entity, dir: Dir): boolean;
  destroy(obj: GridObject): void;
  setTerrain(x: number, y: number, id: string): void;
  power(channel: string): void;
  isPowered(channel: string): boolean;
  kill(cause: string): void;
  rerun(): void;
  entityKey(e: Entity): string;
}

export interface EntryCtx { scene: GridScene; registry: ComponentRegistry; mover: Entity; moverDef?: ComponentDef; self: BehaviorInstance; dir: Dir }

export interface GridBehavior {
  phase?: GridPhase;
  order?: number;
  run?(ctx: GridBehaviorContext): void;
  /** Can an entity enter the cell holding this component? Default: use collision.solid. */
  blocksEntry?(ctx: EntryCtx): boolean;
  /** Called after an entity entered the cell holding this component. */
  onEnter?(ctx: GridBehaviorContext & { mover: Entity; moverDef?: ComponentDef }): void;
}

// ---------- level v2 ----------
const LegendValue = z.union([z.string(), z.object({ c: z.string(), props: z.record(z.string(), z.unknown()).optional() })]);
export const GridLevelSchema = z.object({
  version: z.literal(2),
  mode: z.literal('grid'),
  name: z.string(),
  world: z.string().optional(),
  tiles: z.array(z.string()).min(1),
  objects: z.array(z.string()).optional(),
  legend: z.record(z.string().length(1), z.string()).optional(),
  objectLegend: z.record(z.string().length(1), LegendValue).optional(),
  spawn: z.object({ x: z.number().int(), y: z.number().int() }).optional(),
  goal: z.object({ x: z.number().int(), y: z.number().int() }).optional(),
  meta: z.object({
    purpose: z.string(), objective: z.string(),
    introduces: z.array(z.string()), combines: z.array(z.string()),
    difficulty: z.enum(['intro', 'easy', 'medium', 'hard', 'finale']),
    par: z.number().int().optional(), learns: z.string(), optional: z.string().optional(),
  }).optional(),
  hint: z.string().optional(),
  solution: z.string().optional(),
});
export type GridLevel = z.infer<typeof GridLevelSchema>;

export const defaultTerrainLegend: Record<string, string> = {
  '.': 'floor', '#': 'wall', W: 'water', I: 'ice', F: 'fire', B: 'brush', V: 'frost-vent', '^': 'spikes', X: 'cracked-wall',
};

const fail = (msg: string, extra?: { x?: number; y?: number }) =>
  new PhaserKitError(PhaserKitErrorCode.INVALID_LEVEL, msg, extra);

export function parseGridLevel(input: unknown): GridLevel {
  const r = GridLevelSchema.safeParse(input);
  if (!r.success) throw fail(`Invalid grid level: ${r.error.issues[0]?.path.join('.')}: ${r.error.issues[0]?.message}`);
  const l = r.data;
  const w = l.tiles[0].length;
  if (l.tiles.some((t) => t.length !== w)) throw fail('tiles rows must have equal length');
  if (l.objects && (l.objects.length !== l.tiles.length || l.objects.some((o) => o.length !== w))) throw fail('objects layer must match tiles dimensions');
  return l;
}

/** Build a scene, validating component ids, adapter support and object properties. */
export function buildScene(levelInput: unknown, registry: ComponentRegistry): GridScene {
  const level = parseGridLevel(levelInput);
  const h = level.tiles.length, w = level.tiles[0].length;
  const legend = { ...defaultTerrainLegend, ...(level.legend ?? {}) };
  const terrain: string[][] = [];
  for (let y = 0; y < h; y++) {
    const row: string[] = [];
    for (let x = 0; x < w; x++) {
      const id = legend[level.tiles[y][x]];
      if (!id || !registry.get(id)) throw fail(`Unknown terrain '${level.tiles[y][x]}' at (${x},${y})`, { x, y });
      if (!registry.supports(id, 'grid')) throw fail(`Component '${id}' does not support the grid adapter`, { x, y });
      row.push(id);
    }
    terrain.push(row);
  }
  const objects: GridObject[] = [];
  let spawn = level.spawn, goal = level.goal, sparks = 0;
  const ol = level.objectLegend ?? {};
  for (let y = 0; y < (level.objects?.length ?? 0); y++) {
    for (let x = 0; x < w; x++) {
      const ch = level.objects![y][x];
      if (ch === '.' || ch === ' ') continue;
      if (ch === '@') { spawn = { x, y }; continue; }
      if (ch === 'E') { goal = { x, y }; continue; }
      const entry = ol[ch];
      if (!entry) throw fail(`Unknown object char '${ch}' at (${x},${y})`, { x, y });
      const c = typeof entry === 'string' ? entry : entry.c;
      const def = registry.get(c);
      if (!def) throw fail(`Unknown component '${c}' at (${x},${y})`, { x, y });
      if (!registry.supports(c, 'grid')) throw fail(`Component '${c}' does not support the grid adapter`, { x, y });
      const props: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(def.properties ?? {})) if (spec.default !== undefined) props[k] = spec.default;
      Object.assign(props, typeof entry === 'string' ? {} : entry.props ?? {});
      for (const [k, v] of Object.entries(props)) {
        const spec = def.properties?.[k];
        if (!spec) throw fail(`Component '${c}' has no property '${k}'`, { x, y });
        if (typeof v !== spec.type) throw fail(`Property '${c}.${k}' must be ${spec.type}`, { x, y });
        if (spec.values && !spec.values.includes(String(v))) throw fail(`Property '${c}.${k}' must be one of ${spec.values.join(',')}`, { x, y });
      }
      if (def.tags.includes('collectible')) sparks += 1;
      objects.push({ id: objects.length + 1, c, x, y, props });
    }
  }
  if (!spawn || !goal) throw fail('Level needs a spawn (@) and goal (E)');
  const inb = (p: { x: number; y: number }) => p.x >= 0 && p.y >= 0 && p.x < w && p.y < h;
  if (!inb(spawn) || !inb(goal)) throw new PhaserKitError(PhaserKitErrorCode.OUT_OF_BOUNDS, 'spawn/goal out of bounds');
  const scene: GridScene = {
    w, h, terrain, objects, nextId: objects.length + 1,
    player: { ...spawn }, goal: { ...goal }, sparks: 0, sparksTotal: sparks,
    status: 'playing', turn: 0, powered: [], beams: [],
  };
  return scene;
}
