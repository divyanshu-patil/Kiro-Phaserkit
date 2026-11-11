// The component from tutorial 5, now in a second genre. Same plugin, same registry shape, no new component code.
import * as Phaser from 'phaser';
import { createScene, resolveTurn } from 'phaserkit';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { createGridView } from 'phaserkit/grid-view';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import { boostPad } from '../5/boost-pad';

const registry = createDefaultComponentRegistry();
registry.use(boostPad);

const level = {
  version: 2, mode: 'grid', name: 'boost-demo',
  tiles: ['..........'],
  objects: ['@.P......E'],
  objectLegend: { P: { c: 'boost-pad', props: { dir: 'R' } } },
};

export const scene = {
  key: 'second-genre',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    let state = createScene(level, registry);
    const view = createGridView(this, state, { registry, cell: 44, x: 20, y: 120, decor: false });
    let busy = false;
    this.input.on('pointerdown', async () => {
      if (busy) return;
      busy = true;
      if (state.status === 'won') { state = createScene(level, registry); view.render(state); }
      else { const turn = resolveTurn(state, 'R', registry); state = turn.scene; await view.play(turn.events, turn.scene); }
      busy = false;
    });
    this.add.text(8, 8, 'click: step right (the pad pushes 3 more cells)', { fontSize: '12px', color: '#fff' });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
