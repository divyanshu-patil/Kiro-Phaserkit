// The shared scene painter's data model: ONE 16x10 layout that both the grid and the platformer preview build from.
import { defaultTerrainLegend } from 'phaserkit';
import type { ComponentDef, ComponentRegistry } from 'phaserkit/components';

export const COLS = 16;
export const ROWS = 10;

export interface Placement { c: string; x: number; y: number; props: Record<string, unknown> }
export interface Layout { tiles: string[]; objects: Placement[]; spawn: { x: number; y: number }; goal: { x: number; y: number } }

/** terrain component id -> legend char (inverse of the kit's default terrain legend). */
export const terrainChar: Record<string, string> = Object.fromEntries(Object.entries(defaultTerrainLegend).map(([ch, id]) => [id, ch]));

export function defaultLayout(): Layout {
  const tiles = Array.from({ length: ROWS }, (_, y) => (y === ROWS - 1 ? '#'.repeat(COLS) : '.'.repeat(COLS)));
  tiles[ROWS - 1] = '#'.repeat(10) + 'III' + '###';
  return {
    tiles,
    spawn: { x: 1, y: 8 }, goal: { x: 15, y: 8 },
    objects: [
      { c: 'spring', x: 3, y: 8, props: { dir: 'U' } },
      { c: 'conveyor', x: 5, y: 8, props: { dir: 'R', speed: 2 } },
      { c: 'conveyor', x: 6, y: 8, props: { dir: 'R', speed: 2 } },
      { c: 'explosive-barrel', x: 8, y: 8, props: {} },
      { c: 'crate', x: 9, y: 8, props: {} },
      { c: 'pressure-plate', x: 12, y: 8, props: { channel: 'A' } },
      { c: 'door', x: 14, y: 8, props: { channel: 'A' } },
      { c: 'door', x: 14, y: 7, props: { channel: 'A' } },
    ],
  };
}

const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const setChar = (row: string, x: number, ch: string) => row.slice(0, x) + ch + row.slice(x + 1);

/** Pure paint: returns a new layout. `def === null` erases the object (and resets terrain) in that cell. */
export function paint(layout: Layout, x: number, y: number, def: ComponentDef | null, props: Record<string, unknown> = {}): Layout {
  if (!inBounds(x, y)) return layout;
  const sameCell = (p: { x: number; y: number }) => p.x === x && p.y === y;
  const isSpecial = sameCell(layout.spawn) || sameCell(layout.goal);
  const objects = layout.objects.filter((o) => !sameCell(o));
  if (!def) return { ...layout, tiles: layout.tiles.map((r, i) => (i === y ? setChar(r, x, '.') : r)), objects };
  if (def.kind === 'tile') {
    const ch = terrainChar[def.id];
    if (!ch) return layout;
    return { ...layout, tiles: layout.tiles.map((r, i) => (i === y ? setChar(r, x, ch) : r)), objects: layout.objects };
  }
  if (isSpecial) return layout; // spawn/goal cells keep their marker
  return { ...layout, objects: [...objects, { c: def.id, x, y, props: { ...props } }] };
}

/** Merge new property values into every placed instance of a component. */
export function setInstanceProps(layout: Layout, comp: string, props: Record<string, unknown>): Layout {
  return { ...layout, objects: layout.objects.map((o) => (o.c === comp ? { ...o, props: { ...o.props, ...props } } : o)) };
}

const POOL = 'ABCDFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** Grid level v2 JSON (`parseGridLevel`/`createScene` input) for the layout. Platformer-only components are not an issue; grid-unsupported ones are skipped. */
export function toGridLevel(layout: Layout, registry: ComponentRegistry) {
  const legend = new Map<string, string>();
  const objectLegend: Record<string, { c: string; props?: Record<string, unknown> }> = {};
  const rows = Array.from({ length: ROWS }, () => Array<string>(COLS).fill('.'));
  rows[layout.spawn.y][layout.spawn.x] = '@';
  rows[layout.goal.y][layout.goal.x] = 'E';
  for (const o of layout.objects) {
    if (!registry.get(o.c) || !registry.supports(o.c, 'grid') || (rows[o.y][o.x] !== '.')) continue;
    const key = JSON.stringify([o.c, o.props]);
    let ch = legend.get(key);
    if (!ch) { ch = POOL[legend.size]; legend.set(key, ch); objectLegend[ch] = Object.keys(o.props).length ? { c: o.c, props: o.props } : { c: o.c }; }
    rows[o.y][o.x] = ch;
  }
  return { version: 2 as const, mode: 'grid' as const, name: 'playground', tiles: layout.tiles, objects: rows.map((r) => r.join('')), objectLegend };
}

/** Arguments for `rt.addTiles` / `rt.addMany`; objects of components without a platformer handler are dropped. */
export function toPlatformerArgs(layout: Layout, registry: ComponentRegistry) {
  const legend: Record<string, string> = {};
  for (const [id, ch] of Object.entries(terrainChar)) if (id !== 'floor') legend[ch] = id;
  return {
    rows: layout.tiles,
    legend,
    objects: layout.objects.filter((o) => registry.get(o.c) && registry.supports(o.c, 'platformer')).map((o) => ({ comp: o.c, x: o.x, y: o.y, props: o.props })),
  };
}

export function parseLayout(raw: unknown): Layout {
  const l = raw as Partial<Layout>;
  if (!l || !Array.isArray(l.tiles) || l.tiles.length !== ROWS || l.tiles.some((r) => typeof r !== 'string' || r.length !== COLS)) throw new Error(`tiles must be ${ROWS} strings of length ${COLS}`);
  if (l.tiles.some((r) => [...r].some((ch) => !(ch in defaultTerrainLegend)))) throw new Error('unknown terrain character');
  if (!Array.isArray(l.objects)) throw new Error('objects must be an array');
  const okCell = (p: unknown) => !!p && Number.isInteger((p as { x: number }).x) && Number.isInteger((p as { y: number }).y) && inBounds((p as { x: number }).x, (p as { y: number }).y);
  if (!okCell(l.spawn) || !okCell(l.goal)) throw new Error('spawn/goal out of bounds');
  for (const o of l.objects) if (typeof o?.c !== 'string' || !okCell(o) || typeof o.props !== 'object') throw new Error('invalid object entry');
  return l as Layout;
}
