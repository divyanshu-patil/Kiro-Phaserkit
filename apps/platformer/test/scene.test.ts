// @vitest-environment jsdom
// Real Phaser 4 game (HEADLESS renderer, Arcade physics) running the actual DashScene. The loop is stopped and the
// world is stepped by hand, so the simulation is deterministic and independent of wall-clock time.
import { describe, it, expect, afterEach, vi } from 'vitest';
import * as Phaser from 'phaser';
import { createDashBridge, type DashEvent, type DashSnapshot } from '../src/game/bridge.js';
import { createDashGameConfig } from '../src/game/config.js';
import type { DashScene } from '../src/game/DashScene.js';
import { loadLevels } from '../src/levels.js';

// jsdom cannot decode the PNG sheets (and the XHR loader has no server), so asset loading is skipped: the runtime and
// the scene are written to run on missing textures, which is exactly what this exercises.
vi.mock('phaserkit/skin', async (orig) => ({ ...(await orig<typeof import('phaserkit/skin')>()), preloadDefaultAssets: () => {}, registerDefaultAnimations: () => {} }));

let game: Phaser.Game | undefined;
vi.spyOn(console, 'warn').mockImplementation(() => {}); // missing-frame warnings from texture-less boot
afterEach(() => { game?.destroy(true); game = undefined; });

async function boot(index = 0) {
  const bridge = createDashBridge();
  const snaps: DashSnapshot[] = [], events: DashEvent[] = [];
  bridge.subscribe((s) => { if (s) snaps.push(s); });
  bridge.subscribeEvent((e) => events.push(e));
  const cfg = createDashGameConfig({ bridge, levels: loadLevels(), initialLevelIndex: index, headless: true });
  const scene = await new Promise<DashScene>((resolve) => {
    game = new Phaser.Game({ ...cfg, banner: false });
    game.events.once(Phaser.Core.Events.READY, () => {
      const s = game!.scene.getScene('dash') as DashScene;
      const poll = () => (s.run ? (game!.loop.stop(), resolve(s)) : setTimeout(poll, 10));
      poll();
    });
  });
  const world = scene.physics.world;
  let t = 0;
  const step = (n: number) => { for (let i = 0; i < n; i++) { t += 1000 / 60; world.update(t, 1000 / 60); world.postUpdate(); } };
  return { bridge, snaps, events, scene, step };
}

describe('DashScene (real Phaser, headless)', () => {
  it('boots, publishes a playing snapshot, and builds the level from the shared components', async () => {
    const { snaps, scene } = await boot();
    expect(snaps.at(-1)).toMatchObject({ status: 'playing', levelName: 'Run', hearts: 3, souls: 0, soulsTotal: 3 });
    expect(scene.run!.debug.rt.handles().length).toBeGreaterThan(200);
  });

  it('does not publish snapshots per frame: only the integer-second timer ticks', async () => {
    const { snaps, step } = await boot();
    const before = snaps.length;
    step(60 * 3 + 5); // 3 simulated seconds, ~185 steps
    const published = snaps.length - before;
    expect(published).toBeGreaterThanOrEqual(2);
    expect(published).toBeLessThanOrEqual(4);
    expect(snaps.at(-1)!.elapsedSeconds).toBe(3);
  });

  it('applies bridge commands: pause freezes the timer and the world, resume continues, restart resets', async () => {
    const { bridge, snaps, scene, step } = await boot();
    step(70);
    bridge.send({ type: 'pause' });
    expect(snaps.at(-1)!.status).toBe('paused');
    const frozen = scene.run!.debug.state().elapsedMs;
    step(120);
    expect(scene.run!.debug.state().elapsedMs as number).toBe(frozen);
    bridge.send({ type: 'resume' });
    step(30);
    expect(scene.run!.debug.state().elapsedMs).toBeGreaterThan(frozen as number);
    bridge.send({ type: 'restart' });
    expect(snaps.at(-1)).toMatchObject({ status: 'playing', elapsedSeconds: 0 });
  });

  it('held touch input moves the player (command -> scene)', async () => {
    const { bridge, scene, step } = await boot();
    step(20);
    const x0 = scene.run!.debug.state().x as number;
    bridge.send({ type: 'touch', control: 'right', pressed: true });
    step(40);
    expect(scene.run!.debug.state().x as number).toBeGreaterThan(x0 + 30);
    bridge.send({ type: 'touch', control: 'right', pressed: false });
  });

  it('reaching the gate completes the level (event + won snapshot)', async () => {
    const { snaps, events, scene, step } = await boot();
    step(10);
    const goal = scene.registry.get('dash').levels[0].goal;
    scene.run!.debug.teleport(goal.x, goal.y);
    step(5);
    expect(events.find((e) => e.type === 'level_complete')).toMatchObject({ levelIndex: 0 });
    expect(snaps.at(-1)!.status).toBe('won');
  });

  it('falling out of the world costs a heart and respawns at the checkpoint', async () => {
    const { events, snaps, scene, step } = await boot();
    step(10);
    scene.run!.debug.teleport(38, 30); // far below the map
    step(15);
    expect(events.some((e) => e.type === 'damaged')).toBe(true);
    expect(snaps.at(-1)!.hearts).toBe(2);
  });

  it('shutdown removes listeners, game objects and the command handler', async () => {
    const { bridge, scene } = await boot();
    const world = scene.physics.world;
    expect(world.listenerCount(Phaser.Physics.Arcade.Events.WORLD_STEP)).toBe(1);
    game!.scene.stop('dash');
    expect(world.listenerCount(Phaser.Physics.Arcade.Events.WORLD_STEP)).toBe(0);
    expect(scene.run).toBeUndefined();
    bridge.send({ type: 'pause' }); // no handler left: buffered, must not throw
    expect(bridge.pendingCommandCount).toBe(1);
  });
});
