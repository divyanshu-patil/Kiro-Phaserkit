# kiro-phaserkit

Reusable, customizable gameplay components for **Phaser 4**: crates, barrels, springs, conveyors, doors, portals, fire, ice, magnets and more. A component is defined once as data and runs in a turn-based grid runtime or a real-time Arcade platformer runtime. Think drei, for Phaser.

```bash
npm install kiro-phaserkit phaser
```

```ts
import { createPlatformerRuntime } from 'kiro-phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'kiro-phaserkit/skin';

class Level extends Phaser.Scene {
  preload() { preloadDefaultAssets(this); }
  create() {
    registerDefaultAnimations(this);
    const rt = createPlatformerRuntime(this, { tileSize: 32, autoUpdate: true });
    rt.addTiles(['..........', '#####..###'], { '#': 'wall' });
    rt.add('spring', 300, 300, { dir: 'U' });
    rt.add('crate', 200, 100);
    rt.on('launched', () => this.cameras.main.shake(80, 0.01));
  }
}
```

Arcade physics must be enabled in your game config. PhaserKit adds no base scene class and no hidden game loop; handles expose the real Phaser `sprite` and `body`.

**Entry points:** `kiro-phaserkit` (core), `/components`, `/grid`, `/grid-view`, `/platformer`, `/skin`, `/audio`, `/audio/web`, `/bridge`, `/testing`, `/intros`.

**Vite:** default sprites and sounds are loaded with `new URL(..., import.meta.url)`. If they 404 in dev, add `optimizeDeps: { exclude: ['kiro-phaserkit'] }` to your Vite config.

Docs, demos and the two example games: <https://github.com/divyanshu-patil/Kiro-Phaserkit>. Built with Kiro for Kiroween 2026.

Art: Kenney (CC0) and the 1-Bit Graveyard pack (OpenGameArt, CC0); licenses ship in `assets/`. Code: MIT.
