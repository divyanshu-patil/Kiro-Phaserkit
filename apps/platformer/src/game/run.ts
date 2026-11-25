// One playthrough of one level, built inside a plain Phaser scene with the PhaserKit runtime. Owns every game object it
// creates and tears them all down in destroy(). Fixed-step simulation runs on Arcade's WORLD_STEP (60 Hz, refresh-rate independent).
import * as Phaser from 'phaser';
import {
  bindRuntimeAudio, createFx, createGlow, createNightBackdrop, createPlatformerRuntime, ensureCanvasTexture, highlightSprites,
  type Handle, type PlatformerRuntime,
} from 'phaserkit/platformer';
import type { ComponentRegistry } from 'phaserkit/components';
import type { AudioController } from 'phaserkit/audio';
import { DASH_AUDIO_MAP } from './audio.js';
import type { DashBridge, DashSnapshot } from './bridge.js';
import { PHYSICS, type MoveInput } from './physics.js';
import { createPlayer } from './player.js';
import { createFoes, type Foe } from './foes.js';
import type { DashInput } from './input.js';
import { listObjects, SOLID_CHARS, TILE as T, type LevelV2 } from '../levelFormat.js';
import {
  BOSS_MUSIC, CHECKPOINT_INTRO, GROUND, GROUND_FRAMES, MOVER_INTRO, MOVER_FRAME, NIGHT_TINT, ONE_WAY, PLANK_FRAMES, PROJECTILE, PROPS, SKIN_OVERRIDES, TAG_GLOW, TERRAIN_LEGEND, WORLD_MUSIC,
} from '../skin.js';

const MAX_HEARTS = 3;
const RESPAWN_MS = 420;
const FUSE_MS = 1100;
const NO_INPUT: MoveInput = { left: false, right: false, jumpPressed: false, jumpHeld: false };

export interface RunDeps {
  scene: Phaser.Scene; level: LevelV2; index: number; registry: ComponentRegistry;
  bridge?: DashBridge; audio?: AudioController; input: DashInput; fixedDeltaHook?: boolean;
}
export interface Run {
  /** Called every render frame (visuals only). */
  frame(timeMs: number, dtMs: number): void;
  setPaused(paused: boolean): void;
  /** Level tour: pulse rings around components (by id), enemies (by kind), checkpoints and moving platforms. */
  highlight(ids: readonly string[]): void;
  readonly status: DashSnapshot['status'];
  /** Test/debug access. */
  debug: { rt: PlatformerRuntime; foes: readonly Foe[]; movers: readonly Phaser.GameObjects.TileSprite[]; teleport(cx: number, cy: number): void; state(): Record<string, unknown>; snapshot(): unknown; restore(snap: unknown): void };
  destroy(): void;
}

export function createRun(deps: RunDeps): Run {
  const { scene, level: lv, index, registry, bridge, audio, input } = deps;
  const W = lv.tiles[0]!.length, H = lv.tiles.length;
  const cam = scene.cameras.main;
  const cleanups: (() => void)[] = [];
  const own = <O extends { destroy(): void }>(o: O): O => { cleanups.push(() => o.destroy()); return o; };
  const signal = (type: string, comp?: string) => { audio?.event(type, comp); };
  const isBoss = lv.enemies.some((e) => e.kind === 'gravedigger');

  // ---- state (authoritative gameplay state lives here, not in React) ----
  let status: DashSnapshot['status'] = 'playing';
  let hearts = MAX_HEARTS, souls = 0, deaths = 0, elapsedMs = 0, simMs = 0, lastSecond = 0;
  let bossHp: number | undefined = isBoss ? 3 : undefined;
  let cp = { ...lv.spawn };
  let paused = false, destroyed = false;
  const objs = listObjects(lv);
  const soulsTotal = objs.filter((o) => registry.get(o.c)?.tags.includes('collectible')).length;

  const publish = () => bridge?.publish({
    levelIndex: index, levelId: lv.id, levelName: lv.name, worldName: lv.world.name, status, hearts, maxHearts: MAX_HEARTS,
    souls, soulsTotal, deaths, elapsedSeconds: Math.floor(elapsedMs / 1000), parSeconds: lv.meta.parSeconds, hint: lv.hint,
    ...(bossHp !== undefined ? { boss: { hp: bossHp, max: 3 } } : {}),
  });

  // ---- physics world + runtime ----
  const world = scene.physics.world;
  world.setBounds(0, -400, W * T, H * T + 800);
  world.setBoundsCollision(true, true, false, false);
  const rt = createPlatformerRuntime(scene, { registry, skin: SKIN_OVERRIDES, tileSize: T, gravityY: PHYSICS.gravity, hurtCooldownMs: PHYSICS.iFramesMs, fieldUnit: 48 });
  cleanups.push(() => rt.destroy());
  const fx = own(createFx(scene));
  const colliders: Phaser.Physics.Arcade.Collider[] = [];
  cleanups.push(() => colliders.forEach((c) => c.destroy()));
  const addCollider = (a: Phaser.Types.Physics.Arcade.ArcadeColliderType, b: Phaser.Types.Physics.Arcade.ArcadeColliderType) => { colliders.push(scene.physics.add.collider(a, b)); };

  // ---- backdrop ----
  own(createNightBackdrop(scene, { sky: lv.world.id === 3 ? [0x1a0b1e, 0x4a1f3d] : lv.world.id === 2 ? [0x071a2e, 0x1b4a63] : lv.world.id === 4 ? [0x0b0820, 0x3a2a6e] : [0x0b0d24, 0x2b2a5c] }));

  // ---- night mood: scene-level dark wash (screen-space) under the glows, so sprites keep their kit colours ----
  const dusk = own(scene.add.rectangle(0, 0, 10, 10, 0x0a0a30, 0.3).setOrigin(0.5).setScrollFactor(0).setDepth(25));
  const fitDusk = () => dusk.setPosition(cam.width / 2, cam.height / 2).setSize(cam.width / cam.zoom + 8, cam.height / cam.zoom + 8);
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, fitDusk);
  cleanups.push(() => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, fitDusk));

  // ---- terrain (shared components via the runtime) ----
  const tileHandles = rt.addTiles(lv.tiles, TERRAIN_LEGEND);
  const cellOf = (h: Handle) => `${Math.floor(h.sprite.x / T)},${Math.floor(h.sprite.y / T)}`;
  const byCell = new Map(tileHandles.map((h) => [cellOf(h), h]));
  const tileAt = (x: number, y: number) => (y < 0 || x < 0 || x >= W ? '#' : lv.tiles[y]?.[x] ?? '.');
  const isGround = (x: number, y: number) => tileAt(x, y) === GROUND;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tileAt(x, y) !== GROUND) continue;
    const spr = byCell.get(`${x},${y}`)?.sprite; if (!spr || spr.texture.key !== 'kit-platformer') continue;
    const l = isGround(x - 1, y), r = isGround(x + 1, y), edge = l && r ? 2 : l ? 3 : r ? 1 : 0;
    spr.setFrame(!isGround(x, y - 1) ? GROUND_FRAMES.top[edge]! : GROUND_FRAMES.body[(y % 2) * 2 + (x % 2)]!);
  }
  // one-way planks (game-specific terrain)
  const planks: Phaser.GameObjects.Zone[] = [];
  cleanups.push(() => planks.forEach((z) => z.destroy()));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (tileAt(x, y) !== ONE_WAY) continue;
    const l = tileAt(x - 1, y) === ONE_WAY, r = tileAt(x + 1, y) === ONE_WAY;
    own(scene.add.image(x * T, y * T, 'kit-platformer', l && r ? PLANK_FRAMES.mid : l ? PLANK_FRAMES.right : PLANK_FRAMES.left).setOrigin(0, 0).setDepth(1).setTint(NIGHT_TINT));
    const z = scene.add.zone(x * T + T / 2, y * T + 3, T, 6); // exact top-aligned collision strip (an image body would re-centre)
    scene.physics.add.existing(z, true);
    const zb = z.body as Phaser.Physics.Arcade.StaticBody;
    zb.checkCollision.down = false; zb.checkCollision.left = false; zb.checkCollision.right = false;
    planks.push(z);
  }
  // invisible floor under pools that reach the bottom of the map (water is safe; the void is not)
  const floors: Phaser.GameObjects.Zone[] = [];
  for (let x = 0, x0 = -1; x <= W; x++) {
    const wet = x < W && tileAt(x, H - 1) === 'W';
    if (wet && x0 < 0) x0 = x;
    if (!wet && x0 >= 0) { const z = scene.add.zone(((x0 + x) / 2) * T, H * T + 4, (x - x0) * T, 8); scene.physics.add.existing(z, true); floors.push(z); x0 = -1; }
  }
  cleanups.push(() => floors.forEach((z) => z.destroy()));
  const wallAt = (px: number, py: number) => SOLID_CHARS.includes(tileAt(Math.floor(px / T), Math.floor(py / T)));
  const solidAt = (px: number, py: number) => { const c = tileAt(Math.floor(px / T), Math.floor(py / T)); return SOLID_CHARS.includes(c) || c === ONE_WAY; };

  // decorations: tombstones on ground tops (deterministic)
  for (let x = 3; x < W - 3; x++) for (let y = 1; y < H; y++) {
    if (!isGround(x, y) || isGround(x, y - 1) || tileAt(x, y - 1) !== '.' || (x * 31 + y * 17) % 9 !== 0) continue;
    if (objs.some((o) => Math.abs(o.x - x) <= 1 && Math.abs(o.y - (y - 1)) <= 1) || [lv.spawn, lv.goal, ...lv.checkpoints].some((c) => Math.abs(c.x - x) <= 2)) continue;
    own(scene.add.image(x * T + T / 2, y * T, 'kit-dungeon', PROPS.tombs[(x + y) % 2]!).setOrigin(0.5, 1).setDepth(-1).setTint(0x7a82b0));
  }

  // ---- objects (shared components, level data) ----
  const objectHandles = rt.addMany(objs);
  for (const h of objectHandles) {
    if (h.props.dir === 'L') h.sprite.setFlipX(true);
    const tags = registry.get(h.comp)?.tags ?? [];
    const glowTag = Object.keys(TAG_GLOW).find((t) => tags.includes(t));
    if (glowTag) { const g = createGlow(scene, { color: TAG_GLOW[glowTag], radius: glowTag === 'collectible' ? 18 : 34, alpha: glowTag === 'collectible' ? 0.4 : 0.45, depth: 6 }); g.setPosition(h.sprite.x, h.sprite.y); cleanups.push(() => g.destroy()); }
  }
  for (const h of tileHandles) {
    if (!(registry.get(h.comp)?.tags ?? []).includes('hot')) continue;
    const g = createGlow(scene, { color: TAG_GLOW.hot, radius: 30, alpha: 0.4, depth: 6 }); g.setPosition(h.sprite.x, h.sprite.y - 4); cleanups.push(() => g.destroy());
  }
  const hot = tileHandles.filter((h) => (registry.get(h.comp)?.tags ?? []).includes('hot'));
  const emberTimer = scene.time.addEvent({ delay: 380, loop: true, callback: () => { for (const h of hot) if (cam.worldView.contains(h.sprite.x, h.sprite.y) && Math.random() < 0.5) fx.burst('ember', h.sprite.x, h.sprite.y - 6); } });
  cleanups.push(() => emberTimer.remove());

  // ---- moving platforms ----
  interface Mover { s: Phaser.GameObjects.TileSprite; body: Phaser.Physics.Arcade.Body; a: Phaser.Math.Vector2; b: Phaser.Math.Vector2; speed: number; dir: 1 | -1 }
  const movers: Mover[] = lv.moving.map((m) => {
    const s = scene.add.tileSprite((m.x + m.w / 2) * T, (m.y + 0.5) * T, m.w * T, T, 'kit-platformer', MOVER_FRAME).setDepth(2).setTint(NIGHT_TINT);
    scene.physics.add.existing(s);
    const body = s.body as Phaser.Physics.Arcade.Body;
    body.setImmovable(true).setAllowGravity(false);
    return { s, body, a: new Phaser.Math.Vector2(s.x, s.y), b: new Phaser.Math.Vector2(s.x + m.dx * T, s.y + m.dy * T), speed: m.speed, dir: 1 };
  });
  cleanups.push(() => movers.forEach((m) => m.s.destroy()));

  // ---- checkpoints + goal ----
  const lamps = lv.checkpoints.map((c) => {
    const x = c.x * T + T / 2, y = (c.y + 1) * T;
    const img = scene.add.image(x, y, PROPS.checkpoint.texture, PROPS.checkpoint.frame).setOrigin(0.5, 1).setDepth(3).setTint(0x4a4f78);
    const glow = createGlow(scene, { color: 0xffc46b, radius: 38, alpha: 0.55, depth: 6 }).setPosition(x, y - 9).setVisible(false);
    cleanups.push(() => { img.destroy(); glow.destroy(); });
    return { c, img, glow, lit: false };
  });
  const gx = lv.goal.x * T + T / 2, gy = (lv.goal.y + 1) * T;
  own(scene.add.image(gx, gy - T * 1.5, PROPS.goalTop.texture, PROPS.goalTop.frame).setDepth(3).setTint(0xcfd8ff));
  own(scene.add.image(gx, gy - T * 0.5, PROPS.goalBottom.texture, PROPS.goalBottom.frame).setDepth(3).setTint(0xcfd8ff));
  const gateGlow = createGlow(scene, { color: 0x8cffd0, radius: 44, alpha: 0.5, depth: 6 }).setPosition(gx, gy - T); cleanups.push(() => gateGlow.destroy());

  // ---- player ----
  const player = createPlayer(scene, lv.spawn.x * T + T / 2, (lv.spawn.y + 1) * T - 1);
  cleanups.push(() => player.destroy());
  rt.setPlayer(player.sprite);
  addCollider(rt.dynamics(), planks);
  addCollider(player.sprite, movers.map((m) => m.s));
  addCollider(rt.dynamics(), floors);
  const lanternTex = ensureCanvasTexture(scene, 'dash-lantern', 5, 8, (c) => { c.fillStyle = '#3b2a1e'; c.fillRect(1, 0, 3, 1); c.fillRect(0, 7, 5, 1); c.fillStyle = '#ffd27a'; c.fillRect(1, 1, 3, 6); c.fillStyle = '#fff4c8'; c.fillRect(2, 2, 1, 3); });
  const lantern = own(scene.add.image(0, 0, lanternTex).setDepth(11));
  const light = createGlow(scene, { color: 0xffb866, radius: 70, alpha: 0.5, depth: 30 }); cleanups.push(() => light.destroy());

  // ---- enemies ----
  const fuses: { h: Handle; t: number; armed: boolean }[] = [];
  const foes = createFoes({
    scene, rt, fx, level: lv, signal,
    solidAt,
    addColliders: (s) => { addCollider(s, rt.solids()); addCollider(s, planks); addCollider(s, movers.map((m) => m.s)); },
    throwBarrel(x, y, vx, vy) {
      const h = rt.add(PROJECTILE, x, y);
      (h.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
      h.props.thrown = true; // lets tools and AI tell a lit projectile from a barrel lying around
      fuses.push({ h, t: 0, armed: false });
    },
    onDefeated: (kind) => { rt.setPower(kind, true); if (kind === 'gravedigger') { bossHp = 0; publish(); } },
    onBossHp: (hp) => { bossHp = hp; publish(); },
    shake: (ms, k) => cam.shake(ms, k),
  });
  cleanups.push(() => foes.destroy());

  // ---- camera ----
  /** Zoom to ~15 tiles tall (or 18 wide on phones); if the view is taller than the level, extend the bounds upward (sky) instead of black. */
  const applyZoom = () => {
    const z = Math.round(Phaser.Math.Clamp(Math.min(scene.scale.height / 250, scene.scale.width / 330), 1, 5) * 8) / 8;
    cam.setZoom(z);
    const pad = scene.scale.width < 768 ? 100 / z : 0; // room under the level for the on-screen touch buttons
    const top = Math.min(0, H * T + pad - scene.scale.height / z);
    cam.setBounds(0, top, W * T, H * T + pad - top);
  };
  applyZoom();
  scene.scale.on(Phaser.Scale.Events.RESIZE, applyZoom);
  cleanups.push(() => scene.scale.off(Phaser.Scale.Events.RESIZE, applyZoom));
  cam.setRoundPixels(true).setBackgroundColor(0x05060f);
  cam.startFollow(player.sprite, true, 0.12, 0.12, 0, 14);
  cam.setDeadzone(26, 20);
  cam.centerOn(player.sprite.x, player.sprite.y - 14);
  cam.fadeIn(350, 0, 0, 0);
  cleanups.push(() => { cam.stopFollow(); cam.setZoom(1); cam.removeBounds(); cam.resetFX(); });

  // ---- audio ----
  if (audio) {
    cleanups.push(bindRuntimeAudio(rt, audio, DASH_AUDIO_MAP));
    audio.playMusic(isBoss ? BOSS_MUSIC : WORLD_MUSIC[lv.world.id] ?? WORLD_MUSIC[1]!, 900);
  }

  // ---- gameplay flow ----
  function damage(cause: string, respawn: boolean, knockX = 0, force = false) {
    if (status !== 'playing' || player.dead) return;
    if (player.iFramesMs > 0 && !force) return;
    hearts -= 1;
    const p = player.sprite;
    fx.burst('hit', p.x, p.y - 8); cam.shake(180, 0.008); cam.flash(120, 255, 70, 70);
    bridge?.emit({ type: 'damaged', hearts: Math.max(0, hearts) });
    if (hearts <= 0) { deaths += 1; bridge?.emit({ type: 'died', cause }); signal('died'); hearts = MAX_HEARTS; startRespawn(); }
    else if (respawn) startRespawn();
    else { signal('hurt'); player.hurt(knockX >= 0 ? PHYSICS.knockback.x : -PHYSICS.knockback.x, PHYSICS.knockback.y); }
    publish();
  }
  function startRespawn() {
    const p = player.sprite;
    player.setDead(true);
    fx.burst('puff', p.x, p.y - 8, { scale: 1.6 });
    scene.time.delayedCall(RESPAWN_MS, () => {
      if (destroyed) return;
      player.place(cp.x * T + T / 2, (cp.y + 1) * T - 1);
      player.setDead(false); player.iFramesMs = 1200;
      fx.burst('sparkle', player.sprite.x, player.sprite.y - 8); cam.flash(160, 255, 244, 200);
      signal('respawned'); publish();
    });
  }
  const offDamage = rt.on('player_damaged', (d) => {
    const cause = String(d.cause);
    const knock = d.knock as { x: number; y: number } | undefined;
    if (cause === 'explosion') damage(cause, false, knock?.x ?? 0);
    else damage(cause, true);
    if (!player.dead && knock) player.hurt(knock.x, knock.y);
  });
  const offExplode = rt.on('exploded', (d) => { fx.burst('explosion', d.x as number, d.y as number, { scale: ((d.radius as number) / 48) * 1.5 }); cam.shake(260, 0.012); });
  const offCollect = rt.on('collected', () => {
    souls += 1; fx.burst('sparkle', player.sprite.x, player.sprite.y - 10); bridge?.emit({ type: 'collected', souls }); publish();
  });
  cleanups.push(offDamage, offExplode, offCollect);

  function win() {
    status = 'won'; player.frozen = true;
    signal('level_complete'); audio?.playMusic(null, 900);
    fx.burst('sparkle', player.sprite.x, player.sprite.y - 10, { scale: 2 });
    scene.tweens.add({ targets: player.sprite, y: player.sprite.y - 12, yoyo: true, duration: 220, repeat: 1 });
    bridge?.emit({ type: 'level_complete', levelIndex: index, seconds: Math.floor(elapsedMs / 1000), deaths, souls });
    publish();
  }

  let pushClock = 0;
  /** Heavy feel: loose bodies stop quickly once you stop pushing (skipped on belts and ice). */
  function brakeCrates() {
    const pb = player.body;
    for (const d of rt.dynamics()) {
      const b = d.body as Phaser.Physics.Arcade.Body | null;
      if (d === player.sprite || !d.active || !b || !(b.blocked.down || b.touching.down) || b.velocity.x === 0) continue;
      const s = rt.surfaceOf(d);
      if (s.belt || (s.drag !== undefined && s.drag < 0.5)) continue;
      if (pb.right + 3 > b.left && pb.left - 3 < b.right && pb.bottom > b.top + 2 && pb.top < b.bottom) continue; // being pushed
      b.velocity.x = Math.abs(b.velocity.x) < 8 ? 0 : b.velocity.x * 0.82;
    }
  }
  function onStep(fixed: number) {
    if (destroyed || paused) return;
    const dtMs = fixed * 1000;
    simMs += dtMs;
    rt.update(simMs, dtMs);
    if (status === 'playing') { elapsedMs += dtMs; const sec = Math.floor(elapsedMs / 1000); if (sec !== lastSecond) { lastSecond = sec; publish(); } }
    const surf = rt.surfaceOf(player.sprite);
    brakeCrates();
    for (const e of player.step(status === 'playing' ? input.read() : NO_INPUT, dtMs, surf, { left: wallAt(player.body.left - 1, player.body.bottom - 3) || wallAt(player.body.left - 1, player.body.top + 3), right: wallAt(player.body.right + 1, player.body.bottom - 3) || wallAt(player.body.right + 1, player.body.top + 3) })) {
      if (e === 'splashed') { fx.burst('splash', player.sprite.x, player.sprite.y - 4); signal('splashed'); } else signal(e);
      if (e === 'jumped') fx.burst('puff', player.sprite.x, player.sprite.y, { scale: 0.7 });
      if (e === 'landed') fx.burst('dust', player.sprite.x, player.sprite.y, { dir: player.state.facing });
      if (e === 'stepped') fx.burst('dust', player.sprite.x, player.sprite.y, { dir: player.state.facing, scale: 0.6 });
    }
    if (status !== 'playing' || player.dead) { foes.step(dtMs, { x: 0, y: 99999, facing: 1 }); return; }

    const pb = player.body, c = pb.center;
    if (pb.top > H * T + 40) damage('fall', true, 0, true);
    for (const l of lamps) if (!l.lit && Math.abs(c.x - (l.c.x * T + T / 2)) < 14 && Math.abs(pb.bottom - (l.c.y + 1) * T) < 26) {
      l.lit = true; cp = { ...l.c }; l.img.clearTint(); l.glow.setVisible(true);
      fx.burst('sparkle', l.img.x, l.img.y - 12); signal('checkpoint'); bridge?.emit({ type: 'checkpoint' }); publish();
    }
    const dyn = rt.dynamics();
    pushClock -= dtMs;
    if (pushClock <= 0 && Math.abs(pb.velocity.x) > 30 && dyn.some((d) => d !== player.sprite && d.active && Math.abs(d.x - c.x) < 22 && Math.abs(d.y - c.y) < 18 && Math.abs((d.body as Phaser.Physics.Arcade.Body).velocity.x) > 12)) { pushClock = 320; signal('pushed'); }

    for (const f of fuses) {
      if (!f.h.sprite.active) continue;
      const b = f.h.body as Phaser.Physics.Arcade.Body;
      if (!f.armed && (b.blocked.down || b.touching.down)) f.armed = true;
      if (f.armed) { f.t += dtMs; f.h.sprite.setTint(Math.floor(f.t / 120) % 2 ? 0xff6a4a : 0xffffff); if (f.t >= FUSE_MS && !f.h.props.ignited) { f.h.props.ignited = true; signal('ignited'); } }
    }
    for (let i = fuses.length - 1; i >= 0; i--) if (!fuses[i]!.h.sprite.active) fuses.splice(i, 1);

    for (const m of movers) {
      let to = m.dir > 0 ? m.b : m.a;
      if (Math.hypot(to.x - m.s.x, to.y - m.s.y) <= m.speed * fixed + 0.01) { m.body.reset(to.x, to.y); m.dir = (-m.dir) as 1 | -1; to = m.dir > 0 ? m.b : m.a; }
      const dx = to.x - m.s.x, dy = to.y - m.s.y, d = Math.hypot(dx, dy) || 1;
      m.body.setVelocity((dx / d) * m.speed, (dy / d) * m.speed);
    }

    foes.step(dtMs, { x: c.x, y: c.y, facing: player.state.facing });
    foes.contact(pb, pb.velocity.y, {
      stomp: (f: Foe) => { signal('stomped'); fx.burst('hit', f.sprite.x, f.sprite.y - 4); player.bounce(input.read().jumpHeld ? -470 : PHYSICS.stompBounce); },
      touch: (f: Foe) => damage('enemy', false, c.x - f.sprite.x),
    });

    if (c.x > gx - T / 2 && c.x < gx + T / 2 && c.y > gy - 2 * T && c.y < gy + 2) win();
  }
  world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, onStep);
  cleanups.push(() => world.off(Phaser.Physics.Arcade.Events.WORLD_STEP, onStep));

  signal('respawned'); // level-start chime
  bridge?.emit({ type: 'level_started', index });
  publish();

  return {
    frame(time, dt) {
      if (destroyed || paused) return;
      player.animate(time, dt);
      foes.frame(time);
      const s = player.sprite;
      light.setPosition(s.x, s.y - 8);
      lantern.setPosition(s.x + (player.state.facing > 0 ? 7 : -7), s.y - 7 + Math.sin(time / 180)).setVisible(!player.dead);
      for (const l of lamps) if (l.lit) l.glow.setAlpha(0.45 + 0.12 * Math.sin(time / 130 + l.c.x));
      gateGlow.setAlpha(0.35 + 0.15 * Math.sin(time / 400));
    },
    setPaused(p) {
      if (destroyed || status === 'won' || p === paused) return;
      paused = p; status = p ? 'paused' : 'playing';
      if (p) { world.pause(); scene.tweens.pauseAll(); scene.anims.pauseAll(); scene.time.paused = true; }
      else { world.resume(); scene.tweens.resumeAll(); scene.anims.resumeAll(); scene.time.paused = false; }
      publish();
    },
    highlight(ids) {
      if (destroyed) return;
      const want = new Set(ids);
      const targets: { getBounds(): Phaser.Geom.Rectangle; active?: boolean }[] = [
        ...rt.handles().filter((h) => want.has(h.comp)).map((h) => h.sprite),
        ...foes.list.filter((f) => want.has(f.kind) && !f.dying).map((f) => f.sprite),
        ...(want.has(CHECKPOINT_INTRO) ? lamps.map((l) => l.img) : []),
        ...(want.has(MOVER_INTRO) ? movers.map((m) => m.s) : []),
      ];
      highlightSprites(scene, targets, { color: 0xffd98a, depth: 40, reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches });
    },
    get status() { return status; },
    debug: {
      rt, foes: foes.list, movers: movers.map((m) => m.s),
      teleport(cx, cy) { player.place(cx * T + T / 2, (cy + 1) * T - 1); cam.centerOn(player.sprite.x, player.sprite.y); },
      /** Exact-enough world snapshot for replay planning: player, loose bodies, movers, enemies, counters. Removed objects are not resurrected. */
      snapshot: () => ({
        p: { x: player.sprite.x, y: player.sprite.y, vx: player.body.velocity.x, vy: player.body.velocity.y, st: { ...player.state }, iF: player.iFramesMs, hs: player.hitStunMs, bl: { ...player.body.blocked }, to: { ...player.body.touching } },
        hearts, souls, deaths, elapsedMs, simMs, lastSecond, cp: { ...cp }, bossHp, status, lit: lamps.map((l) => l.lit),
        dyn: rt.dynamics().filter((d) => d !== player.sprite && d.active).map((d) => ({ d, x: d.x, y: d.y, vx: (d.body as Phaser.Physics.Arcade.Body).velocity.x, vy: (d.body as Phaser.Physics.Arcade.Body).velocity.y, bl: { ...(d.body as Phaser.Physics.Arcade.Body).blocked }, to: { ...(d.body as Phaser.Physics.Arcade.Body).touching } })),
        movers: movers.map((m) => ({ x: m.s.x, y: m.s.y, dir: m.dir })),
        foes: foes.list.map((f) => ({ f, st: { ...f.st, target: f.st.target && { ...f.st.target } }, x: f.sprite.x, y: f.sprite.y, vx: f.body.velocity.x, vy: f.body.velocity.y, res: f.res, flash: f.flash })),
        props: rt.handles().filter((h) => h.sprite.active).map((h) => ({ h, props: { ...h.props }, en: h.body.enable })),
        fuses: fuses.map((f) => ({ f, t: f.t, armed: f.armed })),
      }),
      restore(snap: unknown) {
        const k = snap as ReturnType<Run['debug']['snapshot']> as any; // eslint-disable-line @typescript-eslint/no-explicit-any
        player.setDead(false); player.place(k.p.x, k.p.y); player.body.setVelocity(k.p.vx, k.p.vy); player.state = { ...k.p.st }; player.iFramesMs = k.p.iF; player.hitStunMs = k.p.hs; Object.assign(player.body.blocked, k.p.bl); Object.assign(player.body.touching, k.p.to); // stale contact flags would change the first step's grounded test
        hearts = k.hearts; souls = k.souls; deaths = k.deaths; elapsedMs = k.elapsedMs; simMs = k.simMs; lastSecond = k.lastSecond; cp = { ...k.cp }; bossHp = k.bossHp; status = k.status;
        player.frozen = k.status === 'won'; lamps.forEach((l, i) => { l.lit = k.lit[i]; });
        for (const e of k.dyn) if (e.d.active) { (e.d.body as Phaser.Physics.Arcade.Body).reset(e.x, e.y); (e.d.body as Phaser.Physics.Arcade.Body).setVelocity(e.vx, e.vy); Object.assign((e.d.body as Phaser.Physics.Arcade.Body).blocked, e.bl); Object.assign((e.d.body as Phaser.Physics.Arcade.Body).touching, e.to); }
        movers.forEach((m, i) => { const q = k.movers[i]; m.body.reset(q.x, q.y); m.dir = q.dir; });
        for (const e of k.foes) if (e.f.sprite.active && !e.f.dying) { e.f.st = { ...e.st, target: e.st.target && { ...e.st.target } }; e.f.body.reset(e.x, e.y); e.f.body.setVelocity(e.vx, e.vy); e.f.hits = []; e.f.res = e.res; e.f.flash = e.flash; }
        for (const e of k.props) if (e.h.sprite.active) Object.keys(e.h.props).forEach((n) => { delete e.h.props[n]; }), Object.assign(e.h.props, e.props), (e.h.body.enable = e.en);
        fuses.length = 0; for (const e of k.fuses) { e.f.t = e.t; e.f.armed = e.armed; fuses.push(e.f); }
      },
      state: () => ({ dead: player.dead, frozen: player.frozen, iF: player.iFramesMs, hs: player.hitStunMs, levelIndex: index, x: player.sprite.x, y: player.sprite.y, vx: player.body.velocity.x, vy: player.body.velocity.y, hearts, souls, deaths, status, elapsedMs, cp, bossHp, foes: foes.list.map((f) => ({ kind: f.kind, state: f.st.state, x: f.sprite.x, y: f.sprite.y, alive: f.st.alive, facing: f.st.facing, vx: f.body.velocity.x, bl: f.body.blocked.left || f.body.blocked.right, down: f.body.blocked.down, st: { ...f.st } })) }),
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      scene.time.paused = false; scene.tweens.resumeAll(); scene.anims.resumeAll(); world.resume();
      scene.tweens.killAll();
      for (const c of cleanups.reverse()) { try { c(); } catch { /* keep tearing down */ } }
      scene.time.removeAllEvents();
    },
  };
}
