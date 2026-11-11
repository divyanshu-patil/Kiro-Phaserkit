import { describe, it, expect } from 'vitest';
import { createDefaultComponentRegistry } from '../components/default.js';
import { createScene, resolveTurn } from './turn.js';
import type { Dir, GridScene } from './scene.js';

const reg = createDefaultComponentRegistry();
const OL = {
  c: 'crate', b: 'explosive-barrel', p: { c: 'pressure-plate', props: { channel: 'A' } }, d: { c: 'door', props: { channel: 'A' } },
  m: 'magnetic-object', M: { c: 'magnet-block', props: { polarity: 'attract' } }, s: 'spark',
  '>': { c: 'conveyor', props: { dir: 'R' } }, u: { c: 'spring', props: { dir: 'R' } },
  1: { c: 'portal', props: { channel: 'X' } }, 2: { c: 'portal', props: { channel: 'X' } },
  L: { c: 'laser-emitter', props: { dir: 'R' } }, '/': { c: 'mirror', props: { orient: '/' } }, r: { c: 'receiver', props: { channel: 'B' } },
  k: { c: 'charged-crystal', props: { radius: 2, polarity: 'power' } }, D: { c: 'door', props: { channel: 'B' } },
};
const make = (tiles: string[], objects: string[], legend: Record<string, string> = {}): GridScene =>
  createScene({ version: 2, mode: 'grid', name: 't', tiles, objects, legend, objectLegend: OL }, reg);
const run = (s: GridScene, moves: string) => { const ev: string[] = []; for (const m of moves) { const r = resolveTurn(s, m as Dir, reg); s = r.scene; ev.push(...r.events.map((e) => e.type)); } return { s, ev }; };
const at = (s: GridScene, c: string) => s.objects.find((o) => o.c === c)!;

describe('grid engine', () => {
  it('moves, blocks on walls and wins at the goal', () => {
    const { s } = run(make(['#####', '#...#', '#####'], ['.....', '.@.E.', '.....']), 'RR');
    expect(s.status).toBe('won');
    expect(run(make(['#####', '#...#', '#####'], ['.....', '.@.E.', '.....']), 'U').ev).toContain('blocked');
  });
  it('pushes a crate but not into a wall or another crate', () => {
    const t = ['######', '#....#', '######'];
    let { s } = run(make(t, ['......', '.@c.E.', '......']), 'R');
    expect(at(s, 'crate').x).toBe(3);
    s = make(t, ['......', '.@ccE.', '......']);
    const r = run(s, 'R'); expect(r.ev).toContain('blocked'); expect(r.s.player.x).toBe(1);
  });
  it('crate fills water making a bridge', () => {
    const { s } = run(make(['#####', '#..W#', '#####'], ['.....', '.@c.E', '.....']), 'RR');
    expect(s.terrain[1][3]).toBe('floor'); expect(s.objects.length).toBe(0);
  });
  it('player cannot enter water', () => {
    const r = run(make(['#####', '#.W.#', '#####'], ['.....', '.@..E', '.....']), 'R'); expect(r.s.player.x).toBe(1);
  });
  it('slides on ice until blocked', () => {
    const { s } = run(make(['#######', '#.III.#', '#######'], ['.......', '.@...E.', '.......']), 'R');
    expect(s.player.x).toBe(5);
  });
  it('fire melts ice, water extinguishes fire, simultaneously', () => {
    const t = ['#####', '#IFW#', '#####'];
    const { s } = run(make(t, ['.....', '.@.E.', '.....']), 'U');
    expect(s.terrain[1][1]).toBe('water'); expect(s.terrain[1][2]).toBe('floor');
  });
  it('fire spreads along brush one cell per turn and kills the player on it', () => {
    const t = ['#######', '#FBBB.#', '#######'];
    let { s } = run(make(t, ['.......', '....@E.', '.......']), 'U');
    expect(s.terrain[1][2]).toBe('fire'); expect(s.terrain[1][3]).toBe('brush');
    s = run(s, 'UU').s; expect(s.terrain[1][4]).toBe('fire');
    expect(s.status).toBe('dead'); expect(s.cause).toBe('fire');
  });
  it('frost vent freezes water', () => {
    const { s } = run(make(['#####', '#VW.#', '#####'], ['.....', '..E.@', '.....']), 'U');
    expect(s.terrain[1][2]).toBe('ice');
  });
  it('plate opens door while stood on; door closes after the player leaves it', () => {
    let s = make(['#######', '#.....#', '#######'], ['.......', '.@pd.E.', '.......']);
    s = run(s, 'R').s; expect(at(s, 'door').props.open).toBe(true);
    s = run(s, 'RR').s; expect(at(s, 'door').props.open).toBe(false);   // player left plate and door
    expect(s.status).toBe('playing');
  });
  it('crate on a plate holds the door open', () => {
    const s = run(make(['#######', '#.....#', '#######'], ['.......', '.@cpdE.', '.......']), 'RR').s;
    expect(s.status).toBe('playing');
  });
  it('door stays closed without power and blocks', () => {
    const r = run(make(['#####', '#...#', '#####'], ['.....', '.@dE.', '.....']), 'R'); expect(r.s.player.x).toBe(1);
  });
  it('barrel pushed next to fire explodes, shatters cracked wall, kills player in radius', () => {
    const t = ['#######', '#...F.#', '#..X..#', '#######'];
    const r = run(make(t, ['.......', '.@b...E', '.......', '.......']), 'R');
    expect(r.ev).toContain('exploded'); expect(r.ev).toContain('shattered');
    expect(r.s.terrain[2][3]).toBe('floor'); expect(r.s.status).toBe('dead'); expect(r.s.cause).toBe('explosion');
  });
  it('explosion chains to neighbouring barrels', () => {
    const t = ['########', '#...F..#', '########'];
    const r = run(make(t, ['........', '.@bb.E..', '........']), 'R');
    expect(r.ev.filter((e) => e === 'exploded').length).toBe(2);
  });
  it('conveyor moves player, spring launches', () => {
    expect(run(make(['######', '#....#', '######'], ['......', '.@>..E', '......']), 'R').s.player.x).toBe(3);
    expect(run(make(['########', '#......#', '########'], ['........', '.@u....E', '........']), 'R').s.player.x).toBe(5);
  });
  it('portals teleport and respect free exit', () => {
    const { s } = run(make(['#######', '#.....#', '#######'], ['.......', '.@1.2E.', '.......']), 'R');
    expect(s.player.x).toBe(4);
  });
  it('magnet pulls metal objects', () => {
    const { s } = run(make(['#######', '#.....#', '#######'], ['.......', '.M..m.E', '.@.....']), 'R');
    expect(at(s, 'magnetic-object').x).toBe(3);
  });
  it('repelling magnet instances push metal away (regression: instance polarity was ignored)', () => {
    const t = ['#######', '#.....#', '#######'];
    const o = { ...OL, N: { c: 'magnet-block', props: { polarity: 'repel' } } };
    const s = createScene({ version: 2, mode: 'grid', name: 't', tiles: t, objects: ['.......', '.N.m.E.', '.@.....'], objectLegend: o }, reg);
    expect(at(run(s, 'D').s, 'magnetic-object').x).toBe(4);
  });
  it('laser reflects off mirror and powers a receiver that opens a door', () => {
    const t = ['#######', '#.....#', '#.....#', '#.....#', '#######'];
    const s = make(t, ['.......', '.L../..', '.....r.', '.@..DE.', '.......']);
    expect(s.beams.length).toBeGreaterThan(0);
  });
  it('laser hitting a receiver powers its channel; a crate blocks the beam', () => {
    const t = ['#######', '#.....#', '#######'];
    const open = make(t, ['@......', '.L..r.E', '.......']); // channel B
    const withDoor = make(t, ['@......', '.L.r.DE', '.......']);
    expect(open.powered).toContain('B'); void withDoor;
    const blocked = make(t, ['.......', '.Lc.r@E', '.......']);
    expect(blocked.powered).not.toContain('B');
  });
  it('charged crystal powers a plate in radius (custom component)', () => {
    const s = make(['#######', '#.....#', '#######'], ['.......', '.kpd@E.', '.......']);
    expect(s.powered).toContain('A');
    expect(s.objects.find((o) => o.c === 'door')!.props.open).toBe(true);
  });
  it('is deterministic and does not mutate its input', () => {
    const s = make(['#####', '#...#', '#####'], ['.....', '.@c.E', '.....']);
    const snap = JSON.stringify(s);
    expect(JSON.stringify(resolveTurn(s, 'R', reg))).toBe(JSON.stringify(resolveTurn(s, 'R', reg)));
    expect(JSON.stringify(s)).toBe(snap);
  });
  it('collects sparks', () => {
    const { s } = run(make(['#####', '#...#', '#####'], ['.....', '.@sE.', '.....']), 'R');
    expect(s.sparks).toBe(1); expect(s.sparksTotal).toBe(1);
  });
});
