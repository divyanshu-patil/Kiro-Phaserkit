import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from 'phaserkit/components';

// A plain Phaser scene config object. If this prints a number, PhaserKit resolves and runs.
export const scene = {
  key: 'install-check',
  create(this: Phaser.Scene) {
    const registry = createDefaultComponentRegistry();
    const ids = registry.list().map((c) => c.id);
    this.add.text(16, 16, `PhaserKit is installed.\n${ids.length} components registered:\n${ids.join(', ')}`, {
      fontSize: '13px', color: '#d6e4ff', wordWrap: { width: 448 },
    });
  },
} satisfies Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;
