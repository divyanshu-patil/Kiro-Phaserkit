import { describe, it, expect } from 'vitest';
import type { ComponentDef } from './types.js';
import { createComponentRegistry, createDefaultComponentRegistry, chargedCrystalPlugin, sharedComponents } from './index.js';
import { PhaserKitError } from '../core/errors.js';
import { createScene, resolveTurn } from '../grid/turn.js';
import { platformerBehaviors } from '../platformer/behaviors.js';

const code = (fn: () => void) => { try { fn(); } catch (e) { return (e as PhaserKitError).code; } return undefined; };

describe('component registry', () => {
  it('registers the shared catalog and the custom plugin through the public API', () => {
    const reg = createDefaultComponentRegistry();
    for (const id of ['explosive-barrel', 'crate', 'fire', 'water', 'ice', 'spring', 'conveyor', 'pressure-plate', 'door', 'portal', 'magnetic-object', 'hazard', 'charged-crystal']) expect(reg.get(id), id).toBeTruthy();
  });
  it('one definition object is resolved by both adapters', () => {
    const reg = createDefaultComponentRegistry();
    for (const c of sharedComponents.filter((c) => c.adapters?.platformer !== 'none' && c.behaviors.length)) {
      expect(reg.supports(c.id, 'grid')).toBe(true); expect(reg.supports(c.id, 'platformer')).toBe(true);
      expect(reg.get(c.id)).toBe(c);
      for (const b of c.behaviors) { expect(reg.behavior(b.kind)?.grid, `${c.id}/${b.kind} grid`).toBeTruthy(); expect(reg.behavior(b.kind)?.platformer, `${c.id}/${b.kind} platformer`).toBeTruthy(); }
    }
  });
  it('rejects unknown behaviors, invalid params, duplicates and missing coverage', () => {
    const reg = createDefaultComponentRegistry({ crystal: false });
    const base: Omit<ComponentDef, 'id' | 'behaviors'> = { name: 'x', category: 'object', kind: 'object', tags: [], visual: { asset: 'x' }, collision: { solid: false } };
    expect(code(() => reg.registerComponent({ ...base, id: 'a', behaviors: [{ kind: 'nope' }] }))).toBe('UNKNOWN_BEHAVIOR');
    expect(code(() => reg.registerComponent({ ...base, id: 'b', behaviors: [{ kind: 'launch', params: { power: 99 } }] }))).toBe('INVALID_BEHAVIOR_PARAM');
    expect(code(() => reg.registerComponent({ ...base, id: 'crate', behaviors: [] }))).toBe('DUPLICATE_COMPONENT');
    reg.defineBehavior({ kind: 'grid-only', grid: {} });
    expect(code(() => reg.registerComponent({ ...base, id: 'c', behaviors: [{ kind: 'grid-only' }] }))).toBe('ADAPTER_COVERAGE_MISSING');
    expect(code(() => reg.registerComponent({ ...base, id: 'd', behaviors: [{ kind: 'grid-only' }], adapters: { platformer: 'none' } }))).toBe('ADAPTER_COVERAGE_MISSING'); // no reason
    expect(code(() => reg.registerComponent({ ...base, id: 'e', behaviors: [{ kind: 'grid-only' }], adapters: { platformer: 'none', reason: 'grid mechanic' } }))).toBeUndefined();
  });
  it('custom component registers without touching core and works in a grid level', () => {
    const reg = createComponentRegistry();
    const full = createDefaultComponentRegistry({ crystal: false });
    full.behaviors().forEach((b) => reg.defineBehavior(b)); sharedComponents.forEach((c) => reg.registerComponent(c));
    expect(reg.get('charged-crystal')).toBeUndefined();
    reg.use(chargedCrystalPlugin);
    const s = createScene({ version: 2, mode: 'grid', name: 't', tiles: ['#####', '#...#', '#####'], objects: ['.....', '@kpdE', '.....'],
      objectLegend: { k: 'charged-crystal', p: { c: 'pressure-plate', props: { channel: 'A' } }, d: { c: 'door', props: { channel: 'A' } } } }, reg);
    expect(s.objects.find((o) => o.c === 'door')!.props.open).toBe(true);
    expect(resolveTurn(s, 'R', reg).scene.player.x).toBe(0); // crystal is solid
  });
  it('platformer behaviors are decided against an abstract world (no Phaser)', () => {
    const launch = platformerBehaviors.find((b) => b.kind === 'launch')!.platformer!;
    let v = 0; const emitted: string[] = [];
    launch.onOverlap!({ self: { id: 1, comp: 'spring' }, params: { power: 3 }, world: { emit: (t: string) => emitted.push(t) } }, { vx: 0, vy: 0, setVelocity: (_x: number, y: number) => { v = y; } });
    expect(v).toBeLessThan(0); expect(emitted).toContain('launched');
  });
  it('rejects bad grid levels with INVALID_LEVEL', () => {
    const reg = createDefaultComponentRegistry();
    expect(code(() => createScene({ version: 2, mode: 'grid', name: 't', tiles: ['##', '#'] }, reg))).toBe('INVALID_LEVEL');
    expect(code(() => createScene({ version: 2, mode: 'grid', name: 't', tiles: ['#.#'], objects: ['@zE'], objectLegend: {} }, reg))).toBe('INVALID_LEVEL');
  });
});
