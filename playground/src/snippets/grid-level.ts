// The grid adapter without Phaser: build a scene from level JSON and resolve turns. Pure, deterministic, JSON-serializable.
import { createScene, resolveTurn, type GridScene } from 'phaserkit';
import { createDefaultComponentRegistry } from 'phaserkit/components';

export const level = {
  version: 2,
  mode: 'grid',
  name: 'barrel-and-door',
  tiles: ['#######', '#.....#', '#.....#', '#######'],
  objects: ['.......', '.@.BP.D', '.......', '.......'],
  objectLegend: {
    B: 'explosive-barrel',
    P: { c: 'pressure-plate', props: { channel: 'A' } },
    D: { c: 'door', props: { channel: 'A' } },
  },
  goal: { x: 5, y: 1 },
} as const;

export const registry = createDefaultComponentRegistry();

export function play(moves: Array<'U' | 'D' | 'L' | 'R'>): { scene: GridScene; events: string[] } {
  let scene = createScene(level, registry);
  const events: string[] = [];
  for (const dir of moves) {
    const turn = resolveTurn(scene, dir, registry); // same input, same output: no clocks, no randomness
    scene = turn.scene;
    events.push(...turn.events.map((e) => e.type));
  }
  return { scene, events };
}
