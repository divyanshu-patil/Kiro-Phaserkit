import { describe, it, expect } from 'vitest';
import { createDefaultComponentRegistry } from '../components/default.js';
import { createScene } from '../grid/turn.js';
import { solveScene, solveWithSparks } from './solver.js';

const reg = createDefaultComponentRegistry();
const make = (tiles: string[], objects: string[]) =>
  createScene({ version: 2, mode: 'grid', name: 't', tiles, objects, objectLegend: { c: 'crate', s: 'spark' } }, reg);

describe('solver', () => {
  it('finds the shortest path', () => {
    expect(solveScene(make(['#####', '#...#', '#####'], ['.....', '.@.E.', '.....']), reg)?.solution).toBe('RR');
  });
  it('pushes a crate into water to bridge it', () => {
    const s = make(['######', '#..W.#', '######'], ['......', '.@c.E.', '......']);
    expect(solveScene(s, reg)?.solution).toBe('RRR');
  });
  it('solveWithSparks takes the detour', () => {
    const s = make(['#####', '#...#', '#...#', '#####'], ['.....', '.@.E.', '.s...', '.....']);
    expect(solveScene(s, reg)?.solution).toBe('RR');
    expect(solveWithSparks(s, reg)?.solution.length).toBe(4);
  });
  it('returns null when unsolvable', () => {
    expect(solveScene(make(['#####', '#.#.#', '#####'], ['.....', '.@.E.', '.....']), reg)).toBeNull();
  });
});
