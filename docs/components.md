# Components and plugins

PhaserKit components are data plus small behavior handlers. One `ComponentDef` is shared by every adapter (grid, platformer); each adapter interprets it through handlers registered per behavior kind. You write plain Phaser scenes; there is no base class to extend.

## The contract

```ts
import { createComponentRegistry, createDefaultComponentRegistry, type ComponentPlugin } from 'phaserkit/components';
```

- `ComponentDef`: `id`, `name`, `category`, `kind` (`'tile' | 'object'`), `tags`, `visual` (`asset` is a logical id resolved by a skin), `collision` (`solid`, `pushable`, `mass`, `bounce`, `friction`, `solidIn` per-adapter override), `behaviors: [{ kind, params }]`, optional `properties` (per-instance props with defaults) and `events`.
- `BehaviorDef`: `kind`, optional `params` (validated, defaults applied by `registry.params()`), and per-adapter handlers `grid` and `platformer`.
- `ComponentPlugin`: `{ name, behaviors, components }`. `registry.use(plugin)` registers behaviors first, then components.
- Coverage rule: a component must have a handler for each adapter, or declare `adapters: { platformer: 'none', reason: '...' }`. Registration throws otherwise.
- Platformer handlers (`PlatformerBehavior`): `create`, `update(ctx, deltaMs)`, `onOverlap(ctx, other)`, `onCollide`, `onEvent`, `destroy`. `ctx` is `{ self, params, world }` where `self`/`other` are `PBody` and `world` is `PlatformerWorld` (`emit`, `power`/`isPowered`, `bodies()`, `overlapping()`, `damagePlayer`, `breakAt`, `replace`, ...). Handlers are Phaser-free; the runtime implements the context.

## Example: Charged Crystal

Source: `packages/phaserkit/src/components/catalog/charged-crystal.ts`. It uses only the public API: two behaviors and one component.

```ts
const chargeField: BehaviorDef = {
  kind: 'charge-field',
  params: [{ name: 'radius', type: 'number', min: 1, max: 6, default: 2 },
           { name: 'polarity', type: 'string', values: ['attract', 'repel', 'power'], default: 'power' }],
  grid: { phase: 'fields', order: 5, run(ctx) { /* power plates/receivers within radius */ } },
  platformer: {
    update(raw) {
      const ctx = raw as PlatformerCtx;
      for (const b of ctx.world.bodies()) {
        // enemies in range are stunned; plates in range are powered; metal bodies are attracted/repelled
      }
    },
  },
};

export const chargedCrystalPlugin: ComponentPlugin = {
  name: 'charged-crystal',
  behaviors: [chargeField, chargeForce],
  components: [chargedCrystal], // id 'charged-crystal', tags ['crystal','charged'], behaviors charge-field + charge-force
};

registry.use(chargedCrystalPlugin); // or createDefaultComponentRegistry() which already includes it
```

The grid half is turn-based and deterministic; the platformer half is a continuous force field. Neither touches core.

## Platformer usage (drei-style, in your own scene)

Arcade physics must already be enabled in your game config (`physics: { default: 'arcade', arcade: { gravity: { y: 900 } } }`). The runtime adds no scene class and no hidden loop; you call `rt.update` from your own `update`.

```ts
import * as Phaser from 'phaser';
import { createPlatformerRuntime, type PlatformerRuntime } from 'phaserkit/platformer';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';

class Level extends Phaser.Scene {
  rt!: PlatformerRuntime;
  preload() { preloadDefaultAssets(this); }
  create() {
    registerDefaultAnimations(this);
    this.rt = createPlatformerRuntime(this);          // { registry?, skin?, gravityY?, tileSize?, autoUpdate? }
    this.rt.addTiles(['..........', '#####..###'], { '#': 'wall' });
    const crate = this.rt.add('crate', 200, 100);     // returns a Handle with a real Arcade sprite
    const spring = this.rt.add('spring', 300, 300, { dir: 'U' });
    this.rt.add('pressure-plate', 400, 300, { channel: 'A' });
    this.rt.add('door', 500, 250, { channel: 'A' });

    const player = this.physics.add.sprite(64, 64, 'hero');
    this.rt.setPlayer(player);                        // behaviors (plates, hazards, collectibles) can now see it
    spring.on('launched', () => this.cameras.main.shake(80, 0.01)); // the game decides about juice
    this.rt.on('player_damaged', ({ cause }) => this.respawn(cause));
    crate.sprite.setTint(0xffddaa);                   // plain Phaser from here on
  }
  update(time: number, delta: number) { this.rt.update(time, delta); }
}
```

What the runtime does per `update(time, delta)`: resets power channels, runs `onOverlap` for overlapping bodies, runs behavior `update` hooks (gates last, so channels are settled), then applies surfaces (ice drag, conveyor belt, water drag/buoyancy) to non-player dynamic bodies. For your own player controller, read `rt.surfaceOf(player)` (`{ drag?, belt?, swim? }`) instead; the runtime does not move the player for you.

Defaults: pushable components (crates, barrels, metal crates) are dynamic bodies that collide with terrain, each other and the player; non-pushable solids (walls, ice, springs, conveyors, doors, crystals) are static colliders; non-solid components (plates, portals, water, fire, spikes, collectibles) are overlap-only. Doors toggle solidity through `setSolid`. You can add your own colliders to `handle.sprite`. `setPlayer(sprite, { colliders: false })` skips the default player colliders.

Events (`rt.on(type, cb)` or `handle.on(type, cb)` for one entity): `ignited`, `exploded`, `burned`, `launched`, `teleported`, `door_opened`, `door_closed`, `plate_pressed`, `plate_released`, `collected`, `broken` (static breakable removed by a blast), `replaced`, `player_damaged` (also applies the knock velocity; cooldown `hurtCooldownMs`), `body_damaged`, `stunned`. Every payload carries `id` and `comp` of the emitting entity.

Skins: sprites use `defaultSkin.platformer[component.visual.asset]` (textures from `preloadDefaultAssets`). Override per component or asset id with `createPlatformerRuntime(scene, { skin: { crate: { frame: 12 } } })`. Missing textures fall back to a tinted square. Idle/run animations, spring `launch`, plate `down` and door `open` states and a door fade are driven from the skin tables and events.

`rt.destroy()` removes every sprite, body, collider, listener and tween it created. It also runs automatically on scene shutdown.

Pure imports stay Phaser-free: `phaserkit/platformer` re-exports the Phaser glue, so Phaser-free code should import `phaserkit/components` and the pure modules (`resolve`, `interaction`, `runtime-pure`) directly.
