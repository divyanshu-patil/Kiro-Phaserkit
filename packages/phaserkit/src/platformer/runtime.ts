// Phaser 4 Arcade implementation of the platformer behavior contract (context.ts).
// Works inside an UNMODIFIED user scene: the user owns preload/create/update and the physics config
// (Arcade physics must already be enabled). No scene subclass, no hidden loop (unless autoUpdate:true).
import * as Phaser from 'phaser';
import type { ComponentDef, PlatformerBehavior } from '../components/types.js';
import { createDefaultComponentRegistry } from '../components/default.js';
import type { ComponentRegistry } from '../components/registry.js';
import { animKey, defaultSkin, type SkinEntry } from '../skin/skin-data.js';
import type { PBody, PSurface, PlatformerCtx, PlatformerWorld } from './context.js';
import { BASE_DRAG } from './resolve.js';
import { createEmitter, createPowerChannels, mergeSurface } from './runtime-pure.js';

type ArcadeBody = Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody;
type Sprite = Phaser.Physics.Arcade.Sprite;
export type RuntimeEvent = Record<string, unknown>;

export interface RuntimeOptions {
  registry?: ComponentRegistry;
  /** Per-component (or per-asset) override merged over `defaultSkin.platformer`. */
  skin?: Record<string, Partial<SkinEntry>>;
  /** If given, sets the Arcade world gravity. Otherwise the scene's configured gravity is used. */
  gravityY?: number;
  /** Pixels per tile for addTiles/addMany (default 32). */
  tileSize?: number;
  /** Subscribe to scene.events 'update' so the user need not call rt.update. */
  autoUpdate?: boolean;
  /** Invulnerability window between `player_damaged` events (ms, default 800). */
  hurtCooldownMs?: number;
  /** Pixels per "cell" for behavior params expressed in cells (explosion radius, magnet range, crystal radius). Default 32. */
  fieldUnit?: number;
}

export interface Handle {
  readonly id: number;
  readonly comp: string;
  readonly sprite: Sprite;
  readonly body: ArcadeBody;
  readonly props: Record<string, unknown>;
  remove(): void;
  /** Events emitted by this entity's behaviors (e.g. `launched`, `plate_pressed`). Returns an unsubscribe fn. */
  on(event: string, cb: (data: RuntimeEvent) => void): () => void;
}

export interface LevelObject { c?: string; comp?: string; x: number; y: number; props?: Record<string, unknown> }

export interface PlatformerRuntime {
  add(componentId: string, x: number, y: number, props?: Record<string, unknown>): Handle;
  /** Tile coordinates (x,y are cells, placed at cell centre). */
  addMany(objs: readonly LevelObject[]): Handle[];
  /** ASCII map: each char of `rows` looks up a component id in `legend`; unknown chars (e.g. '.') are skipped. */
  addTiles(rows: readonly string[], legend: Record<string, string>): Handle[];
  setPlayer(sprite: Sprite, opts?: { colliders?: boolean }): void;
  update(time: number, delta: number): void;
  on(type: string, cb: (data: RuntimeEvent) => void): () => void;
  power(channel: string): void;
  /** Keep a channel powered (or not) until changed: for game-level triggers like "boss defeated" (power() lasts one update). */
  setPower(channel: string, on: boolean): void;
  isPowered(channel: string): boolean;
  /** Surface the sprite touched this frame (drag/belt/swim) - for the game's own player controller. */
  surfaceOf(sprite: Phaser.GameObjects.GameObject): PSurface;
  handles(): readonly Handle[];
  /**
   * Register a sprite you own (enemy, projectile, NPC) as a body in the world: behaviors see it (explosions push and
   * damage it as `body_damaged`, crystals `stunned`, plates/hazards ignore it unless tagged). The runtime never
   * destroys or moves the sprite; `handle.remove()` only unregisters it. Default tags: ['actor'].
   */
  addActor(sprite: Sprite, opts?: { comp?: string; tags?: string[]; props?: Record<string, unknown> }): Handle;
  /** Live list of solid static sprites (for your own colliders, e.g. enemies vs terrain). Do not mutate. */
  solids(): Sprite[];
  /** Live list of dynamic sprites (crates, barrels, the player) the runtime collides with terrain. Do not mutate. */
  dynamics(): Sprite[];
  destroy(): void;
}

const LATE = new Set(['gate']); // run after plates/crystals so powered channels are settled this frame
const intersects = (a: ArcadeBody, b: ArcadeBody, pad: number) =>
  a.left - pad < b.right && a.right + pad > b.left && a.top - pad < b.bottom && a.bottom + pad > b.top;

export function createPlatformerRuntime(scene: Phaser.Scene, opts: RuntimeOptions = {}): PlatformerRuntime {
  const registry = opts.registry ?? createDefaultComponentRegistry();
  const world = scene.physics.world;
  if (opts.gravityY !== undefined) world.gravity.y = opts.gravityY;
  const tile = opts.tileSize ?? 32;
  const hurtCooldown = opts.hurtCooldownMs ?? 800;
  const bus = createEmitter<RuntimeEvent>();
  let channels = createPowerChannels();
  const held = new Set<string>();
  let nextId = 1, now = 0, hurtUntil = 0, destroyed = false, dispatching = 0;
  let current: Entity | undefined;
  const entities: Entity[] = [];
  const dyn: Sprite[] = [], terrain: Sprite[] = [];
  const surfaces = new Map<Entity, PSurface>();
  const colliders: Phaser.Physics.Arcade.Collider[] = [
    world.addCollider(dyn, terrain), world.addCollider(dyn, dyn),
  ];
  let player: Entity | undefined;

  interface Beh { kind: string; h: PlatformerBehavior; ctx: PlatformerCtx }

  class Entity implements PBody {
    readonly id: number; readonly comp: string; readonly tags: readonly string[];
    props: Record<string, unknown>; alive = true; behs: Beh[] = [];
    handle!: Handle; baseDrag = BASE_DRAG; swimmingGravity = false; entry?: SkinEntry; external = false; seen = 0;
    constructor(public def: ComponentDef | undefined, public sprite: Sprite, public isStatic: boolean, props: Record<string, unknown>, id: number, meta?: { comp: string; tags: string[] }) {
      this.id = id; this.comp = meta?.comp ?? def?.id ?? 'player'; this.tags = meta?.tags ?? def?.tags ?? ['player']; this.props = props;
    }
    get body() { return this.sprite.body as ArcadeBody; }
    get moves() { return !this.isStatic; }
    get x() { return this.body.center.x; }
    get y() { return this.body.center.y; }
    set x(v: number) { this.moveTo(v, this.y); }
    set y(v: number) { this.moveTo(this.x, v); }
    get vx() { return this.isStatic ? 0 : (this.body as Phaser.Physics.Arcade.Body).velocity.x; }
    get vy() { return this.isStatic ? 0 : (this.body as Phaser.Physics.Arcade.Body).velocity.y; }
    set vx(v: number) { if (!this.isStatic) (this.body as Phaser.Physics.Arcade.Body).velocity.x = v; }
    set vy(v: number) { if (!this.isStatic) (this.body as Phaser.Physics.Arcade.Body).velocity.y = v; }
    size = tile;
    /** Re-derive a static body from the sprite; a 0-size (undecoded) frame is sized in world pixels directly. */
    syncStatic(size: number) {
      this.size = size;
      const sb = this.body as Phaser.Physics.Arcade.StaticBody, sp = this.sprite;
      if (sp.displayWidth > 0) { sb.updateFromGameObject(); return; }
      world.staticTree.remove(sb);
      sb.width = sb.height = size; sb.halfWidth = sb.halfHeight = size / 2;
      sb.position.set(sp.x - size * sp.originX, sp.y - size * sp.originY); sb.center.set(sb.position.x + size / 2, sb.position.y + size / 2);
      world.staticTree.insert(sb);
    }
    moveTo(x: number, y: number) {
      if (this.isStatic) { this.sprite.setPosition(x, y); this.syncStatic(this.size); return; }
      const b = this.body as Phaser.Physics.Arcade.Body, vx = b.velocity.x, vy = b.velocity.y;
      b.reset(x, y); b.setVelocity(vx, vy);
    }
    setVelocity(vx: number, vy: number) { this.vx = vx; this.vy = vy; }
    addVelocity(dx: number, dy: number) { this.vx += dx; this.vy += dy; }
    setSurface(s: PSurface) { surfaces.set(this, mergeSurface(surfaces.get(this), s)); }
    setSolid(solid: boolean) { this.body.enable = solid; }
    teleport(x: number, y: number) { this.moveTo(x, y); }
    remove() { if (this.handle) kill(this); }
  }

  const rectBody = (e: Entity) => e.body;
  const live = () => entities.filter((e) => e.alive && e.body.enable);

  // Per-update spatial hash: overlap queries touch only nearby cells instead of every body (levels have ~1000 tiles).
  let hash: Map<number, Entity[]> | undefined, queryId = 0;
  const cellKey = (cx: number, cy: number) => cx * 100003 + cy;
  function buildHash() {
    hash = new Map();
    for (const e of [...live(), ...(player?.body.enable ? [player] : [])]) {
      const b = e.body;
      for (let cx = Math.floor((b.left - 1) / tile); cx <= Math.floor((b.right + 1) / tile); cx++)
        for (let cy = Math.floor((b.top - 1) / tile); cy <= Math.floor((b.bottom + 1) / tile); cy++) {
          const k = cellKey(cx, cy), l = hash.get(k); if (l) l.push(e); else hash.set(k, [e]);
        }
    }
  }
  function candidates(b: ArcadeBody): Entity[] {
    if (!hash) return [...live(), ...(player?.body.enable ? [player] : [])];
    const out: Entity[] = [], q = ++queryId;
    for (let cx = Math.floor((b.left - 1) / tile); cx <= Math.floor((b.right + 1) / tile); cx++)
      for (let cy = Math.floor((b.top - 1) / tile); cy <= Math.floor((b.bottom + 1) / tile); cy++)
        for (const e of hash.get(cellKey(cx, cy)) ?? []) if (e.seen !== q) { e.seen = q; out.push(e); }
    return out;
  }

  const w: PlatformerWorld = {
    get now() { return now; },
    get player() { return player; },
    bodies: () => (player ? [...entities, player] : entities).filter((e) => e.alive),
    unit: opts.fieldUnit ?? 32,
    overlapping: (b) => (b as Entity).alive ? candidates(rectBody(b as Entity)).filter((o) => o.alive && o !== b && intersects(rectBody(b as Entity), o.body, 1)) : [],
    emit: (type, data = {}) => emit(type, data),
    damagePlayer(amount, knock, cause) {
      if (!player || now < hurtUntil) return;
      hurtUntil = now + hurtCooldown;
      player.setVelocity(knock.x, knock.y);
      emit('player_damaged', { amount, cause, knock });
    },
    damageBody(b, amount, cause) {
      if (typeof b.props.hp === 'number') b.props.hp -= amount;
      emit('body_damaged', { id: b.id, comp: b.comp, amount, cause });
      if (typeof b.props.hp === 'number' && b.props.hp <= 0) b.remove();
    },
    stun(b, ms) { b.props._stunUntil = now + ms; emit('stunned', { id: b.id, comp: b.comp, ms }); },
    breakAt(x, y, r) {
      for (const e of [...entities]) {
        if (!e.alive || !e.isStatic || !e.tags.includes('breakable')) continue;
        if (Math.hypot(e.x - x, e.y - y) > r + tile / 2) continue;
        emit('broken', { id: e.id, comp: e.comp, x: e.x, y: e.y });
        kill(e);
      }
    },
    power: (ch) => channels.power(ch),
    isPowered: (ch) => channels.isPowered(ch) || held.has(ch),
    replace(b, id) {
      const e = b as Entity; const { x, y } = e;
      emit('replaced', { id: e.id, from: e.comp, to: id, x, y });
      kill(e);
      const def = registry.require(id);
      if (def.collision.solid || def.behaviors.length) add(id, x, y);
    },
  };

  function emit(type: string, data: RuntimeEvent) {
    const d = { ...data }; if (d.id === undefined && current) { d.id = current.id; d.comp ??= current.comp; }
    d.type = type;
    onVisual(type, d);
    bus.emit(type, d);
    if (dispatching > 2) return; // events emitted from onEvent handlers: bounded re-entrancy
    dispatching++;
    try { for (const e of [...entities]) for (const b of e.behs) if (e.alive) b.h.onEvent?.(b.ctx, { type, data: d }); } finally { dispatching--; }
  }

  // ---- visuals: skin tables + events drive sprite animation/state ----
  const entryFor = (def: ComponentDef): SkinEntry | undefined => {
    const base = defaultSkin.platformer[def.visual.asset];
    const ov = opts.skin?.[def.id] ?? opts.skin?.[def.visual.asset];
    return base || ov ? ({ ...base, ...ov } as SkinEntry) : undefined;
  };
  function playAnim(e: Entity, name: string, then?: () => void) {
    const key = animKey(e.def?.visual.asset ?? '', name, 'platformer');
    if (!e.def || !scene.anims.exists(key)) return false;
    e.sprite.play(key);
    if (then) e.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, then);
    return true;
  }
  const idle = (e: Entity) => { for (const n of ['idle', 'run']) if (e.entry?.anims?.[n] && playAnim(e, n)) return; if (e.entry && scene.textures.exists(e.entry.texture)) e.sprite.setFrame(e.entry.frame); };
  function setState(e: Entity, state?: string) {
    const f = state !== undefined ? e.entry?.states?.[state] : undefined;
    if (f !== undefined) { e.sprite.anims.stop(); e.sprite.setFrame(f); } else idle(e);
  }
  function onVisual(type: string, d: RuntimeEvent) {
    const e = entities.find((x) => x.id === d.id); if (!e?.alive) return;
    switch (type) {
      case 'launched': if (!playAnim(e, 'launch', () => idle(e))) scene.tweens.add({ targets: e.sprite, scaleY: e.sprite.scaleY * 0.7, yoyo: true, duration: 90 }); break;
      case 'plate_pressed': setState(e, 'down'); break;
      case 'plate_released': setState(e); break;
      case 'door_opened': setState(e, 'open'); scene.tweens.add({ targets: e.sprite, alpha: 0.25, duration: 150 }); break; // slide-away
      case 'door_closed': setState(e); scene.tweens.add({ targets: e.sprite, alpha: 1, duration: 150 }); break;
      case 'teleported': break;
    }
  }

  // ---- entity lifecycle ----
  function kill(e: Entity) {
    if (!e.alive) return;
    e.alive = false;
    for (const b of e.behs) b.h.destroy?.(b.ctx);
    for (const arr of [dyn, terrain]) { const i = arr.indexOf(e.sprite); if (i >= 0) arr.splice(i, 1); }
    const i = entities.indexOf(e); if (i >= 0) entities.splice(i, 1);
    surfaces.delete(e);
    if (e.external) return; // the user's sprite: unregister only
    scene.tweens.killTweensOf(e.sprite);
    e.sprite.destroy();
  }

  function add(id: string, x: number, y: number, given: Record<string, unknown> = {}): Handle {
    if (destroyed) throw new Error('PlatformerRuntime destroyed');
    const def = registry.require(id);
    const entry = entryFor(def);
    const dynamic = !!def.collision.pushable;
    const useTex = entry && scene.textures.exists(entry.texture);
    const tex = useTex ? entry!.texture : '__WHITE';
    const sprite = (dynamic ? scene.physics.add.sprite(x, y, tex, useTex ? entry!.frame : undefined) : scene.physics.add.staticSprite(x, y, tex, useTex ? entry!.frame : undefined));
    const size = tile * (entry?.scale ?? 1);
    // Undecoded/missing texture (0-size frame): keep scale 1 and size the body directly in pixels.
    if (sprite.width > 0 && sprite.height > 0) { sprite.setDisplaySize(size, size); if (dynamic) (sprite.body as ArcadeBody).setSize(sprite.width, sprite.height); }
    else if (dynamic) (sprite.body as ArcadeBody).setSize(size, size);
    if (!useTex) sprite.setTint(def.visual.tint ?? entry?.tint ?? 0x8899aa);
    else if (entry?.tint) sprite.setTint(entry.tint);
    if (entry?.origin) sprite.setOrigin(...entry.origin);
    const props: Record<string, unknown> = {};
    for (const [k, spec] of Object.entries(def.properties ?? {})) if (spec.default !== undefined) props[k] = spec.default;
    Object.assign(props, given);
    const e = new Entity(def, sprite as Sprite, !dynamic, props, nextId++);
    e.entry = entry;
    if (dynamic) {
      const b = sprite.body as Phaser.Physics.Arcade.Body;
      b.setBounce(def.collision.bounce ?? 0); b.mass = def.collision.mass ?? 1;
      e.baseDrag = BASE_DRAG * (def.collision.friction ?? 1); b.setDragX(e.baseDrag);
      dyn.push(sprite as Sprite);
    } else {
      e.syncStatic(size);
      if (def.collision.solid) terrain.push(sprite as Sprite);
    }
    for (const ref of def.behaviors) {
      const h = registry.behavior(ref.kind)?.platformer;
      if (h) e.behs.push({ kind: ref.kind, h, ctx: { self: e, params: registry.params(id, ref.kind), world: w } });
    }
    const unsubs = new Set<() => void>();
    e.handle = {
      id: e.id, comp: id, sprite: e.sprite, get body() { return e.body; }, props,
      remove: () => { unsubs.forEach((u) => u()); kill(e); },
      on: (ev, cb) => { const u = bus.on(ev, (d) => { if (d.id === e.id) cb(d); }); unsubs.add(u); return u; },
    };
    entities.push(e);
    idle(e);
    const prev = current; current = e;
    try { for (const b of e.behs) b.h.create?.(b.ctx); } finally { current = prev; }
    return e.handle;
  }

  function setPlayer(sprite: Sprite, o: { colliders?: boolean } = {}) {
    if (player) { const i = dyn.indexOf(player.sprite); if (i >= 0) dyn.splice(i, 1); }
    player = new Entity(undefined, sprite, false, {}, 0);
    player.handle = undefined as unknown as Handle;
    if (o.colliders !== false) dyn.push(sprite);
  }

  function addActor(sprite: Sprite, o: { comp?: string; tags?: string[]; props?: Record<string, unknown> } = {}): Handle {
    if (destroyed) throw new Error('PlatformerRuntime destroyed');
    const props = o.props ?? {};
    const e = new Entity(undefined, sprite, false, props, nextId++, { comp: o.comp ?? 'actor', tags: o.tags ?? ['actor'] });
    e.external = true;
    const unsubs = new Set<() => void>();
    e.handle = {
      id: e.id, comp: e.comp, sprite, get body() { return e.body; }, props,
      remove: () => { unsubs.forEach((u) => u()); kill(e); },
      on: (ev, cb) => { const u = bus.on(ev, (d) => { if (d.id === e.id) cb(d); }); unsubs.add(u); return u; },
    };
    entities.push(e);
    return e.handle;
  }

  const pos = (o: LevelObject) => ({ id: (o.c ?? o.comp)!, x: o.x * tile + tile / 2, y: o.y * tile + tile / 2 });

  function applySurfaces(dt: number) {
    for (const e of [...entities, ...(player ? [player] : [])]) {
      if (e.isStatic || e === player || e.external) continue; // the game's own controllers read surfaceOf()
      const b = e.body as Phaser.Physics.Arcade.Body, s = surfaces.get(e);
      b.setDragX(e.baseDrag * (s?.drag ?? 1));
      if (s?.belt) b.velocity.x += s.belt * dt;
      if (s?.swim) {
        b.gravity.y = -world.gravity.y * s.swim.buoyancy; e.swimmingGravity = true;
        const damp = Math.max(0, 1 - s.swim.drag * 4 * dt); // ponytail: fixed damping factor, expose if games need tuning
        b.velocity.x *= damp; b.velocity.y *= damp;
      } else if (e.swimmingGravity) { b.gravity.y = 0; e.swimmingGravity = false; }
    }
  }

  function update(time: number, delta: number) {
    if (destroyed) return;
    now = time; const dt = delta / 1000;
    channels = createPowerChannels(); surfaces.clear();
    const snapshot = [...entities];
    buildHash();
    // overlap pass: O(zones x bodies) per frame. ponytail: swap for a spatial hash if levels exceed a few hundred active zones.
    for (const a of snapshot) {
      if (!a.alive || !a.body.enable || !a.behs.some((b) => b.h.onOverlap)) continue;
      for (const o of w.overlapping(a)) {
        if (!a.alive) break;
        current = a;
        for (const b of a.behs) b.h.onOverlap?.(b.ctx, o);
      }
    }
    for (const late of [false, true]) for (const e of snapshot) {
      if (!e.alive) continue;
      current = e;
      for (const b of e.behs) if (LATE.has(b.kind) === late) b.h.update?.(b.ctx, delta);
    }
    current = undefined;
    hash = undefined;
    applySurfaces(dt);
  }

  const onUpdate = (t: number, d: number) => update(t, d);
  if (opts.autoUpdate) scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, destroy);
    for (const e of [...entities]) kill(e);
    colliders.forEach((c) => c.destroy());
    bus.clear(); surfaces.clear(); dyn.length = terrain.length = 0; player = undefined;
  }
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, destroy);

  return {
    add,
    addMany: (objs) => objs.map((o) => { const p = pos(o); return add(p.id, p.x, p.y, o.props); }),
    addTiles(rows, legend) {
      const out: Handle[] = [];
      rows.forEach((row, y) => [...row].forEach((ch, x) => { const id = legend[ch]; if (id) out.push(add(id, x * tile + tile / 2, y * tile + tile / 2)); }));
      return out;
    },
    setPlayer, update,
    on: (t, cb) => bus.on(t, cb),
    power: (ch) => channels.power(ch),
    setPower: (ch, on) => { if (on) held.add(ch); else held.delete(ch); },
    isPowered: (ch) => channels.isPowered(ch) || held.has(ch),
    surfaceOf: (go) => { const e = entities.find((x) => x.sprite === go) ?? (player?.sprite === go ? player : undefined); return (e && surfaces.get(e)) || {}; },
    handles: () => entities.map((e) => e.handle),
    addActor,
    solids: () => terrain,
    dynamics: () => dyn,
    destroy,
  };
}
