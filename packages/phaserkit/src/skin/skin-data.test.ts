import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sharedComponents } from '../components/catalog/shared.js';
import { chargedCrystal } from '../components/catalog/charged-crystal.js';
import { defaultSkin, elementLayout, skinAnimations, animKey, textureFrames } from './skin-data.js';

const comps = [...sharedComponents, chargedCrystal];
const gen = join(import.meta.dirname!, '..', '..', 'assets', 'generated');

describe('default skin', () => {
  it('covers every component visual.asset in both adapters', () => {
    for (const c of comps) for (const a of ['grid', 'platformer'] as const) expect(defaultSkin[a][c.visual.asset], `${a}:${c.visual.asset}`).toBeDefined();
  });
  it('declares every component animation with matching frame counts', () => {
    for (const c of comps) for (const [name, def] of Object.entries(c.visual.animations ?? {})) {
      const e = defaultSkin.grid[c.visual.asset]!, a = e.anims?.[name];
      expect(a, `${c.id}.${name}`).toBeDefined();
      expect(a!.frames.length).toBe(def.frames.length);
    }
  });
  it('keeps frame indices inside their sheets', () => {
    const cols: Record<string, number> = { 'kit-elements': 64, 'kit-dungeon': 132, 'kit-platformer': 180, 'kit-chars': 27, 'kit-bg': 24 };
    for (const a of ['grid', 'platformer'] as const) for (const [id, e] of Object.entries(defaultSkin[a])) {
      const all = [e.frame, ...Object.values(e.states ?? {}), ...Object.values(e.anims ?? {}).flatMap((x) => x.frames)];
      for (const f of all) expect(f >= 0 && f < cols[e.texture]!, `${a}:${id} frame ${f}`).toBe(true);
      expect(textureFrames[e.texture]).toBeDefined();
    }
  });
  it('has unique animation keys', () => {
    const keys = skinAnimations().map((x) => x.key); expect(new Set(keys).size).toBe(keys.length);
    expect(animKey('fire', 'idle')).toBe('kit:fire:idle'); expect(keys).toContain('kit:fire:idle');
  });
  it('element layout matches generated elements.json', () => {
    const json = JSON.parse(readFileSync(join(gen, 'elements.json'), 'utf8')) as { assets: Record<string, { start: number; frames: number; fps: number }> };
    expect(json.assets).toEqual(elementLayout);
  });
  it('generated ui.json lists the UI frames', async () => {
    const { uiFrames } = await import('./skin-data.js');
    const ui = JSON.parse(readFileSync(join(gen, 'ui.json'), 'utf8')) as { frames: Record<string, unknown> };
    expect(Object.keys(ui.frames).sort()).toEqual([...uiFrames].sort());
  });
});

import { defaultSkin as skinForParity } from './skin-data.js';
describe('shared components look identical in every adapter', () => {
  // Terrain themes (floor/wall) may differ per adapter; every other shared component must use the same sprite.
  const themed = new Set(['floor', 'wall']);
  for (const c of [...sharedComponents, chargedCrystal].filter((c) => !themed.has(c.id))) {
    it(c.id, () => {
      const g = skinForParity.grid[c.visual.asset], p = skinForParity.platformer[c.visual.asset];
      expect(g, 'grid skin').toBeTruthy(); expect(p, 'platformer skin').toBeTruthy();
      expect([p.texture, p.frame, JSON.stringify(p.anims), JSON.stringify(p.states)]).toEqual([g.texture, g.frame, JSON.stringify(g.anims), JSON.stringify(g.states)]);
    });
  }
});
