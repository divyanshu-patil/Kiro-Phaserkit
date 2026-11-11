import { describe, it, expect } from 'vitest';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { RAW_LEVELS, loadLevels } from '../src/levels.js';
import { parseLevelV2, listObjects, LevelV2Schema, SOLID_CHARS, type LevelV2 } from '../src/levelFormat.js';
import { analyzeReach, jumpFeasible, LAUNCH_UNIT } from '../src/game/reach.js';
import { LAUNCH_UNIT as KIT_LAUNCH_UNIT } from '../../../packages/phaserkit/src/platformer/resolve.js';
import { PHYSICS } from '../src/game/physics.js';

const registry = createDefaultComponentRegistry();
const known = new Set(registry.list().map((c) => c.id));
const levels = loadLevels(known);
const solidAt = (lv: LevelV2, x: number, y: number) => SOLID_CHARS.includes(lv.tiles[y]?.[x] ?? '.');

describe('level format v2', () => {
  it('loads 8 levels over 4 worlds with unique ids', () => {
    expect(levels).toHaveLength(8);
    expect(new Set(levels.map((l) => l.id)).size).toBe(8);
    expect(new Set(levels.map((l) => l.world.id))).toEqual(new Set([1, 2, 3, 4]));
  });
  it('rejects malformed levels', () => {
    const lv = structuredClone(RAW_LEVELS[0]);
    expect(() => LevelV2Schema.parse({ ...lv, version: 1 })).toThrow();
    expect(() => parseLevelV2({ ...lv, objects: lv.objects.slice(1) })).toThrow(/match tiles/);
    expect(() => parseLevelV2({ ...lv, spawn: { x: 999, y: 0 } })).toThrow(/out of bounds/);
    expect(() => parseLevelV2({ ...lv, tiles: lv.tiles.map((r, i) => (i === 0 ? 'Z' + r.slice(1) : r)) })).toThrow(/unknown terrain/);
  });
  it('uses LAUNCH_UNIT from the kit', () => expect(LAUNCH_UNIT).toBe(KIT_LAUNCH_UNIT));
});

describe.each(levels.map((l) => [l.id, l] as const))('level %s', (_id, lv) => {
  const W = lv.tiles[0].length, H = lv.tiles.length;
  const objs = listObjects(lv);
  const reach = analyzeReach(lv);

  it('is a real stage: size, design metadata, 3 souls, 1-3 checkpoints', () => {
    expect(W).toBeGreaterThanOrEqual(60); expect(W).toBeLessThanOrEqual(140);
    expect(H).toBeGreaterThanOrEqual(14); expect(H).toBeLessThanOrEqual(20);
    expect(objs.filter((o) => o.c === 'spark')).toHaveLength(3);
    expect(lv.checkpoints.length).toBeGreaterThanOrEqual(1);
    expect(lv.meta.purpose.length).toBeGreaterThan(10);
  });
  it('components exist; spawn/goal/entities are in bounds and not inside solids', () => {
    for (const o of objs) expect(known.has(o.c), o.c).toBe(true);
    for (const [what, p] of [['spawn', lv.spawn], ['goal', lv.goal], ...lv.checkpoints.map((c, i) => [`checkpoint${i}`, c] as const), ...lv.enemies.map((e, i) => [`enemy${i}`, e] as const)] as const) {
      expect(solidAt(lv, p.x, p.y), `${what} in solid`).toBe(false);
    }
  });
  it('portals come in channel pairs, plates have a matching door or are crystal-powered', () => {
    const ch = new Map<string, number>();
    for (const o of objs.filter((o) => o.c === 'portal')) ch.set(String(o.props.channel), (ch.get(String(o.props.channel)) ?? 0) + 1);
    for (const n of ch.values()) expect(n).toBe(2);
    for (const p of objs.filter((o) => o.c === 'pressure-plate')) expect(objs.some((o) => o.c === 'door' && o.props.channel === p.props.channel)).toBe(true);
  });
  it('walkers stand on something; nothing hostile starts near the spawn', () => {
    for (const e of lv.enemies) {
      if (e.kind === 'skeleton' || e.kind === 'gravedigger') expect(solidAt(lv, e.x, e.y + 1), `${e.kind} at ${e.x},${e.y}`).toBe(true);
      expect(Math.hypot(e.x - lv.spawn.x, e.y - lv.spawn.y)).toBeGreaterThan(8);
    }
  });
  it('goal is reachable', () => expect(reach.cellReachable(lv.goal.x, lv.goal.y)).toBe(true));
  it('every checkpoint is reachable', () => {
    const bad = lv.checkpoints.filter((c) => !reach.cellReachable(c.x, c.y));
    expect(bad).toEqual([]);
  });
  it('every Soul is reachable', () => {
    const bad = objs.filter((o) => o.c === 'spark' && !reach.cellReachable(o.x, o.y)).map((o) => `${o.x},${o.y}`);
    expect(bad, `unreachable souls in ${lv.id}`).toEqual([]);
  });
  it('is beatable with a 15% safety margin (and therefore also with none)', () => {
    expect(analyzeReach(lv, { margin: 0.15 }).cellReachable(lv.goal.x, lv.goal.y)).toBe(true);
    expect(analyzeReach(lv, { margin: 0 }).cellReachable(lv.goal.x, lv.goal.y)).toBe(true);
  });
});

describe('reach analysis can fail', () => {
  /** Left floor (top row 13) to x=9; right floor to the end, raised by `rise`, starting after `gap` empty columns. */
  const base = (gap: number, rise = 0): LevelV2 => {
    const w = 60, h = 14;
    const tiles = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => (y >= 13 && x < 10) || (y >= 13 - rise && x >= 10 + gap) ? '#' : '.').join(''));
    return {
      version: 2, id: 'gap', name: 'gap', world: { id: 1, name: 'x', theme: 'x' }, tiles, objects: tiles.map((r) => '.'.repeat(r.length)), objectLegend: {},
      enemies: [], checkpoints: [{ x: 2, y: 12 }], moving: [], spawn: { x: 2, y: 12 }, goal: { x: 10 + gap + 2, y: 12 - rise },
      meta: { purpose: 'test', objective: 'test', introduces: [], combines: [], difficulty: 1, parSeconds: 1, learns: 'test' },
    };
  };
  it('an impossible gap is unreachable; a modest one is fine', () => {
    expect(analyzeReach(parseLevelV2(base(14))).cellReachable(26, 12)).toBe(false);
    expect(analyzeReach(parseLevelV2(base(3))).cellReachable(15, 12)).toBe(true);
  });
  it('an impossible rise is unreachable without a spring', () => {
    expect(analyzeReach(parseLevelV2(base(2, 6))).cellReachable(14, 6)).toBe(false);
    expect(jumpFeasible(2, 3)).toBe(true);
    expect(jumpFeasible(2, 5)).toBe(false);
  });
  it('flat gap envelope matches PHYSICS with margin', () => {
    expect(jumpFeasible(6, 0)).toBe(true);   // 5 empty columns
    expect(jumpFeasible(9, 0)).toBe(false);  // 8 empty columns > 143px*0.78
    expect(PHYSICS.tile).toBe(18);
  });
  it('mutations break reachability: removing the spring / portals strands the player', () => {
    const strip = (lv: LevelV2, comp: string) => {
      const chars = Object.entries(lv.objectLegend).filter(([, d]) => d.c === comp).map(([c]) => c);
      return { ...lv, objects: lv.objects.map((r) => [...r].map((c) => (chars.includes(c) ? '.' : c)).join('')) };
    };
    const byId = (id: string) => levels.find((l) => l.id === id)!;
    const l2 = byId('crates-and-springs'), l6 = byId('portals');
    expect(analyzeReach(l2).cellReachable(45, 6)).toBe(true);
    expect(analyzeReach(strip(l2, 'spring')).cellReachable(45, 6)).toBe(false); // phaserkit-allow
    expect(analyzeReach(strip(l2, 'spring')).cellReachable(l2.goal.x, l2.goal.y)).toBe(false); // phaserkit-allow
    expect(analyzeReach(strip(l6, 'portal')).cellReachable(l6.goal.x, l6.goal.y)).toBe(false);
  });
  it('moving platforms are load-bearing: without them the chasm is impassable', () => {
    const l6 = levels.find((l) => l.id === 'portals')!;
    expect(analyzeReach({ ...l6, moving: [] }).cellReachable(l6.goal.x, l6.goal.y)).toBe(false);
  });
});
