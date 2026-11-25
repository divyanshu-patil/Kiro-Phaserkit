import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { defaultIntros, mergeIntros, planIntros } from './index.js';
import { sharedComponents } from '../components/catalog/shared.js';
import { chargedCrystal } from '../components/catalog/charged-crystal.js';
import { defaultSkin } from '../skin/skin-data.js';

const ids = Object.keys(defaultIntros);

describe('Feature: object-intros', () => {
  it('Property 1: planIntros is an in-order, duplicate-free subsequence without seen or unknown ids', () => {
    const id = fc.oneof(fc.constantFrom(...ids), fc.constantFrom('movement', 'sliding', 'nope'));
    fc.assert(fc.property(fc.array(id, { maxLength: 20 }), fc.array(fc.constantFrom(...ids), { maxLength: 8 }), (introduces, seen) => {
      const out = planIntros(introduces, seen).map((i) => i.id);
      expect(new Set(out).size).toBe(out.length);
      for (const x of out) { expect(seen).not.toContain(x); expect(ids).toContain(x); }
      let k = 0; for (const x of introduces) if (x === out[k]) k++;
      expect(k).toBe(out.length); // subsequence, same order
    }), { numRuns: 200 });
  });

  it('Property 2: every shared component has a default intro whose asset exists in the default skin', () => {
    for (const c of [...sharedComponents, chargedCrystal]) {
      const i = defaultIntros[c.id];
      expect(i, c.id).toBeDefined();
      expect(defaultSkin.grid[i!.asset!], `${c.id} -> ${i!.asset}`).toBeDefined();
    }
  });

  it('mergeIntros rewords existing cards and adds complete new ones only', () => {
    const m = mergeIntros(defaultIntros, {
      spring: { how: 'Jump on it.' },
      bat: { name: 'Bat', sprite: { texture: 'kit-chars', frame: 24 }, what: 'A bat.', how: 'Jump over it.', demo: 'float' },
      half: { name: 'Half' },
    });
    expect(m.spring!.how).toBe('Jump on it.');
    expect(m.spring!.what).toBe(defaultIntros.spring!.what);
    expect(m.bat!.id).toBe('bat');
    expect(m.half).toBeUndefined();
    expect(planIntros(['bat', 'spring', 'bat'], ['spring'], m).map((i) => i.id)).toEqual(['bat']);
  });
});
