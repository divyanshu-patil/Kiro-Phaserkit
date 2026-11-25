// Drei-style Phaser helper: renders a pure GridScene into the user's own Phaser.Scene and animates the ordered
// GridEvents of a turn. No base class, no game-loop takeover: you keep your scene, camera and input.
// Phaser is imported here only (never from the pure entries). No React.
import * as Phaser from 'phaser';
import { createDefaultComponentRegistry } from '../components/default.js';
import type { ComponentRegistry } from '../components/registry.js';
import { DIRS, type Dir, type GridEvent, type GridObject, type GridScene } from '../grid/scene.js';
import { animKey, defaultSkin, type SkinEntry } from '../skin/skin-data.js';
import { blastDelay, DIR_ANGLE, movePaths, planBeats, stepMs, type Beat, type Cell, type MovePath } from './plan.js';

export interface GridViewOptions {
  /** Component registry used to resolve `component id -> visual.asset`. Default: the kit's default registry. */
  registry?: ComponentRegistry;
  /** Per-component / per-asset skin overrides, merged over `defaultSkin.grid`. Keys are component ids or logical asset ids. */
  skin?: Record<string, SkinEntry>;
  /** Cell size in scene pixels (default 16 = native art size). */
  cell?: number;
  x?: number; y?: number;
  /** Uniform scale applied to the whole view container (use it to zoom; the camera stays yours). */
  scale?: number;
  depth?: number;
  /** Logical asset id for the hero (default 'hero') and the exit (default 'goal'; falls back to a dungeon hatch tile). */
  playerAsset?: string;
  goalAsset?: string;
  /** Art orientation (direction the sprite faces at `dir: 'R'` rotation 0) per logical asset id, for props with a `dir`. */
  baseDir?: Record<string, Dir>;
  /** Dressing: floor/wall tile variety, torches, banners, ambient shadows and a room frame (default on). */
  decor?: boolean;
  /** Animation speed multiplier (2 = twice as fast). */
  speed?: number;
  /** Screen-shake hook. Default: `scene.cameras.main.shake(ms, intensity)`. */
  onShake?: (intensity: number, ms: number) => void;
}

export interface GridView {
  /** Real Phaser Container holding every layer. Move, scale, mask, depth-sort it with normal Phaser APIs. */
  readonly container: Phaser.GameObjects.Container;
  /** Entity sprites: `'p'` = hero, `'o<id>'` = scene objects. Real Phaser sprites: tween them, add physics, anything. */
  readonly sprites: ReadonlyMap<string, Phaser.GameObjects.Sprite>;
  /** Terrain sprites keyed `'x,y'` (top layer; the floor underlay is separate). */
  readonly terrain: ReadonlyMap<string, Phaser.GameObjects.Sprite>;
  readonly goal: Phaser.GameObjects.Sprite;
  /** View size in container pixels (before `scale`). */
  readonly size: { width: number; height: number };
  /** Instantly sync to a scene (cancels any running animation). */
  render(scene: GridScene): void;
  /** Animate a turn's events, then sync to `next`. Resolves when finished or cancelled/destroyed. */
  play(events: readonly GridEvent[], next: GridScene): Promise<void>;
  /** Called at the start of the beat in which each event animates (hook audio/UI here). Returns unsubscribe. */
  onEvent(cb: (e: GridEvent) => void): () => void;
  /** Multiply-tint every terrain sprite (world theming). */
  setTint(color: number): void;
  /** Full world theme: tint, optional wall tint and the floor frames (dungeon sheet) to scatter. Rebuilds the terrain. */
  setTheme(theme: { tint: number; wallTint?: number; floor?: number[]; torchTint?: number }): void;
  /** Stop the current animation and jump to its final state. */
  skip(): void;
  readonly playing: boolean;
  destroy(): void;
}

interface Ent { key: string; id: number; comp: string; asset: string; entry: SkinEntry; sprite: Phaser.GameObjects.Sprite; cx: number; cy: number; base: number }
interface TerrainRec { floor: Phaser.GameObjects.Sprite; top?: Phaser.GameObjects.Sprite; id: string }
interface Live { stop(): void }

const DEFAULT_BASE_DIR: Record<string, Dir> = { conveyor: 'R', emitter: 'R', spring: 'U' };
const hash = (x: number, y: number, k = 0) => { let h = (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663) ^ Math.imul(k + 7, 83492791)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };
const WALL_FRAMES = [40, 40, 40, 40, 40, 40, 40, 28];
const FLOOR_FRAMES = [0];
const FLOOR_CRACKS = [24, 24, 12];
const mulTint = (a: number, b: number) => (((((a >> 16) & 255) * ((b >> 16) & 255)) / 255) << 16) | (((((a >> 8) & 255) * ((b >> 8) & 255)) / 255) << 8) | ((((a & 255) * (b & 255)) / 255) & 255);

export function createGridView(scene: Phaser.Scene, gridScene: GridScene, opts: GridViewOptions = {}): GridView {
  const registry = opts.registry ?? createDefaultComponentRegistry();
  const cell = opts.cell ?? 16;
  const unit = cell / defaultSkin.cell.grid;
  const speed = opts.speed ?? 1;
  const skinTable: Record<string, SkinEntry> = { ...defaultSkin.grid, ...(opts.skin ?? {}) };
  const baseDir = { ...DEFAULT_BASE_DIR, ...(opts.baseDir ?? {}) };
  const entryFor = (comp: string, asset?: string): SkinEntry => skinTable[comp] ?? (asset ? skinTable[asset] : undefined) ?? skinTable.crate ?? defaultSkin.grid.crate;
  const assetOf = (comp: string) => registry.get(comp)?.visual.asset ?? comp;

  const root = scene.add.container(opts.x ?? 0, opts.y ?? 0);
  root.setScale(opts.scale ?? 1);
  if (opts.depth !== undefined) root.setDepth(opts.depth);
  const layer = () => { const c = scene.add.container(0, 0); root.add(c); return c; };
  const backLayer = layer(), floorLayer = layer(), decorLayer = layer(), topLayer = layer(), propLayer = layer(), goalLayer = layer(), beamLayer = layer(), shadowLayer = layer(), objLayer = layer(), heroLayer = layer(), fxLayer = layer();

  const sprites = new Map<string, Phaser.GameObjects.Sprite>();
  const ents = new Map<string, Ent>();
  const terr = new Map<string, TerrainRec>();
  const terrainView = new Map<string, Phaser.GameObjects.Sprite>();
  const listeners = new Set<(e: GridEvent) => void>();
  const live = new Set<Live>();
  const fxFree: Phaser.GameObjects.Sprite[] = [];
  const fxActive = new Set<Phaser.GameObjects.Sprite>();
  let beams: Phaser.GameObjects.Sprite[] = [];
  let idle: Phaser.Tweens.Tween | undefined;
  let tint = 0xffffff;
  let wallTint = 0xffffff, torchTint = 0xffffff;
  let floorFrames = FLOOR_FRAMES;
  const dressing = opts.decor !== false;
  let decor: Phaser.GameObjects.GameObject[] = [];
  const glows: Phaser.GameObjects.Ellipse[] = [];
  const shadows = new Map<string, Phaser.GameObjects.Ellipse>();
  const bobs = new Map<string, Phaser.Tweens.Tween>();
  const flick = { a: 1 };
  let current = gridScene;
  let active: { next: GridScene } | null = null;
  let run = 0;
  let destroyed = false;
  let dims = { w: -1, h: -1 };

  const cx = (x: number) => (x + 0.5) * cell;
  const cy = (y: number) => (y + 0.5) * cell;
  const size = { width: gridScene.w * cell, height: gridScene.h * cell };

  // An animation can exist yet be empty when its texture failed to load; never play those.
  const animOk = (key: string) => (scene.anims.get(key)?.frames.length ?? 0) > 0;
  // ---------- sprite helpers ----------
  function mk(entry: SkinEntry, x: number, y: number, into: Phaser.GameObjects.Container): Phaser.GameObjects.Sprite {
    const s = new Phaser.GameObjects.Sprite(scene, x, y, entry.texture, entry.frame);
    const o = entry.origin ?? [0.5, 0.5];
    s.setOrigin(o[0], o[1]).setScale(unit * (entry.scale ?? 1));
    into.add(s);
    return s;
  }
  const loopAnim = (id: string, entry: SkinEntry): string | undefined => {
    const hit = Object.entries(entry.anims ?? {}).find(([, a]) => a.loop !== false);
    const key = hit && animKey(id, hit[0]);
    return key && animOk(key) ? key : undefined;
  };
  function stateFrame(entry: SkinEntry, o: GridObject | undefined, sc: GridScene): number {
    const st = entry.states;
    if (!st || !o) return entry.frame;
    const p = o.props;
    if (st.open !== undefined) return p.open === true ? st.open : (st.closed ?? entry.frame);
    if (st.down !== undefined) return p.pressed === true ? st.down : (st.up ?? entry.frame);
    if (st.on !== undefined) return sc.powered.includes(String(p.channel ?? '')) || Array.isArray(p.hitBy) ? st.on : (st.off ?? entry.frame);
    return entry.frame;
  }
  function dress(e: Ent, o: GridObject | undefined, sc: GridScene) {
    const s = e.sprite;
    s.setAlpha(1).setScale(e.base).clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setVisible(true);
    s.setAngle(0).setFlipX(false);
    const anim = loopAnim(e.asset, e.entry);
    if (anim) { if (s.anims.currentAnim?.key !== anim || !s.anims.isPlaying) s.play(anim); }
    else s.setFrame(stateFrame(e.entry, o, sc));
    if (o) {
      const d = o.props.dir as Dir | undefined, b = baseDir[e.asset];
      if (d && b && DIR_ANGLE[d] !== undefined) s.setAngle(DIR_ANGLE[d] - DIR_ANGLE[b]);
      if (o.props.orient === '\\') s.setFlipX(true);
      if (o.props.ignited === true) s.setTint(0xff9060);
    }
  }
  function dressExtras(e: Ent, o: GridObject | undefined) {
    bobs.get(e.key)?.stop(); bobs.delete(e.key);
    const def = o ? registry.get(o.c) : undefined;
    const casts = e.key === 'p' || def?.collision.pushable === true || def?.tags.includes('collectible') === true;
    let sh = shadows.get(e.key);
    if (dressing && casts && !sh) { sh = scene.add.ellipse(0, 0, cell * 0.7, cell * 0.28, 0x000000, 0.32); shadowLayer.add(sh); shadows.set(e.key, sh); }
    if (sh) sh.setVisible(casts);
    if (def?.tags.includes('collectible') && !destroyed) {
      const base = e.sprite.y;
      bobs.set(e.key, scene.tweens.add({ targets: e.sprite, y: base - cell * 0.09, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    }
  }
  function dropEnt(key: string) { bobs.get(key)?.stop(); bobs.delete(key); shadows.get(key)?.destroy(); shadows.delete(key); }
  function addEnt(key: string, id: number, comp: string, asset: string, entry: SkinEntry, into: Phaser.GameObjects.Container): Ent {
    const sprite = mk(entry, 0, 0, into);
    const e: Ent = { key, id, comp, asset, entry, sprite, cx: 0, cy: 0, base: unit * (entry.scale ?? 1) };
    ents.set(key, e); sprites.set(key, sprite);
    return e;
  }
  const place = (e: Ent, x: number, y: number) => { e.cx = x; e.cy = y; e.sprite.setPosition(cx(x), cy(y)); };

  // ---------- tween / timer plumbing (everything tracked so destroy/skip leave nothing behind) ----------
  function tweenP(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise<void>((res) => {
      if (destroyed) { res(); return; }
      const item: Live = { stop: () => { live.delete(item); tw.stop(); res(); } };
      const tw = scene.tweens.add({ ...cfg, duration: (cfg.duration as number) / speed, onComplete: () => { live.delete(item); res(); } });
      live.add(item);
    });
  }
  function wait(ms: number): Promise<void> {
    return new Promise<void>((res) => {
      if (destroyed) { res(); return; }
      const item: Live = { stop: () => { live.delete(item); t.remove(false); res(); } };
      const t = scene.time.delayedCall(ms / speed, () => { live.delete(item); res(); });
      live.add(item);
    });
  }
  const shake = (intensity: number, ms: number) => (opts.onShake ?? ((i, m) => scene.cameras.main.shake(m, i)))(intensity, ms);
  function flash(s: Phaser.GameObjects.Sprite, color: number, ms: number) {
    s.setTint(color).setTintMode(Phaser.TintModes.FILL);
    void wait(ms).then(() => { if (!destroyed && s.active) s.clearTint().setTintMode(Phaser.TintModes.MULTIPLY); });
  }

  // ---------- pooled juice ----------
  function releaseFx(s: Phaser.GameObjects.Sprite) { s.anims.stop(); s.setVisible(false); fxActive.delete(s); fxFree.push(s); }
  function fx(asset: string, x: number, y: number, o: { dx?: number; dy?: number; ms?: number; s0?: number; s1?: number; a0?: number; tint?: number; add?: boolean; anim?: string; frame?: number } = {}) {
    if (destroyed) return;
    const entry = entryFor(asset);
    let s = fxFree.pop();
    if (!s) { s = mk(entry, 0, 0, fxLayer); }
    s.setTexture(entry.texture, o.frame ?? entry.frame).setPosition(x, y).setVisible(true).setAlpha(o.a0 ?? 1).setScale(unit * (o.s0 ?? 1)).setAngle(0).setBlendMode(o.add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    if (o.tint !== undefined) s.setTint(o.tint); else s.clearTint();
    if (o.anim && animOk(o.anim)) s.play(o.anim);
    fxActive.add(s);
    const sp = s;
    void tweenP({ targets: sp, x: x + (o.dx ?? 0), y: y + (o.dy ?? 0), alpha: 0, scale: unit * (o.s1 ?? o.s0 ?? 1), duration: o.ms ?? 400, ease: 'Sine.easeOut' }).then(() => { if (!destroyed && fxActive.has(sp)) releaseFx(sp); });
  }
  let burstN = 0;
  function embers(x: number, y: number, n: number, dist: number, tintColor?: number) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (burstN++ % 7) * 0.9;
      fx('ember', x, y, { dx: Math.cos(a) * dist, dy: Math.sin(a) * dist - 3, ms: 380 + (i % 3) * 70, s0: 0.9, s1: 0.2, tint: tintColor, add: true });
    }
  }
  const puff = (x: number, y: number, tintColor?: number) => fx('smoke', x, y, { dy: -cell * 0.5, ms: 520, s0: 0.7, s1: 1.4, a0: 0.8, tint: tintColor, anim: animKey('smoke', 'puff') });

  // ---------- static sync ----------
  function topEntry(id: string) { return entryFor(id, assetOf(id)); }
  function makeTop(id: string, x: number, y: number): Phaser.GameObjects.Sprite | undefined {
    if (id === 'floor') return undefined;
    const entry = topEntry(id);
    const s = mk(entry, cx(x), cy(y), topLayer);
    const a = loopAnim(assetOf(id), entry); if (a) s.play(a);
    const isWall = id === 'wall' && dressing;
    if (isWall) s.setFrame(WALL_FRAMES[hash(x, y) % WALL_FRAMES.length]);
    s.setTint(isWall ? mulTint(tint, wallTint) : tint);
    return s;
  }
  const floorFrame = (x: number, y: number) => {
    const h = hash(x, y, 3);
    return dressing && h % 17 === 0 ? FLOOR_CRACKS[(h >>> 5) % 3] : floorFrames[h % floorFrames.length];
  };
  const isWallId = (sc: GridScene, x: number, y: number) => x < 0 || y < 0 || x >= sc.w || y >= sc.h || sc.terrain[y][x] === 'wall';
  function buildTerrain(sc: GridScene) {
    for (const r of terr.values()) { r.floor.destroy(); r.top?.destroy(); }
    for (const d of decor) d.destroy();
    decor = []; glows.length = 0;
    terr.clear(); terrainView.clear();
    const W = sc.w * cell, H = sc.h * cell;
    if (dressing) {
      decor.push(scene.add.rectangle(W / 2 + 3, H / 2 + 4, W, H, 0x000000, 0.5));
      backLayer.add(decor[decor.length - 1] as Phaser.GameObjects.Rectangle);
    }
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) {
      const k = `${x},${y}`;
      const floor = mk(entryFor('floor'), cx(x), cy(y), floorLayer);
      if (dressing) floor.setFrame(floorFrame(x, y)).setTint(mulTint(tint, (x + y) % 2 === 0 ? 0xffffff : 0xe8e0dc));
      else floor.setTint(tint);
      const id = sc.terrain[y][x];
      const top = makeTop(id, x, y);
      terr.set(k, { floor, top, id });
      if (top) terrainView.set(k, top);
      if (!dressing) continue;
      if (!isWallId(sc, x, y) && isWallId(sc, x, y - 1)) { // soft ambient shadow under a north wall
        const sh = scene.add.rectangle(cx(x), y * cell + cell * 0.22, cell, cell * 0.44, 0x000000, 0.3);
        decorLayer.add(sh); decor.push(sh);
      }
      if (id === 'wall' && !isWallId(sc, x, y + 1) && y + 1 < sc.h) { // banners and torches on south-facing walls
        const ht = hash(x, y, 5) % 6, hb = hash(x, y, 9) % 9;
        if (ht !== 0 && hb === 0) { const b = mk(entryFor('banner'), cx(x), cy(y), propLayer); b.setTint(mulTint(tint, wallTint)); decor.push(b); }
        else if (ht === 0) {
          const t = mk(entryFor('torch'), cx(x), cy(y), propLayer); const a = loopAnim('torch', entryFor('torch')); if (a) t.play(a);
          const g = scene.add.ellipse(cx(x), cy(y + 1) - 2, cell * 3.2, cell * 3.2, torchTint === 0xffffff ? 0xffa850 : torchTint, 0.2).setBlendMode(Phaser.BlendModes.ADD);
          propLayer.add(g); decor.push(t, g); glows.push(g);
        }
      }
    }
    if (dressing) { // room frame
      const fr = scene.add.rectangle(W / 2, H / 2, W + 2, H + 2).setStrokeStyle(2, 0x1a0d08, 1).setFillStyle();
      const fr2 = scene.add.rectangle(W / 2, H / 2, W + 6, H + 6).setStrokeStyle(1, 0x7a5418, 0.85).setFillStyle();
      propLayer.add(fr); propLayer.add(fr2); decor.push(fr, fr2);
    }
    dims = { w: sc.w, h: sc.h };
    size.width = sc.w * cell; size.height = sc.h * cell;
  }
  function syncTerrain(sc: GridScene) {
    if (dims.w !== sc.w || dims.h !== sc.h) { buildTerrain(sc); return; }
    for (let y = 0; y < sc.h; y++) for (let x = 0; x < sc.w; x++) {
      const k = `${x},${y}`, r = terr.get(k)!, id = sc.terrain[y][x];
      if (r.id === id && r.top?.active !== false) { r.top?.setAlpha(1); continue; }
      r.top?.destroy(); r.top = makeTop(id, x, y); r.id = id;
      if (r.top) terrainView.set(k, r.top); else terrainView.delete(k);
    }
  }
  const goalEntry = () => skinTable[opts.goalAsset ?? 'exit'] ?? defaultSkin.grid.exit;
  const goal = mk(goalEntry(), 0, 0, goalLayer);
  { const a = loopAnim('exit', goalEntry()); if (a) goal.play(a); }
  const glow = scene.add.ellipse(0, 0, cell * 1.5, cell * 1.5, 0xffc860, 0.2).setBlendMode(Phaser.BlendModes.ADD);
  goalLayer.add(glow);
  function syncBeams(sc: GridScene) {
    for (const b of beams) b.destroy();
    const entry = entryFor('beam');
    const a = animKey('beam', 'idle');
    beams = sc.beams.map((b) => {
      const s = mk(entry, cx(b.x), cy(b.y), beamLayer).setAngle(DIR_ANGLE[b.dir]).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
      if (animOk(a)) s.play(a);
      return s;
    });
  }
  function stopIdle() { idle?.stop(); idle = undefined; }
  function startIdle() {
    stopIdle();
    const p = ents.get('p');
    if (!p || current.status === 'dead' || destroyed) return;
    idle = scene.tweens.add({ targets: p.sprite, scaleY: p.base * 0.93, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  function renderNow(sc: GridScene) {
    if (destroyed) return;
    stopIdle();
    current = sc;
    syncTerrain(sc);
    goal.setPosition(cx(sc.goal.x), cy(sc.goal.y)); glow.setPosition(cx(sc.goal.x), cy(sc.goal.y));
    const seen = new Set<string>();
    for (const o of sc.objects) {
      const key = `o${o.id}`; seen.add(key);
      let e = ents.get(key);
      if (!e || e.comp !== o.c) { if (e) dropEnt(key); e?.sprite.destroy(); e = addEnt(key, o.id, o.c, assetOf(o.c), entryFor(o.c, assetOf(o.c)), objLayer); }
      place(e, o.x, o.y); dress(e, o, sc); dressExtras(e, o);
    }
    for (const [k, e] of [...ents]) if (k !== 'p' && !seen.has(k)) { dropEnt(k); e.sprite.destroy(); ents.delete(k); sprites.delete(k); }
    let p = ents.get('p');
    if (!p) { const asset = opts.playerAsset ?? 'hero'; p = addEnt('p', 0, 'player', asset, entryFor(asset), heroLayer); }
    place(p, sc.player.x, sc.player.y); dress(p, undefined, sc); dressExtras(p, undefined);
    p.sprite.setVisible(sc.status !== 'dead');
    syncBeams(sc);
    startIdle();
  }
  function cancel() {
    run++;
    for (const l of [...live]) l.stop();
    live.clear();
    for (const s of [...fxActive]) releaseFx(s);
    if (active) { const n = active.next; active = null; renderNow(n); }
  }

  // ---------- animation ----------
  const emit = (e: GridEvent) => { for (const cb of [...listeners]) cb(e); };
  const at = (x: number, y: number, nextIds: Set<string>) => [...ents.values()].filter((e) => e.key !== 'p' && e.cx === x && e.cy === y && !nextIds.has(e.key));

  async function runPath(p: MovePath, tok: number) {
    const e = ents.get(p.key); if (!e) return;
    const n = p.points.length - 1, ms = stepMs(n), isHero = p.key === 'p';
    for (let i = 1; i <= n && tok === run; i++) {
      const a = p.points[i - 1], b = p.points[i], s = e.sprite;
      if (p.jumps[i - 1]) {
        embers(cx(a.x), cy(a.y), 5, cell * 0.6, 0xc080ff);
        await tweenP({ targets: s, alpha: 0, scale: e.base * 0.2, duration: 100 });
        if (tok !== run) return;
        place(e, b.x, b.y); embers(cx(b.x), cy(b.y), 5, cell * 0.6, 0xc080ff);
        await tweenP({ targets: s, alpha: 1, scale: e.base, duration: 100 });
        continue;
      }
      if (b.x !== a.x && isHero) s.setFlipX(b.x < a.x);
      const t = { v: 0 }, ax = cx(a.x), ay = cy(a.y), bx = cx(b.x), by = cy(b.y), hop = isHero ? cell * 0.22 : 0;
      await tweenP({ targets: t, v: 1, duration: ms, ease: hop ? 'Sine.easeInOut' : 'Linear', onUpdate: () => { s.setPosition(ax + (bx - ax) * t.v, ay + (by - ay) * t.v - Math.sin(Math.PI * t.v) * hop); } });
      if (tok !== run) return;
      e.cx = b.x; e.cy = b.y;
    }
    if (isHero && tok === run) void tweenP({ targets: e.sprite, scaleY: e.base * 0.85, scaleX: e.base * 1.08, duration: 50, yoyo: true });
  }
  async function moveBeat(b: Beat, tok: number) {
    const jobs: Promise<void>[] = movePaths(b.events).map((p) => runPath(p, tok));
    for (const e of b.events) {
      if (e.type === 'blocked') {
        const h = ents.get('p'), d = DIRS[e.dir as Dir];
        if (h && d) jobs.push(tweenP({ targets: h.sprite, x: h.sprite.x + d.dx * cell * 0.18, y: h.sprite.y + d.dy * cell * 0.18, duration: 60, yoyo: true }));
      } else if (e.type === 'pushed') {
        puff(cx((e.from as Cell).x), cy((e.from as Cell).y));
      } else if (e.type === 'launched') {
        const s = [...ents.values()].find((q) => q.key !== 'p' && q.cx === e.x && q.cy === e.y && q.entry.anims?.launch);
        const k = s && animKey(s.asset, 'launch');
        if (s && k && animOk(k)) s.sprite.play(k);
      }
    }
    await Promise.all(jobs);
  }

  function swapTerrain(x: number, y: number, to: string) {
    const r = terr.get(`${x},${y}`); if (!r || r.id === to) return;
    const old = r.top, fresh = makeTop(to, x, y);
    if (fresh) { fresh.setAlpha(0); void tweenP({ targets: fresh, alpha: 1, duration: 200 }); terrainView.set(`${x},${y}`, fresh); } else terrainView.delete(`${x},${y}`);
    if (old) void tweenP({ targets: old, alpha: 0, duration: 200 }).then(() => old.destroy());
    r.top = fresh; r.id = to;
  }
  async function reactBeat(b: Beat, next: GridScene, nextIds: Set<string>, objs: Map<number, GridObject>) {
    const jobs: Promise<void>[] = [];
    for (const e of b.events) {
      const px = cx(e.x), py = cy(e.y);
      switch (e.type) {
        case 'transformed': {
          const to = String(e.to), tags = registry.get(to)?.tags ?? [];
          swapTerrain(e.x, e.y, to);
          if (tags.includes('fire')) { embers(px, py, 7, cell * 0.7); } else puff(px, py, tags.includes('cold') ? 0xbfe8ff : 0xffffff);
          break;
        }
        case 'burned':
          for (const g of at(e.x, e.y, nextIds)) { flash(g.sprite, 0xff8030, 120); embers(px, py, 6, cell * 0.6); puff(px, py, 0x555555); jobs.push(tweenP({ targets: g.sprite, alpha: 0, scale: g.base * 1.25, duration: 240 })); }
          break;
        case 'filled':
          for (const g of at(e.x, e.y, nextIds)) jobs.push(tweenP({ targets: g.sprite, alpha: 0, scale: 0, y: g.sprite.y + 3, duration: 260, ease: 'Quad.easeIn' }));
          puff(px, py, 0xbfe8ff); embers(px, py, 4, cell * 0.5, 0x80c8ff);
          swapTerrain(e.x, e.y, next.terrain[e.y][e.x]);
          break;
        case 'collected':
          for (const g of at(e.x, e.y, nextIds)) jobs.push(tweenP({ targets: g.sprite, y: g.sprite.y - cell * 0.6, alpha: 0, scale: g.base * 1.6, duration: 260, ease: 'Sine.easeOut' }));
          embers(px, py, 6, cell * 0.7, 0xffe070);
          break;
        case 'plate_pressed': case 'plate_released': case 'door_opened': case 'door_closed': {
          const g = [...ents.values()].find((q) => q.key !== 'p' && q.cx === e.x && q.cy === e.y && objs.get(q.id) && ('open' in objs.get(q.id)!.props || 'pressed' in objs.get(q.id)!.props));
          if (g) { g.sprite.setFrame(stateFrame(g.entry, objs.get(g.id), next)); jobs.push(tweenP({ targets: g.sprite, scaleX: g.base * 0.8, scaleY: g.base * 1.1, duration: 70, yoyo: true })); }
          break;
        }
        default: break;
      }
    }
    await Promise.all(jobs);
    await wait(80);
  }
  async function blastBeat(b: Beat, next: GridScene, nextIds: Set<string>, tok: number) {
    let n = -1;
    const jobs: Promise<void>[] = [];
    for (const e of b.events) {
      if (e.type === 'exploded') n++;
      const delay = blastDelay(Math.max(0, n));
      jobs.push((async () => {
        await wait(delay);
        if (tok !== run) return;
        const px = cx(e.x), py = cy(e.y);
        if (e.type === 'exploded') {
          const r = Number(e.radius ?? 1);
          for (const g of at(e.x, e.y, nextIds)) g.sprite.setVisible(false);
          fx('explosion', px, py, { ms: 440, s0: 2 * r + 1, s1: 2 * r + 1.4, add: true, anim: animKey('explosion', 'burst') });
          embers(px, py, 10, cell * (r + 0.6)); puff(px, py, 0x444444);
          shake(0.004 + 0.002 * r, 200);
        } else if (e.type === 'shattered') {
          if (e.comp) for (const g of at(e.x, e.y, nextIds)) jobs.push(tweenP({ targets: g.sprite, alpha: 0, scale: g.base * 0.5, duration: 200 }));
          else swapTerrain(e.x, e.y, next.terrain[e.y][e.x]);
          embers(px, py, 4, cell * 0.5, 0xc8b8a0);
        }
        await wait(320);
      })());
    }
    await Promise.all(jobs);
  }
  async function endBeat(b: Beat, tok: number) {
    const h = ents.get('p'); if (!h) return;
    for (const e of b.events) {
      if (e.type === 'died') {
        flash(h.sprite, 0xff4030, 140); shake(0.006, 240); embers(cx(e.x), cy(e.y), 8, cell * 0.8, 0xff6030);
        await tweenP({ targets: h.sprite, angle: 360, scale: 0, alpha: 0, duration: 420, ease: 'Quad.easeIn' });
      } else if (e.type === 'won') {
        embers(cx(e.x), cy(e.y), 10, cell, 0xffe070);
        for (let i = 0; i < 2 && tok === run; i++) await tweenP({ targets: h.sprite, y: h.sprite.y - cell * 0.4, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
      }
    }
  }

  const view: GridView = {
    container: root, sprites, terrain: terrainView, goal, size,
    get playing() { return active !== null; },
    render(sc) { cancel(); renderNow(sc); },
    skip() { cancel(); },
    async play(events, next) {
      if (destroyed) return;
      cancel();
      stopIdle();
      const tok = run, nextIds = new Set(next.objects.map((o) => `o${o.id}`)), objs = new Map(next.objects.map((o) => [o.id, o]));
      active = { next };
      for (const beat of planBeats(events)) {
        if (tok !== run || destroyed) return;
        beat.events.forEach(emit);
        if (beat.phase === 'move') await moveBeat(beat, tok);
        else if (beat.phase === 'react') await reactBeat(beat, next, nextIds, objs);
        else if (beat.phase === 'blast') await blastBeat(beat, next, nextIds, tok);
        else await endBeat(beat, tok);
      }
      if (tok !== run || destroyed) return;
      active = null;
      renderNow(next);
    },
    onEvent(cb) { listeners.add(cb); return () => { listeners.delete(cb); }; },
    setTheme(t) {
      tint = t.tint; wallTint = t.wallTint ?? 0xffffff; torchTint = t.torchTint ?? 0xffffff; floorFrames = t.floor ?? FLOOR_FRAMES;
      cancel(); dims = { w: -1, h: -1 }; renderNow(current);
    },
    setTint(c) { tint = c; for (const r of terr.values()) { r.floor.setTint(c); r.top?.setTint(c); } },
    destroy() {
      if (destroyed) return;
      scene.events.off('shutdown', view.destroy);
      for (const l of [...live]) l.stop();
      destroyed = true;
      live.clear(); listeners.clear(); fxActive.clear(); fxFree.length = 0;
      stopIdle(); glowTween.stop(); flickerTween.stop(); scene.events.off('postupdate', syncShadows);
      for (const t of bobs.values()) t.stop();
      bobs.clear(); shadows.clear(); glows.length = 0;
      root.destroy(true);
      sprites.clear(); ents.clear(); terr.clear(); terrainView.clear(); beams = [];
    },
  };
  const syncShadows = () => {
    for (const [k, sh] of shadows) {
      const e = ents.get(k);
      if (!e || !e.sprite.active) continue;
      sh.setPosition(e.sprite.x, e.sprite.y + cell * 0.36).setVisible(e.sprite.visible).setAlpha(Math.min(1, e.sprite.alpha) * 0.9);
    }
  };
  scene.events.on('postupdate', syncShadows);
  const flickerTween = scene.tweens.add({ targets: flick, a: 0.55, duration: 130, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', onUpdate: () => { glows.forEach((g, i) => g.setAlpha(0.14 + 0.1 * (i % 2 ? flick.a : 1.55 - flick.a))); } });
  const glowTween = scene.tweens.add({ targets: glow, alpha: 0.12, scale: 1.25, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  scene.events.once('shutdown', view.destroy);
  renderNow(gridScene);
  return view;
}

export { highlightSprites, type HighlightOptions } from './highlight.js';
