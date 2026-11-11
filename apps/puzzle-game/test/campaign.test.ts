import { describe, it, expect } from 'vitest';
import { createDefaultComponentRegistry } from 'phaserkit';
import { createScene, resolveTurn, type SceneDir } from 'phaserkit/grid';
import { solveScene, solveWithSparks } from 'phaserkit/testing';
import { campaign } from '../src/levels.js';

const reg = createDefaultComponentRegistry();
const replay = (scene: ReturnType<typeof createScene>, moves: string) => {
  let s = scene;
  for (const m of moves) s = resolveTurn(s, m as SceneDir, reg).scene;
  return s;
};

describe('Elemental Escape campaign', () => {
  it('has 4 worlds and 16 levels in order', () => {
    expect(campaign.worlds.map((w) => w.levels.length)).toEqual([5, 4, 4, 3]);
    expect(campaign.levels.map((l) => l.index)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  it('uses the custom crystal in levels 14 and 16', () => {
    for (const i of [14, 16]) expect(JSON.stringify(campaign.levels[i - 1].level.objectLegend)).toContain('charged-crystal');
  });

  for (const entry of campaign.levels) {
    const { level } = entry;
    describe(`L${entry.index} ${level.name}`, () => {
      const scene = createScene(level, reg);
      it('has complete metadata and a solution matching par', () => {
        const m = level.meta!;
        for (const k of ['purpose', 'objective', 'learns', 'optional'] as const) expect(m[k].length).toBeGreaterThan(0);
        expect(m.introduces).toBeInstanceOf(Array);
        expect(m.par).toBeGreaterThanOrEqual(1);
        expect(['intro', 'easy', 'medium', 'hard', 'finale']).toContain(m.difficulty);
        expect(level.hint).toBeTruthy();
        expect(level.solution!.length).toBe(m.par);
        expect(scene.sparksTotal).toBe(3);
      });
      it('solution replays to a win', () => {
        expect(replay(scene, level.solution!).status).toBe('won');
      });
      it('shortest solution equals the stored one; all sparks are collectable', () => {
        const s = solveScene(scene, reg, { maxNodes: 1_500_000 });
        expect(s?.solution.length).toBe(level.meta!.par);
        const all = solveWithSparks(scene, reg, { maxNodes: 1_500_000 });
        expect(all).not.toBeNull();
        expect(replay(scene, all!.solution).sparks).toBe(scene.sparksTotal);
      }, 120_000);
      it('is deterministic', () => {
        const a = JSON.stringify(replay(createScene(level, reg), level.solution!));
        expect(a).toBe(JSON.stringify(replay(createScene(level, reg), level.solution!)));
      });
    });
  }

  it('an unsolvable mutation returns null from the solver', () => {
    const lv = campaign.levels[0].level;
    // wall off a full column so the exit cannot be reached
    const blocked = { ...lv, tiles: lv.tiles.map((r) => r.split('').map((c, x) => (x === 4 ? '#' : c)).join('')) };
    expect(solveScene(createScene(blocked, reg), reg)).toBeNull();
  });
});
