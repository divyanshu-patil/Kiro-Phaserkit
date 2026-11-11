// PhaserKit: ONE component id ('spring') and ONE registry, interpreted by two adapters.
// `platformerScene` runs it with Arcade physics; `gridScene` runs it as a deterministic turn.
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { createScene, resolveTurn } from 'phaserkit';
import { createGridView } from 'phaserkit/grid-view';
import { createPlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

const registry = createDefaultComponentRegistry();

export const platformerScene = {
  key: 'reuse-platformer',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { registry, tileSize: 32, autoUpdate: true });
    rt.addTiles([...Array(8).fill('.'.repeat(15)), '#'.repeat(15)], { '#': 'wall' });
    rt.add('spring', 240, 240, { dir: 'U' });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => rt.add('crate', p.worldX, 60));
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;

const level = {
  version: 2, mode: 'grid', name: 'reuse',
  tiles: ['.........'],
  objects: ['@.S.....E'],
  objectLegend: { S: { c: 'spring', props: { dir: 'R' } } },
};

export const gridScene = {
  key: 'reuse-grid',
  preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
  create(this: Phaser.Scene) {
    registerDefaultAnimations(this);
    let state = createScene(level, registry);
    const view = createGridView(this, state, { registry, cell: 48, x: 24, y: 120, decor: false });
    let busy = false;
    this.input.on('pointerdown', async () => {
      if (busy) return;
      busy = true;
      if (state.status !== 'playing') { state = createScene(level, registry); view.render(state); }
      else {
        const turn = resolveTurn(state, 'R', registry);
        state = turn.scene;
        await view.play(turn.events, turn.scene);
      }
      busy = false;
    });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
