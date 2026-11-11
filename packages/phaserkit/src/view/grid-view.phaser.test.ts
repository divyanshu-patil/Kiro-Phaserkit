// @vitest-environment jsdom
// Real Phaser (HEADLESS) check of createGridView inside a plain, unmodified Phaser.Scene.
import { describe, it, expect } from 'vitest';
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from '../components/default.js';
import { createScene, resolveTurn } from '../grid/turn.js';
import type { GridLevel } from '../grid/scene.js';
import { createGridView, type GridView } from './grid-view.js';

const level: GridLevel = {
  version: 2, mode: 'grid', name: 'View Test',
  tiles: ['######', '#....#', '#....#', '######'],
  objects: ['......', '.@cs.E', '......', '......'],
  objectLegend: { c: 'crate', s: 'spark' },
};
const registry = createDefaultComponentRegistry();

function boot(): Promise<{ game: Phaser.Game; scene: Phaser.Scene }> {
  return new Promise((resolve) => {
    class Plain extends Phaser.Scene { create() { resolve({ game: this.game, scene: this }); } }
    const game = new Phaser.Game({ type: Phaser.HEADLESS, width: 160, height: 100, scene: [Plain], audio: { noAudio: true } });
    void game;
  });
}

describe('createGridView', () => {
  it('renders into an unmodified scene, animates a push, and cleans up on destroy', async () => {
    const { game, scene } = await boot();
    const start = createScene(level, registry);
    const view: GridView = createGridView(scene, start, { registry });
    expect(view.container).toBeInstanceOf(Phaser.GameObjects.Container);
    expect(view.sprites.has('p')).toBe(true);
    expect(view.sprites.size).toBe(1 + start.objects.length);

    const seen: string[] = [];
    view.onEvent((e) => seen.push(e.type));
    const turn = resolveTurn(start, 'R', registry); // pushes the crate
    const done = view.play(turn.events, turn.scene);
    expect(view.playing).toBe(true);
    await done;
    expect(view.playing).toBe(false);
    expect(seen).toContain('pushed');
    const crate = view.sprites.get('o1')!;
    expect(crate.x).toBe((turn.scene.objects[0].x + 0.5) * 16);

    // destroying mid-animation resolves the promise and leaves nothing running
    const t2 = resolveTurn(turn.scene, 'R', registry);
    const pending = view.play(t2.events, t2.scene);
    view.destroy();
    await pending;
    expect(view.container.active).toBe(false);
    view.destroy(); // idempotent
    game.destroy(true);
  }, 15000);
});
