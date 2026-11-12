// @vitest-environment jsdom
// Real Phaser 4 game (HEADLESS renderer, Arcade physics) driving the runtime in a plain, unmodified scene.
import { describe, it, expect, afterEach } from 'vitest';
import * as Phaser from 'phaser';
import { createPlatformerRuntime, type PlatformerRuntime } from './runtime.js';

let game: Phaser.Game | undefined;
afterEach(() => { game?.destroy(true); game = undefined; });

function boot(): Promise<Phaser.Scene> {
  return new Promise((res) => {
    const g = (game = new Phaser.Game({
      type: Phaser.HEADLESS, width: 400, height: 300, audio: { noAudio: true }, banner: false,
      physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 } } },
      scene: { create(this: Phaser.Scene) { g.loop.stop(); res(this); } }, // we step manually: deterministic
    }));
  });
}
const step = (s: Phaser.Scene, rt: PlatformerRuntime, n: number, t0 = 0) => {
  for (let i = 0; i < n; i++) { s.physics.world.update((t0 + i) * 16, 16); rt.update((t0 + i) * 16, 16); }
};

describe('createPlatformerRuntime (real Phaser, headless)', () => {
  it('spring launches, plate powers door, barrel explosion pushes crate and emits', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s);
    const events: string[] = [];
    for (const t of ['launched', 'plate_pressed', 'door_opened', 'exploded']) rt.on(t, () => events.push(t));

    // spring + crate resting on it
    const spring = rt.add('spring', 50, 100, { dir: 'U' });
    const crate1 = rt.add('crate', 50, 100);
    expect(spring.sprite.body).toBeTruthy();
    const launchedFromSpring: unknown[] = []; spring.on('launched', (d) => launchedFromSpring.push(d));
    step(s, rt, 1);
    expect((crate1.body as Phaser.Physics.Arcade.Body).velocity.y).toBeLessThan(-300);
    expect(events).toContain('launched'); expect(launchedFromSpring.length).toBe(1);

    // plate A powers door A when a crate (weight) sits on it
    const door = rt.add('door', 200, 50, { channel: 'A' });
    const plate = rt.add('pressure-plate', 200, 200, { channel: 'A' });
    expect(door.body.enable).toBe(true);
    const crate2 = rt.add('crate', 200, 200);
    step(s, rt, 2, 10);
    expect(plate.props.pressed).toBe(true);
    expect(door.body.enable).toBe(false);
    expect(events).toEqual(expect.arrayContaining(['plate_pressed', 'door_opened']));
    crate2.remove(); step(s, rt, 2, 20);
    expect(door.body.enable).toBe(true); // channels reset every frame

    // barrel ignites -> explosion pushes neighbouring crate away
    const barrel = rt.add('explosive-barrel', 300, 100);
    const crate3 = rt.add('magnetic-object', 320, 100); // metal crate: pushed, not shattered (plain crates are breakable)
    barrel.props.ignited = true;
    step(s, rt, 1, 30);
    expect((crate3.body as Phaser.Physics.Arcade.Body).velocity.x).toBeGreaterThan(50);
    expect(events).toContain('exploded');
    expect(rt.handles()).not.toContain(barrel);

    rt.destroy();
    expect(s.sys.displayList.length).toBe(0);
    expect(rt.handles().length).toBe(0);
  });

  it('addTiles builds terrain, ice sets surface drag for overlapping player', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s);
    const hs = rt.addTiles(['..', '#I'], { '#': 'wall', I: 'ice' });
    expect(hs.map((h) => h.comp)).toEqual(['wall', 'ice']);
    const player = s.physics.add.sprite(48, 40, '__WHITE'); (player.body as Phaser.Physics.Arcade.Body).setSize(16, 16); // headless: __WHITE has no decoded size
    rt.setPlayer(player);
    step(s, rt, 1);
    expect(rt.surfaceOf(player).drag).toBe(0.05);
    rt.destroy(); player.destroy();
  });
});

describe('runtime additions (actors, held power, lists)', () => {
  it('addActor registers a user sprite: explosions damage it as body_damaged, remove() keeps the sprite', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s, { fieldUnit: 48 });
    const sprite = s.physics.add.sprite(100, 100, '__WHITE'); sprite.body!.setAllowGravity(false);
    const actor = rt.addActor(sprite, { comp: 'enemy', tags: ['enemy'] });
    const hits: unknown[] = []; rt.on('body_damaged', (d) => hits.push(d));
    rt.add('explosive-barrel', 110, 100, { ignited: true });
    step(s, rt, 2);
    expect(hits.length).toBeGreaterThan(0);
    actor.remove();
    expect(sprite.active).toBe(true);
    expect(rt.solids()).toBeInstanceOf(Array); expect(rt.dynamics()).toBeInstanceOf(Array);
  });
  it('setPower keeps a channel powered across updates', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s);
    const door = rt.add('door', 50, 50, { channel: 'Z' });
    rt.setPower('Z', true); step(s, rt, 3);
    expect(door.body.enable).toBe(false);
    rt.setPower('Z', false); step(s, rt, 2);
    expect(door.body.enable).toBe(true);
  });
});

describe('spring power', () => {
  it('a per-instance power prop overrides the component default', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s);
    const sprite = s.physics.add.sprite(50, 100, '__WHITE'); rt.setPlayer(sprite); sprite.body!.setAllowGravity(false);
    rt.add('spring', 50, 100, { power: 5 });
    step(s, rt, 1);
    expect((sprite.body as Phaser.Physics.Arcade.Body).velocity.y).toBe(-5 * 180);
  });
});

describe('portals', () => {
  it('teleport movable bodies only, never the terrain beside the portal', async () => {
    const s = await boot();
    const rt = createPlatformerRuntime(s);
    const wall = rt.add('wall', 50, 70);
    const a = rt.add('portal', 50, 50, { channel: 'Z' }); rt.add('portal', 250, 50, { channel: 'Z' });
    const crate = rt.add('crate', 50, 50);
    step(s, rt, 2);
    expect(wall.sprite.x).toBe(50);
    expect(crate.sprite.x).toBeGreaterThan(200);
    expect(a.sprite.active).toBe(true);
  });
});
