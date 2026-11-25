// Elemental Escape as a plain Phaser scene CONFIG (function-based, closures for state, no `extends Phaser.Scene`).
// The kit renders and animates the grid (createGridView) and plays sound (createAudioController); this file only
// wires input, camera fit, theme and the React bridge.
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry, type ComponentRegistry, type SceneDir } from 'phaserkit';
import { createAudioController, defaultAudioMap, defaultSounds, type AudioController } from 'phaserkit/audio';
import { createWebAudioPlayer, type WebAudioPlayer } from 'phaserkit/audio/web';
import { createGridView, highlightSprites, type GridView } from 'phaserkit/grid-view';
import { applyTheme as applyKitTheme, preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import { campaign } from '../levels.js';
import { escapeSkin, GOAL_INTRO } from '../skin.js';
import { createSession, type Session } from './session.js';
import type { EscapeBridge, EscapeCommand, EscapeSnapshot } from './bridge.js';

const SAND = [48, 48, 48, 49];
interface Theme { bg: number; tint: number; wall: number; torch: number; floor?: number[]; ember: number; music: string }
/** One look per campaign world, by index. */
const THEMES: Theme[] = [
  { bg: 0x1d0f0a, tint: 0xffe2c0, wall: 0xffffff, torch: 0xffffff, ember: 0xff9a40, music: 'cellar' },
  { bg: 0x0b1424, tint: 0xb4d0ff, wall: 0xb0ccff, torch: 0x80c0ff, floor: SAND, ember: 0x9fd8ff, music: 'frost' },
  { bg: 0x240a08, tint: 0xff9c84, wall: 0xe08a78, torch: 0xff5a30, ember: 0xff5a30, music: 'foundry' },
  { bg: 0x150d26, tint: 0xc4a0ff, wall: 0xc4a8f4, torch: 0xb080ff, ember: 0xc090ff, music: 'sanctum' },
];
const KEYS: Record<string, SceneDir | 'undo' | 'restart' | 'pause'> = {
  ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D', ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', KeyZ: 'undo', KeyR: 'restart', Escape: 'pause',
};
const PAD = 12; // native pixels of breathing room around the room
const MOTES = 16;

export interface EscapeSceneDeps { registry?: ComponentRegistry; storageKey?: string }
/** Handle stored in `scene.data` under 'escape' (tests and debugging read state from here). */
export interface EscapeHandle { readonly view?: GridView; readonly session?: Session; readonly audio?: AudioController; readonly player?: WebAudioPlayer }

export function createEscapeScene(deps: EscapeSceneDeps = {}): Phaser.Types.Scenes.SettingsConfig & Phaser.Types.Scenes.CreateSceneFromObjectConfig {
  let view: GridView | undefined;
  let session: Session | undefined;
  let audio: AudioController | undefined;
  let player: WebAudioPlayer | undefined;
  let bridge: EscapeBridge | undefined;
  let motes: Phaser.GameObjects.Sprite[] = [];
  let cleanups: (() => void)[] = [];
  let levelIndex = 0, mode: 'menu' | 'play' = 'menu', paused = false, busy = false, ready = false;
  let queued: EscapeCommand | null = null;
  let scene: Phaser.Scene;

  const worldIndex = () => Math.max(0, campaign.worlds.findIndex((w) => w.levels.includes(campaign.levels[levelIndex])));

  function publish() {
    if (!session || !bridge || !audio) return;
    const sc = session.scene, entry = campaign.levels[levelIndex], world = campaign.worlds[worldIndex()];
    bridge.publish({
      mode, status: sc.status, paused, levelIndex, levelName: entry.level.name, worldIndex: worldIndex(), worldName: world?.name ?? '',
      moves: session.moves, par: session.par, sparks: sc.sparks, sparksTotal: sc.sparksTotal, stars: session.stars, starFlags: session.starFlags,
      canUndo: session.canUndo, cause: sc.cause, hint: entry.level.hint, audio: audio.prefs(),
    } satisfies EscapeSnapshot);
  }

  function applyTheme(i: number) {
    const t = THEMES[i % THEMES.length];
    scene.cameras.main.setBackgroundColor(t.bg);
    view?.setTheme({ tint: t.tint, wallTint: t.wall, torchTint: t.torch, floor: t.floor });
    for (const m of motes) m.setTint(t.ember);
  }

  /** Centre and integer-scale the room inside the canvas (crisp pixels whenever there is room for >= 1x). */
  function fit() {
    if (!view || !ready) return;
    const w = scene.scale.width, h = scene.scale.height;
    const raw = Math.min(w / (view.size.width + PAD * 2), h / (view.size.height + PAD * 2));
    const z = raw >= 1 ? Math.floor(raw) : Math.max(0.25, raw);
    view.container.setScale(z).setPosition(Math.round((w - view.size.width * z) / 2), Math.round((h - view.size.height * z) / 2));
  }

  function finish(status: string) {
    const sc = session!.scene;
    if (status === 'won') {
      audio?.event('victory');
      bridge?.emit({ type: 'won', levelIndex, moves: session!.moves, par: session!.par, sparks: sc.sparks, sparksTotal: sc.sparksTotal, stars: session!.stars });
    } else if (status === 'dead') {
      audio?.event('failed');
      bridge?.emit({ type: 'died', cause: sc.cause ?? 'unknown' });
    }
  }

  async function act(c: EscapeCommand) {
    const s = session!, v = view!;
    if (c.type === 'restart') { v.render(s.restart()); audio?.event('ui_select'); publish(); return; }
    if (c.type === 'undo') {
      const prev = s.undo();
      if (prev) { v.render(prev); audio?.event('ui_click'); publish(); }
      return;
    }
    if (c.type !== 'move') return;
    const out = s.move(c.dir);
    if (!out) return;
    busy = true;
    await v.play(out.events, out.scene);
    busy = false;
    if (!view) return; // scene shut down mid-turn
    publish();
    finish(out.scene.status);
    const next = queued; queued = null;
    if (next) dispatch(next);
  }

  /** Level tour: ring every object / terrain cell / the exit whose id is in `ids`. */
  function highlight(ids: readonly string[]) {
    if (!view || !session) return;
    const want = new Set(ids), s = session.scene, targets: Phaser.GameObjects.Sprite[] = [];
    for (const o of s.objects) if (want.has(o.c)) { const sp = view.sprites.get(`o${o.id}`); if (sp) targets.push(sp); }
    for (const [k, sp] of view.terrain) { const [x, y] = k.split(',').map(Number); if (want.has(s.terrain[y!]?.[x!] ?? '')) targets.push(sp); }
    if (want.has(GOAL_INTRO)) targets.push(view.goal);
    highlightSprites(scene, targets, { reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches });
  }

  function loadLevel(index: number) {
    const i = Math.min(Math.max(0, index), campaign.levels.length - 1);
    levelIndex = i; queued = null; paused = false;
    session!.load(campaign.levels[i].level);
    view!.render(session!.scene);
    applyTheme(worldIndex());
    mode = 'play';
    audio?.playMusic(THEMES[worldIndex()]?.music ?? 'cellar');
    fit();
    scene.cameras.main.fadeIn(260, 0, 0, 0);
    publish();
  }

  function setMode(m: 'menu' | 'play') {
    mode = m; paused = false; queued = null;
    if (m === 'menu') audio?.playMusic('menu');
    publish();
  }

  function dispatch(c: EscapeCommand) {
    if (!ready) return;
    switch (c.type) {
      case 'set-audio': audio?.setPrefs(c.prefs); publish(); return;
      case 'sfx': audio?.event(c.name); return;
      case 'set-theme': applyKitTheme(scene, c.theme); return;
      case 'highlight': highlight(c.ids); return;
      case 'menu': setMode('menu'); return;
      case 'load-level': loadLevel(c.index); return;
      case 'pause': if (mode === 'play') { paused = true; publish(); } return;
      case 'resume': paused = false; publish(); return;
      default: break;
    }
    if (mode !== 'play' || paused) return;
    if (busy) { queued = c; return; } // one buffered key while a turn animates
    void act(c);
  }

  /** Rising embers/dust: a handful of looping additive sprites, tinted per world. */
  function setupMotes() {
    for (let i = 0; i < MOTES; i++) {
      const m = scene.add.sprite(0, 0, 'kit-elements', 53).setBlendMode(Phaser.BlendModes.ADD).setDepth(-1).setAlpha(0);
      motes.push(m);
      const spawn = () => {
        if (!m.active) return;
        const w = scene.scale.width, h = scene.scale.height, x = Phaser.Math.Between(0, w);
        m.setPosition(x, h + 8).setScale(Phaser.Math.FloatBetween(1, 2.4)).setAlpha(0);
        scene.tweens.add({
          targets: m, y: h * Phaser.Math.FloatBetween(0.1, 0.5), x: x + Phaser.Math.Between(-40, 40), alpha: { from: 0.7, to: 0 },
          duration: Phaser.Math.Between(4200, 8000), delay: i * 350, ease: 'Sine.easeOut', onComplete: spawn,
        });
      };
      spawn();
    }
  }

  function setupAudio() {
    player = createWebAudioPlayer();
    const storage = (() => { try { return { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v) }; } catch { return undefined; } })();
    audio = createAudioController({ player, storage, now: () => performance.now(), storageKey: deps.storageKey ?? 'elemental-escape:audio' });
    audio.registerAll(defaultSounds);
    audio.setMap(defaultAudioMap);
    // Browsers keep the AudioContext suspended until a user gesture.
    const unlock = () => { void player?.resume(); audio?.playMusic(mode === 'menu' ? 'menu' : THEMES[worldIndex()]?.music ?? 'cellar'); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    cleanups.push(() => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); });
  }

  function dispose() {
    if (!ready) return;
    ready = false;
    for (const c of cleanups.splice(0)) c();
    view?.destroy(); view = undefined;
    audio?.dispose(); audio = undefined;
    for (const m of motes) m.destroy();
    motes = []; session = undefined; queued = null;
    scene.data.remove('escape');
  }

  return {
    key: 'EscapeScene',
    preload(this: Phaser.Scene) { preloadDefaultAssets(this); },
    create(this: Phaser.Scene) {
      scene = this;
      const registry = deps.registry ?? createDefaultComponentRegistry();
      registerDefaultAnimations(scene);
      bridge = scene.game.registry.get('bridge') as EscapeBridge | undefined;
      session = createSession(registry);
      session.load(campaign.levels[0].level);
      view = createGridView(scene, session.scene, { registry, skin: escapeSkin });
      setupAudio();
      setupMotes();
      view.onEvent((e) => audio?.event(e.type, typeof e.comp === 'string' ? e.comp : undefined));
      scene.data.set('escape', { get view() { return view; }, get session() { return session; }, get audio() { return audio; }, get player() { return player; } } satisfies EscapeHandle);

      const kb = scene.input.keyboard;
      const onKey = (ev: KeyboardEvent) => {
        const k = KEYS[ev.code];
        if (!k || ev.metaKey || ev.ctrlKey || ev.altKey) return;
        if (mode === 'play') ev.preventDefault();
        if (k === 'undo' || k === 'restart') dispatch({ type: k });
        else if (k === 'pause') { if (mode === 'play' && !paused) dispatch({ type: 'pause' }); }
        else dispatch({ type: 'move', dir: k });
      };
      kb?.on('keydown', onKey);
      cleanups.push(() => kb?.off('keydown', onKey));
      scene.scale.on('resize', fit);
      cleanups.push(() => scene.scale.off('resize', fit));

      scene.events.once('shutdown', dispose);
      scene.events.once('destroy', dispose);
      ready = true;
      applyTheme(0);
      fit();
      publish();
      // last: commands buffered while the scene was loading are flushed here
      if (bridge) cleanups.push(bridge.onCommand(dispatch));
    },
  };
}
