// Level format v2 for Graveyard Dash (tile = 18px). Pure data + zod schema; no Phaser.
// Coordinates everywhere are TILE cells (x right, y down, origin top-left). An entity at (x, y)
// occupies that cell; "standing" entities sit on a solid cell at (x, y+1).
import { z } from 'zod';

export const TILE = 18;
/** Terrain legend: air, ground, one-way platform, water, ice, fire (torch hazard), spikes, cracked wall, brush. */
export const TERRAIN_CHARS = '.#=WIF^XB';
export const SOLID_CHARS = '#IB';

const cell = z.object({ x: z.number().int(), y: z.number().int() });
const prop = z.union([z.string(), z.number(), z.boolean()]);

export const ENEMY_KINDS = ['bat', 'skeleton', 'ghost', 'gravedigger'] as const;

export const LevelV2Schema = z.object({
  version: z.literal(2),
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  hint: z.string().optional(),
  world: z.object({ id: z.number().int().min(1).max(4), name: z.string(), theme: z.string() }),
  tiles: z.array(z.string()).min(10),
  objects: z.array(z.string()).min(10),
  objectLegend: z.record(z.string().length(1), z.object({ c: z.string(), props: z.record(z.string(), prop).optional() })),
  enemies: z.array(z.object({ kind: z.enum(ENEMY_KINDS), x: z.number().int(), y: z.number().int(), props: z.record(z.string(), prop).optional() })),
  checkpoints: z.array(cell).min(1).max(3),
  moving: z.array(z.object({ x: z.number().int(), y: z.number().int(), dx: z.number().int(), dy: z.number().int(), speed: z.number().positive(), w: z.number().int().min(1) })),
  spawn: cell,
  goal: cell,
  meta: z.object({
    purpose: z.string(), objective: z.string(), introduces: z.array(z.string()), combines: z.array(z.string()),
    difficulty: z.number().int().min(1).max(5), parSeconds: z.number().positive(), learns: z.string(),
  }),
}).superRefine((lv, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: 'custom', message });
  const h = lv.tiles.length, w = lv.tiles[0]?.length ?? 0;
  if (w < 60 || w > 140) bad(`width ${w} outside 60..140`);
  if (h < 14 || h > 20) bad(`height ${h} outside 14..20`);
  if (lv.tiles.some((r) => r.length !== w)) bad('tiles rows are not rectangular');
  if (lv.objects.length !== h || lv.objects.some((r) => r.length !== w)) bad('objects layer must match tiles size');
  lv.tiles.forEach((r, y) => [...r].forEach((c, x) => { if (!TERRAIN_CHARS.includes(c)) bad(`unknown terrain '${c}' at ${x},${y}`); }));
  lv.objects.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.' && !lv.objectLegend[c]) bad(`object char '${c}' at ${x},${y} missing from objectLegend`); }));
  const inb = (p: { x: number; y: number }, what: string) => { if (p.x < 0 || p.y < 0 || p.x >= w || p.y >= h) bad(`${what} (${p.x},${p.y}) out of bounds`); };
  inb(lv.spawn, 'spawn'); inb(lv.goal, 'goal');
  lv.checkpoints.forEach((c, i) => inb(c, `checkpoint ${i}`));
  lv.enemies.forEach((e, i) => inb(e, `enemy ${i}`));
  lv.moving.forEach((m, i) => { inb(m, `moving ${i}`); inb({ x: m.x + m.dx + m.w - 1, y: m.y + m.dy }, `moving ${i} end`); });
});

export type LevelV2 = z.infer<typeof LevelV2Schema>;

export function parseLevelV2(raw: unknown, knownComponents?: ReadonlySet<string>): LevelV2 {
  const lv = LevelV2Schema.parse(raw);
  if (knownComponents) {
    for (const [ch, d] of Object.entries(lv.objectLegend)) if (!knownComponents.has(d.c)) throw new Error(`${lv.id}: legend '${ch}' uses unknown component '${d.c}'`);
  }
  return lv;
}

export interface PlacedObject { c: string; x: number; y: number; props: Record<string, string | number | boolean> }
/** Flatten the objects layer into a list (row-major). */
export function listObjects(lv: LevelV2): PlacedObject[] {
  const out: PlacedObject[] = [];
  lv.objects.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') out.push({ c: lv.objectLegend[ch].c, x, y, props: lv.objectLegend[ch].props ?? {} }); }));
  return out;
}
