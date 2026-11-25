// The two real previews. Plain Phaser scene config objects (no classes): the platformer one uses createPlatformerRuntime (Arcade),
// the grid one uses createScene + resolveTurn + createGridView. Both are rebuilt from the same Layout.
import * as Phaser from 'phaser';
import { createScene, resolveTurn, type GridScene } from 'phaserkit';
import type { GameBridge } from 'phaserkit/bridge';
import type { ComponentRegistry } from 'phaserkit/components';
import { createGridView, type GridView } from 'phaserkit/grid-view';
import { createFx, createPlatformerRuntime, type Fx, type Handle, type PlatformerRuntime } from 'phaserkit/platformer';
import { animKey, applyTheme, defaultSkin, preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import { toGridLevel, toPlatformerArgs, type Layout } from '../lib/layout.js';
import { gridSkin, platformerSkin, type SkinState } from '../lib/skin.js';
import { PREVIEW, reducedMotion, type Dir, type PreviewCommand, type PreviewEvent, type PreviewSnapshot, type TriggerId } from './protocol.js';

type Bridge = GameBridge<PreviewSnapshot, PreviewEvent, PreviewCommand>;
const { tile: T, width: W, height: H } = PREVIEW;
const LOG_EVENTS = ['ignited', 'exploded', 'burned', 'launched', 'teleported', 'door_opened', 'door_closed', 'plate_pressed', 'plate_released', 'collected', 'broken', 'replaced', 'stunned', 'player_damaged'];
const DIRS: Dir[] = ['U', 'D', 'L', 'R'];
const DELTA: Record<Dir, [number, number]> = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

type SceneObj = Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig;

export function createPlatformerPreview(bridge: Bridge): SceneObj {
  return {
    key: 'playground-platformer',
    preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
    create(this: Phaser.Scene) {
      registerDefaultAnimations(this);
      this.physics.world.setBounds(0, 0, W, H);
      const cursors = this.input.keyboard?.createCursorKeys();
      let rt: PlatformerRuntime | undefined;
      let fx: Fx | undefined;
      let player: Phaser.Physics.Arcade.Sprite | undefined;
      let extras: Phaser.GameObjects.GameObject[] = [];
      let spawned: Handle[] = [];
      let held = false;
      let channelHeld = 'A';
      let off: Array<() => void> = [];
      const log = (text: string) => bridge.emit({ type: 'log', text });
      const publish = () => bridge.publish({ adapter: 'platformer', objects: rt?.handles().length ?? 0, status: 'running' });

      const teardown = () => {
        off.forEach((f) => f()); off = [];
        rt?.destroy(); fx?.destroy(); extras.forEach((o) => o.destroy()); player?.destroy();
        rt = undefined; fx = undefined; player = undefined; extras = []; spawned = []; held = false;
      };

      const load = (nextLayout: Layout, registry: ComponentRegistry, skin: SkinState) => {
        teardown();
        const a = toPlatformerArgs(nextLayout, registry);
        const runtime = rt = createPlatformerRuntime(this, { registry, tileSize: T, autoUpdate: true, skin: platformerSkin(skin) });
        if (!reducedMotion()) this.cameras.main.fadeIn(240); // cross-fade between skins/configurations
        fx = createFx(this);
        runtime.addTiles(a.rows, a.legend);
        runtime.addMany(a.objects);
        const exit = this.add.sprite((nextLayout.goal.x + 0.5) * T, (nextLayout.goal.y + 0.5) * T, defaultSkin.platformer.exit.texture, defaultSkin.platformer.exit.frame).setScale(T / 16);
        if (this.anims.exists(animKey('exit', 'idle', 'platformer'))) exit.play(animKey('exit', 'idle', 'platformer'));
        extras.push(exit);
        player = this.physics.add.sprite((nextLayout.spawn.x + 0.5) * T, (nextLayout.spawn.y + 1) * T - 14, 'kit-chars', 0).setCollideWorldBounds(true).setScale(1.2);
        player.setSize(12, 18).setOffset(6, 6);
        runtime.setPlayer(player);
        // The spring's launch handler also fires when it merely touches the static floor; only report launches that moved a body upward.
        const realLaunch = (e: { id?: unknown; x?: unknown }) => {
          const sp = runtime.handles().find((h) => h.id === e.id);
          return !!sp && [...runtime.dynamics()].some((d) => Math.abs(d.x - sp.sprite.x) < 30 && Math.abs(d.y - sp.sprite.y) < 50 && (d.body as Phaser.Physics.Arcade.Body).velocity.y < -150);
        };
        for (const t of LOG_EVENTS) off.push(runtime.on(t, (e) => { if (t !== 'launched' || realLaunch(e)) log(`${t}${e.comp ? ` (${String(e.comp)})` : ''}`); }));
        off.push(runtime.on('exploded', (e) => { fx?.burst('explosion', e.x as number, e.y as number, { scale: 1.4 }); this.cameras.main.shake(180, 0.008); }));
        const handleOf = (e: { id?: unknown }) => runtime.handles().find((h) => h.id === e.id);
        const squash = (e: { id?: unknown }, axis: 'scaleY' | 'y', to: number, ms: number) => {
          const h = handleOf(e);
          if (!h || reducedMotion()) return;
          this.tweens.add({ targets: h.sprite, [axis]: axis === 'y' ? h.sprite.y + to : h.sprite.scaleY * to, yoyo: true, duration: ms, ease: 'Sine.easeOut' });
        };
        off.push(runtime.on('launched', (e) => { if (!realLaunch(e)) return; this.cameras.main.shake(60, 0.004); squash(e, 'scaleY', 0.55, 90); }));
        off.push(runtime.on('plate_pressed', (e) => squash(e, 'scaleY', 0.5, 120)));
        off.push(runtime.on('door_opened', () => { if (!reducedMotion()) runtime.handles().filter((h) => h.comp === 'door').forEach((h) => this.tweens.add({ targets: h.sprite, y: h.sprite.y - 6, yoyo: true, duration: 140 })); }));
        (globalThis as { __pkPreview?: unknown }).__pkPreview = { rt: runtime, scene: this, player }; // browser automation hook
        publish();
      };

      const handlesOf = (comp: string) => rt?.handles().filter((h) => h.comp === comp) ?? [];
      const drop = (comp: string, x: number, y: number) => { const h = rt?.add(comp, x, y); if (h) spawned.push(h); return h; };

      const run: Record<TriggerId, () => void> = {
        'barrel-explode': () => handlesOf('explosive-barrel').forEach((h) => {
          if (reducedMotion()) { h.props.ignited = true; return; }
          // fuse: flash + small shake, then the real component explodes
          this.tweens.add({ targets: h.sprite, alpha: 0.35, yoyo: true, repeat: 3, duration: 70, onStart: () => this.cameras.main.shake(260, 0.002), onComplete: () => { h.sprite.setAlpha(1); h.props.ignited = true; } });
        }),
        'spring-launch': () => { const s = handlesOf('spring')[0]; if (s) drop('crate', s.sprite.x, s.sprite.y - 70); },
        'plate-press': () => { const p = handlesOf('pressure-plate')[0]; if (p) drop('crate', p.sprite.x, p.sprite.y - 60); },
        'plate-release': () => { spawned.forEach((h) => h.remove()); spawned = []; },
        'plate-hold': () => { held = !held; rt?.setPower(channelHeld, held); log(`setPower(${channelHeld}, ${held})`); },
        'conveyor-drop': () => { const c = handlesOf('conveyor')[0]; if (c) drop('crate', c.sprite.x, c.sprite.y - 70); },
        'conveyor-reverse': () => { const hs = handlesOf('conveyor'); const dir = hs[0]?.props.dir === 'L' ? 'R' : 'L'; hs.forEach((h) => { h.props.dir = dir; h.sprite.setFlipX(dir === 'L'); }); },
        'crystal-power': () => setPolarity('power'),
        'crystal-attract': () => setPolarity('attract'),
        'crystal-repel': () => setPolarity('repel'),
      };
      const setPolarity = (pol: string) => {
        const cs = handlesOf('charged-crystal');
        cs.forEach((h) => { h.props.polarity = pol; });
        if (pol !== 'power' && cs[0]) drop('magnetic-object', cs[0].sprite.x + (pol === 'attract' ? 90 : 36), cs[0].sprite.y - 20);
      };

      off.push(bridge.onCommand((cmd) => {
        if (cmd.type === 'theme') applyTheme(this, cmd.theme);
        else if (cmd.type === 'load') load(cmd.layout, cmd.registry, cmd.skin);
        else if (cmd.type === 'trigger') { run[cmd.id](); publish(); }
        else if (cmd.type === 'props') {
          for (const h of handlesOf(cmd.comp)) { Object.assign(h.props, cmd.props); if (cmd.props.dir) h.sprite.setFlipX(cmd.props.dir === 'L'); }
          if (cmd.props.channel) channelHeld = String(cmd.props.channel);
        }
      }));
      bridge.emit({ type: 'ready' });
      this.events.once('shutdown', () => { off.forEach((f) => f()); teardown(); });
      this.events.on('update', () => {
        if (!player?.body) return;
        const left = cursors?.left.isDown, right = cursors?.right.isDown;
        const surf = rt?.surfaceOf(player);
        player.setVelocityX((left ? -150 : right ? 150 : 0) + (surf?.belt ?? 0));
        if (cursors?.up.isDown && (player.body as Phaser.Physics.Arcade.Body).blocked.down) player.setVelocityY(-340);
      });
    },
  };
}

export function createGridPreview(bridge: Bridge): SceneObj {
  return {
    key: 'playground-grid',
    preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
    create(this: Phaser.Scene) {
      registerDefaultAnimations(this);
      let registry: ComponentRegistry | undefined;
      let state: GridScene | undefined;
      let view: GridView | undefined;
      let busy = false;
      let off: Array<() => void> = [];
      const log = (text: string) => bridge.emit({ type: 'log', text });
      const publish = () => state && bridge.publish({ adapter: 'grid', objects: state.objects.length, status: state.status, turn: state.turn });

      const teardown = () => { off.forEach((f) => f()); off = []; view?.destroy(); view = undefined; };
      const load = (layout: Layout, reg: ComponentRegistry, skin: SkinState) => {
        teardown();
        registry = reg;
        try { state = createScene(toGridLevel(layout, reg), reg); } catch (e) { log(`level error: ${(e as Error).message}`); return; }
        view = createGridView(this, state, { registry: reg, cell: T, decor: true, skin: gridSkin(skin, reg) });
        if (!reducedMotion()) this.cameras.main.fadeIn(240);
        off.push(view.onEvent((e) => log(`${e.type}${e.comp ? ` (${String(e.comp)})` : ''} @${e.x},${e.y}`)));
        publish();
      };

      const turn = async (dir: Dir | 'wait') => {
        if (!state || !view || !registry || busy) return;
        busy = true;
        const d = dir === 'wait' ? waitDir(state, registry) : dir;
        const r = resolveTurn(state, d, registry);
        state = r.scene; publish();
        await view.play(r.events, r.scene);
        busy = false;
      };
      const edit = (fn: (s: GridScene) => void, thenWait = true) => {
        if (!state || !view || busy) return;
        const s = JSON.parse(JSON.stringify(state)) as GridScene;
        fn(s); state = s; view.render(s);
        if (thenWait) void turn('wait'); else publish();
      };
      const objs = (comp: string) => state?.objects.filter((o) => o.c === comp) ?? [];
      const free = (s: GridScene, x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && !registry!.require(s.terrain[y][x]).collision.solid && !s.objects.some((o) => o.x === x && o.y === y) && !(s.player.x === x && s.player.y === y);
      const addObj = (s: GridScene, c: string, x: number, y: number, props: Record<string, unknown> = {}) => { s.objects.push({ id: s.nextId++, c, x, y, props }); };
      const nearFree = (s: GridScene, ox: number, oy: number, r: number) => { for (let d = 1; d <= r; d++) for (const [dx, dy] of Object.values(DELTA)) if (free(s, ox + dx * d, oy + dy * d)) return { x: ox + dx * d, y: oy + dy * d }; return undefined; };
      const setPol = (pol: string) => edit((s) => {
        for (const o of s.objects.filter((x) => x.c === 'charged-crystal')) {
          o.props.polarity = pol;
          if (pol !== 'power') { const c = nearFree(s, o.x, o.y, Number(o.props.radius ?? 2)); if (c && !s.objects.some((m) => m.c === 'magnetic-object')) addObj(s, 'magnetic-object', c.x, c.y); }
        }
      });
      const run: Record<TriggerId, () => void> = {
        'barrel-explode': () => {
          const ignite = () => edit((s) => s.objects.filter((o) => o.c === 'explosive-barrel').forEach((o) => { o.props.ignited = true; }));
          const sprites = objs('explosive-barrel').map((o) => view?.sprites.get(`o${o.id}`)).filter((x): x is Phaser.GameObjects.Sprite => !!x);
          if (reducedMotion() || !sprites.length) return ignite();
          this.tweens.add({ targets: sprites, alpha: 0.35, yoyo: true, repeat: 3, duration: 70, onComplete: () => { sprites.forEach((x) => x.setAlpha(1)); ignite(); } });
        },
        'spring-launch': () => {
          const sp = objs('spring')[0]; if (!sp || !state || !registry) return;
          const from = DIRS.map((d) => ({ d, x: sp.x - DELTA[d][0], y: sp.y - DELTA[d][1] })).find((c) => free(state!, c.x, c.y));
          if (!from) return log('no free cell next to the spring');
          edit((s) => { s.player.x = from.x; s.player.y = from.y; }, false);
          void turn(from.d);
        },
        'plate-press': () => edit((s) => { const p = s.objects.find((o) => o.c === 'pressure-plate'); if (p) addObj(s, 'crate', p.x, p.y, { _playground: true }); }),
        'plate-release': () => edit((s) => { s.objects = s.objects.filter((o) => !o.props._playground); }),
        'plate-hold': () => log('grid: power is derived every turn; use Press plate'),
        'conveyor-drop': () => edit((s) => { const c = s.objects.find((o) => o.c === 'conveyor'); if (c) addObj(s, 'crate', c.x, c.y, { _playground: true }); }),
        'conveyor-reverse': () => edit((s) => { const hs = s.objects.filter((o) => o.c === 'conveyor'); const dir = hs[0]?.props.dir === 'L' ? 'R' : 'L'; hs.forEach((h) => { h.props.dir = dir; }); }, false),
        'crystal-power': () => setPol('power'), 'crystal-attract': () => setPol('attract'), 'crystal-repel': () => setPol('repel'),
      };

      const keys = this.input.keyboard?.createCursorKeys();
      const onKey = (d: Dir) => () => void turn(d);
      keys?.up.on('down', onKey('U')); keys?.down.on('down', onKey('D')); keys?.left.on('down', onKey('L')); keys?.right.on('down', onKey('R')); keys?.space.on('down', () => void turn('wait'));
      off.push(bridge.onCommand((cmd) => {
        if (cmd.type === 'theme') applyTheme(this, cmd.theme);
        else if (cmd.type === 'load') load(cmd.layout, cmd.registry, cmd.skin);
        else if (cmd.type === 'trigger') run[cmd.id]();
        else if (cmd.type === 'move') void turn(cmd.dir);
        else if (cmd.type === 'wait') void turn('wait');
        else if (cmd.type === 'props') edit((s) => { for (const o of s.objects) if (o.c === cmd.comp) Object.assign(o.props, cmd.props); }, false);
      }));
      bridge.emit({ type: 'ready' });
      this.events.once('shutdown', () => { off.forEach((f) => f()); teardown(); });
    },
  };
}

/** A direction the hero cannot move in (map edge or solid terrain), so a "wait" turn does not move it. Falls back to 'U'. */
function waitDir(s: GridScene, registry: ComponentRegistry): Dir {
  const blocked = DIRS.find((d) => {
    const x = s.player.x + DELTA[d][0], y = s.player.y + DELTA[d][1];
    return x < 0 || y < 0 || x >= s.w || y >= s.h || registry.require(s.terrain[y][x]).collision.solid;
  });
  return blocked ?? 'U';
}
