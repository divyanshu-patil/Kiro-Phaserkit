// Elemental Escape: an ordinary Phaser.Scene. The kit renders and animates the grid (createGridView) and plays
// sound (createAudioController); this file only wires input, camera fit, theme and the React bridge.
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry, type ComponentRegistry, type SceneDir } from 'phaserkit';
import { createAudioController, defaultAudioMap, defaultSounds, type AudioController } from 'phaserkit/audio';
import { createWebAudioPlayer, type WebAudioPlayer } from 'phaserkit/audio/web';
import { createGridView, type GridView } from 'phaserkit/grid-view';
import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';
import { campaign } from '../levels.js';
import { escapeSkin } from '../skin.js';
import { createSession, type Session } from './session.js';
import type { EscapeBridge, EscapeCommand, EscapeSnapshot } from './bridge.js';

interface Theme { bg: number; tint: number; ember: number; music: string }
/** One look per campaign world, by index. */
const THEMES: Theme[] = [
  { bg: 0x1d0f0a, tint: 0xffe2c0, ember: 0xff9a40, music: 'cellar' },
  { bg: 0x0b1424, tint: 0xc4dcff, ember: 0x9fd8ff, music: 'frost' },
  { bg: 0x240a08, tint: 0xffb8a0, ember: 0xff5a30, music: 'foundry' },
  { bg: 0x150d26, tint: 0xd8c4ff, ember: 0xc090ff, music: 'sanctum' },
];
const KEYS: Record<string, SceneDir | 'undo' | 'restart' | 'pause'> = {
  ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D', ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', KeyZ: 'undo', KeyR: 'restart', Escape: 'pause',
};
const PAD = 12; // native pixels of breathing room around the room
const MOTES = 16;

export interface EscapeSceneOptions { registry?: ComponentRegistry; storageKey?: string }

export class EscapeScene extends Phaser.Scene {
  view?: GridView;
  session?: Session;
  audio?: AudioController;
  private bridge?: EscapeBridge;
  private registryOverride?: ComponentRegistry;
  private audioKey = 'elemental-escape:audio';
  private player?: WebAudioPlayer;
  private motes: Phaser.GameObjects.Sprite[] = [];
  private cleanups: (() => void)[] = [];
  private levelIndex = 0;
  private mode: 'menu' | 'play' = 'menu';
  private paused = false;
  private busy = false;
  private queued: EscapeCommand | null = null;
  private ready = false;

  constructor() { super({ key: 'EscapeScene' }); }

  init(data?: EscapeSceneOptions) {
    this.registryOverride = data?.registry;
    if (data?.storageKey) this.audioKey = data.storageKey;
  }

  preload() { preloadDefaultAssets(this); }

  create() {
    const registry = this.registryOverride ?? createDefaultComponentRegistry();
    registerDefaultAnimations(this);
    this.bridge = this.game.registry.get('bridge') as EscapeBridge | undefined;
    this.session = createSession(registry);
    this.session.load(campaign.levels[0].level);
    this.view = createGridView(this, this.session.scene, { registry, skin: escapeSkin });
    this.setupAudio();
    this.setupMotes();
    this.view.onEvent((e) => this.audio?.event(e.type, typeof e.comp === 'string' ? e.comp : undefined));

    const kb = this.input.keyboard;
    const onKey = (ev: KeyboardEvent) => {
      const k = KEYS[ev.code];
      if (!k || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      if (this.mode === 'play') ev.preventDefault();
      if (k === 'undo' || k === 'restart') this.dispatch({ type: k });
      else if (k === 'pause') { if (this.mode === 'play' && !this.paused) this.dispatch({ type: 'pause' }); }
      else this.dispatch({ type: 'move', dir: k });
    };
    kb?.on('keydown', onKey);
    this.cleanups.push(() => kb?.off('keydown', onKey));

    this.scale.on('resize', this.fit, this);
    this.cleanups.push(() => this.scale.off('resize', this.fit, this));

    this.events.once('shutdown', this.dispose, this);
    this.events.once('destroy', this.dispose, this);
    this.ready = true;
    this.applyTheme(0);
    this.fit();
    this.publish();
    // last: commands buffered while the scene was loading are flushed here
    if (this.bridge) this.cleanups.push(this.bridge.onCommand((c) => this.dispatch(c)));
  }

  // ---------- commands ----------
  private dispatch(c: EscapeCommand) {
    if (!this.ready) return;
    switch (c.type) {
      case 'set-audio': this.audio?.setPrefs(c.prefs); this.publish(); return;
      case 'sfx': this.audio?.event(c.name); return;
      case 'menu': this.setMode('menu'); return;
      case 'load-level': this.loadLevel(c.index); return;
      case 'pause': if (this.mode === 'play') { this.paused = true; this.publish(); } return;
      case 'resume': this.paused = false; this.publish(); return;
      default: break;
    }
    if (this.mode !== 'play' || this.paused) return;
    if (this.busy) { this.queued = c; return; } // one buffered key while a turn animates
    void this.act(c);
  }

  private async act(c: EscapeCommand) {
    const s = this.session!, v = this.view!;
    if (c.type === 'restart') { v.render(s.restart()); this.audio?.event('ui_select'); this.publish(); return; }
    if (c.type === 'undo') {
      const prev = s.undo();
      if (prev) { v.render(prev); this.audio?.event('ui_click'); this.publish(); }
      return;
    }
    if (c.type !== 'move') return;
    const out = s.move(c.dir);
    if (!out) return;
    this.busy = true;
    await v.play(out.events, out.scene);
    this.busy = false;
    if (!this.view) return; // scene shut down mid-turn
    this.publish();
    this.finish(out.scene.status);
    const next = this.queued; this.queued = null;
    if (next) this.dispatch(next);
  }

  private finish(status: string) {
    const s = this.session!, sc = s.scene;
    if (status === 'won') {
      this.audio?.event('victory');
      this.bridge?.emit({ type: 'won', levelIndex: this.levelIndex, moves: s.moves, par: s.par, sparks: sc.sparks, sparksTotal: sc.sparksTotal, stars: s.stars });
    } else if (status === 'dead') {
      this.audio?.event('failed');
      this.bridge?.emit({ type: 'died', cause: sc.cause ?? 'unknown' });
    }
  }

  private loadLevel(index: number) {
    const i = Math.min(Math.max(0, index), campaign.levels.length - 1);
    this.levelIndex = i; this.queued = null; this.paused = false;
    this.session!.load(campaign.levels[i].level);
    this.view!.render(this.session!.scene);
    this.applyTheme(this.worldIndex());
    this.mode = 'play';
    this.audio?.playMusic(THEMES[this.worldIndex()]?.music ?? 'cellar');
    this.fit();
    this.cameras.main.fadeIn(260, 0, 0, 0);
    this.publish();
  }

  private setMode(mode: 'menu' | 'play') {
    this.mode = mode; this.paused = false; this.queued = null;
    if (mode === 'menu') this.audio?.playMusic('menu');
    this.publish();
  }

  // ---------- presentation ----------
  private worldIndex() { return Math.max(0, campaign.worlds.findIndex((w) => w.levels.includes(campaign.levels[this.levelIndex]))); }

  private applyTheme(worldIndex: number) {
    const t = THEMES[worldIndex % THEMES.length];
    this.cameras.main.setBackgroundColor(t.bg);
    this.view?.setTint(t.tint);
    for (const m of this.motes) m.setTint(t.ember);
  }

  /** Centre and integer-scale the room inside the canvas (crisp pixels whenever there is room for >= 1x). */
  private fit() {
    const v = this.view; if (!v || !this.ready) return;
    const w = this.scale.width, h = this.scale.height;
    const raw = Math.min(w / (v.size.width + PAD * 2), h / (v.size.height + PAD * 2));
    const z = raw >= 1 ? Math.floor(raw) : Math.max(0.25, raw);
    v.container.setScale(z).setPosition(Math.round((w - v.size.width * z) / 2), Math.round((h - v.size.height * z) / 2));
  }

  /** Rising embers/dust: a handful of looping additive sprites, tinted per world. */
  private setupMotes() {
    for (let i = 0; i < MOTES; i++) {
      const m = this.add.sprite(0, 0, 'kit-elements', 53).setBlendMode(Phaser.BlendModes.ADD).setDepth(-1).setAlpha(0);
      this.motes.push(m);
      const spawn = () => {
        if (!m.active) return;
        const w = this.scale.width, h = this.scale.height, x = Phaser.Math.Between(0, w);
        m.setPosition(x, h + 8).setScale(Phaser.Math.FloatBetween(1, 2.4)).setAlpha(0);
        this.tweens.add({
          targets: m, y: h * Phaser.Math.FloatBetween(0.1, 0.5), x: x + Phaser.Math.Between(-40, 40), alpha: { from: 0.7, to: 0 },
          duration: Phaser.Math.Between(4200, 8000), delay: i * 350, ease: 'Sine.easeOut', onComplete: spawn,
        });
      };
      spawn();
    }
  }

  private setupAudio() {
    this.player = createWebAudioPlayer();
    const storage = (() => { try { return { get: (k: string) => localStorage.getItem(k), set: (k: string, v: string) => localStorage.setItem(k, v) }; } catch { return undefined; } })();
    this.audio = createAudioController({ player: this.player, storage, now: () => performance.now(), storageKey: this.audioKey });
    this.audio.registerAll(defaultSounds);
    this.audio.setMap(defaultAudioMap);
    // Browsers keep the AudioContext suspended until a user gesture.
    const unlock = () => { void this.player?.resume(); this.audio?.playMusic(this.mode === 'menu' ? 'menu' : THEMES[this.worldIndex()]?.music ?? 'cellar'); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    this.cleanups.push(() => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); });
  }

  private publish() {
    const s = this.session, bridge = this.bridge, audio = this.audio;
    if (!s || !bridge || !audio) return;
    const sc = s.scene, entry = campaign.levels[this.levelIndex], world = campaign.worlds[this.worldIndex()];
    bridge.publish({
      mode: this.mode, status: sc.status, paused: this.paused,
      levelIndex: this.levelIndex, levelName: entry.level.name, worldIndex: this.worldIndex(), worldName: world?.name ?? '',
      moves: s.moves, par: s.par, sparks: sc.sparks, sparksTotal: sc.sparksTotal, stars: s.stars, starFlags: s.starFlags,
      canUndo: s.canUndo, cause: sc.cause, hint: entry.level.hint, audio: audio.prefs(),
    } satisfies EscapeSnapshot);
  }

  private dispose() {
    if (!this.ready) return;
    this.ready = false;
    for (const c of this.cleanups.splice(0)) c();
    this.view?.destroy(); this.view = undefined;
    this.audio?.dispose(); this.audio = undefined;
    for (const m of this.motes) m.destroy();
    this.motes = []; this.session = undefined; this.queued = null;
  }
}
