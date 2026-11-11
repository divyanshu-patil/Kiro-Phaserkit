// Opt-in presentation helpers for a plain Phaser scene: particle bursts, a parallax night backdrop, a lantern glow and a
// runtime-event -> audio binder. Each is a function taking YOUR scene; none owns a loop, a scene base class or your config.
import * as Phaser from 'phaser';
import type { AudioMap } from '../audio/index.js';
import type { PlatformerRuntime } from './runtime.js';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** Create (once) a small canvas texture drawn by `draw`. Returns the key. Linear filtering is opt-in for soft gradients. */
export function ensureCanvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw, soft = false): string {
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return key;
  try { draw(tex.getContext(), w, h); tex.refresh(); } catch { /* limited canvas (tests/headless): leave the texture blank */ }
  if (soft) tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}

// ---------------------------------------------------------------- particles
export type FxKind = 'dust' | 'puff' | 'ember' | 'splash' | 'sparkle' | 'hit' | 'explosion' | 'smoke';
export interface FxBurstOptions { /** Facing/travel direction; dust trails the opposite way. */ dir?: -1 | 1; scale?: number }
export interface Fx { burst(kind: FxKind, x: number, y: number, o?: FxBurstOptions): void; destroy(): void }

interface Preset { n: number; colors: number[]; speed: [number, number]; angle: [number, number]; life: number; g: number; size: number; fade?: boolean }
const D = Math.PI / 180;
const PRESETS: Record<Exclude<FxKind, 'explosion'>, Preset> = {
  dust: { n: 4, colors: [0xb8bfd8, 0x8d94b8], speed: [20, 50], angle: [-30, 10], life: 320, g: 0, size: 2 },
  puff: { n: 7, colors: [0xc9cfe6, 0x9aa1c4], speed: [25, 60], angle: [-60, 60], life: 340, g: 40, size: 2 },
  ember: { n: 3, colors: [0xffb347, 0xff7a2f, 0xffd98a], speed: [18, 46], angle: [-120, -60], life: 650, g: -30, size: 1.5 },
  splash: { n: 10, colors: [0x7fd0ff, 0xbfe8ff, 0x4aa8e8], speed: [70, 140], angle: [-125, -55], life: 520, g: 420, size: 2 },
  sparkle: { n: 9, colors: [0xfff3a0, 0xffffff, 0xffc94d], speed: [40, 90], angle: [-180, 180], life: 480, g: 0, size: 2, fade: true },
  hit: { n: 8, colors: [0xffffff, 0xff6b6b, 0xffd2d2], speed: [60, 130], angle: [-180, 180], life: 320, g: 200, size: 2 },
  smoke: { n: 5, colors: [0x5d6385, 0x7a80a2], speed: [10, 30], angle: [-110, -70], life: 800, g: -10, size: 3 },
};

/** Particle bursts driven by one scene `update` listener (no per-particle tweens). Depth defaults above gameplay. */
export function createFx(scene: Phaser.Scene, opts: { depth?: number; max?: number } = {}): Fx {
  const key = ensureCanvasTexture(scene, 'kit-px', 4, 4, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 4, 4); });
  const depth = opts.depth ?? 40, max = opts.max ?? 160;
  interface P { s: Phaser.GameObjects.Image; vx: number; vy: number; g: number; t: number; life: number; size: number; fade: boolean }
  const live: P[] = [];
  const rnd = (a: number, b: number) => a + Math.random() * (b - a); // presentation only: never feeds gameplay
  const onUpdate = (_t: number, dt: number) => {
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i]!;
      p.t += dt; const k = p.t / p.life;
      if (k >= 1) { p.s.destroy(); live.splice(i, 1); continue; }
      p.vy += p.g * dt / 1000;
      p.s.x += p.vx * dt / 1000; p.s.y += p.vy * dt / 1000;
      p.s.setAlpha(1 - k * k);
      p.s.setScale(p.size * (p.fade ? 1 - k * 0.6 : 1 + k * 0.5) / 4);
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, onUpdate);

  function emit(p: Preset, x: number, y: number, dir: number, scale: number) {
    for (let i = 0; i < p.n && live.length < max; i++) {
      const a = rnd(p.angle[0], p.angle[1]) * D, sp = rnd(p.speed[0], p.speed[1]) * scale;
      const s = scene.add.image(x, y, key).setTint(p.colors[i % p.colors.length]!).setDepth(depth);
      live.push({ s, vx: Math.cos(a) * sp * (dir || 1) * (p === PRESETS.dust ? -1 : 1), vy: Math.sin(a) * sp, g: p.g, t: 0, life: p.life * rnd(0.7, 1.2), size: p.size * scale, fade: !!p.fade });
    }
  }
  return {
    burst(kind, x, y, o = {}) {
      const scale = o.scale ?? 1;
      if (kind !== 'explosion') { emit(PRESETS[kind], x, y, o.dir ?? 1, scale); return; }
      const key = 'kit:platformer:explosion:burst';
      const boom = scene.add.sprite(x, y, 'kit-elements', 44).setDepth(depth).setScale(3 * scale).setBlendMode(Phaser.BlendModes.ADD);
      if (scene.anims.exists(key)) { boom.play(key); boom.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => boom.destroy()); }
      else scene.tweens.add({ targets: boom, alpha: 0, duration: 400, onComplete: () => boom.destroy() });
      emit({ n: 14, colors: [0xffd166, 0xff8a3d, 0xff5a36, 0xffffff], speed: [90, 210], angle: [-180, 180], life: 650, g: 260, size: 2.5 }, x, y, 1, scale);
      emit(PRESETS.smoke, x, y, 1, scale * 1.4);
    },
    destroy() {
      scene.events.off(Phaser.Scenes.Events.UPDATE, onUpdate);
      live.forEach((p) => p.s.destroy()); live.length = 0;
    },
  };
}

// ---------------------------------------------------------------- lantern glow
export interface GlowOptions { color?: number; radius?: number; alpha?: number; depth?: number; flicker?: boolean }
/** Additive radial glow sprite (follow a player, checkpoint or torch by setting its x/y). */
export function createGlow(scene: Phaser.Scene, o: GlowOptions = {}): Phaser.GameObjects.Image {
  const key = ensureCanvasTexture(scene, 'kit-glow', 128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }, true);
  const base = ((o.radius ?? 48) * 2) / 128;
  const img = scene.add.image(0, 0, key).setTint(o.color ?? 0xffb866).setAlpha(o.alpha ?? 0.5).setScale(base)
    .setBlendMode(Phaser.BlendModes.ADD).setDepth(o.depth ?? 30);
  if (o.flicker !== false) scene.tweens.add({ targets: img, scale: base * 1.08, alpha: (o.alpha ?? 0.5) * 0.85, duration: 260 + Math.random() * 180, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return img;
}

// ---------------------------------------------------------------- night backdrop
export interface BackdropOptions {
  /** Sky gradient, top to bottom. */
  sky?: [number, number];
  /** Multiply tints for the sheet-derived hill strip and the procedural tomb silhouette. */
  hillTint?: number; tombTint?: number;
  stars?: boolean; moon?: boolean;
  /** Drifting ground fog band alpha (0 disables). */
  fog?: number;
  /** First frame of the 4-wide background strip (hills row) and ground row in `kit-bg`; defaults to the "day" set. */
  hillFrames?: number[]; groundFrames?: number[];
  depth?: number;
}
export interface Backdrop { destroy(): void }

/** Chroma-keys the sheet's sky colour so its hills/trees become a transparent silhouette strip, then tints it dark. */
function hillStrip(scene: Phaser.Scene, key: string, hill: number[], ground: number[]): string {
  if (scene.textures.exists(key) || !scene.textures.exists('kit-bg')) return key;
  const tex = scene.textures.get('kit-bg'), src = tex.getSourceImage() as CanvasImageSource, n = hill.length;
  return ensureCanvasTexture(scene, key, 24 * n, 48, (c) => {
    c.imageSmoothingEnabled = false;
    [hill, ground].forEach((row, r) => row.forEach((f, i) => {
      const fr = tex.get(f);
      c.drawImage(src, fr.cutX, fr.cutY, 24, 24, i * 24, r * 24, 24, 24);
    }));
    const img = c.getImageData(0, 0, 24 * n, 48), d = img.data;
    const sr = d[0]!, sg = d[1]!, sb = d[2]!; // top-left pixel is pure sky
    for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i]! - sr) + Math.abs(d[i + 1]! - sg) + Math.abs(d[i + 2]! - sb) < 12) d[i + 3] = 0;
    c.putImageData(img, 0, 0);
  });
}

/** Screen-space parallax backdrop. Call `destroy()` (or let scene shutdown do it). Objects use scrollFactor 0 and follow camera zoom. */
export function createNightBackdrop(scene: Phaser.Scene, o: BackdropOptions = {}): Backdrop {
  const depth = o.depth ?? -100, cam = scene.cameras.main;
  const [top, bottom] = o.sky ?? [0x0b0d24, 0x2b2a5c];
  const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  const sky = ensureCanvasTexture(scene, `kit-sky-${top}-${bottom}`, 4, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, hex(top)); g.addColorStop(1, hex(bottom)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, true);
  const stars = ensureCanvasTexture(scene, 'kit-stars', 192, 128, (c) => {
    let s = 7; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; // deterministic star field
    for (let i = 0; i < 46; i++) { c.fillStyle = r() > 0.8 ? '#fff6c8' : '#c9d2ff'; const sz = r() > 0.85 ? 2 : 1; c.fillRect(Math.floor(r() * 192), Math.floor(r() * 128), sz, sz); }
  });
  const moon = ensureCanvasTexture(scene, 'kit-moon', 96, 96, (c) => {
    const g = c.createRadialGradient(48, 48, 14, 48, 48, 48); g.addColorStop(0, 'rgba(255,244,200,0.55)'); g.addColorStop(1, 'rgba(255,244,200,0)');
    c.fillStyle = g; c.fillRect(0, 0, 96, 96);
    c.fillStyle = '#fff4cf'; c.beginPath(); c.arc(48, 48, 13, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e6d8a8'; c.beginPath(); c.arc(44, 45, 3, 0, Math.PI * 2); c.arc(53, 52, 2, 0, Math.PI * 2); c.fill();
  }, true);
  const tombs = ensureCanvasTexture(scene, 'kit-tombs', 256, 72, (c, w, h) => {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) c.lineTo(x, h - 20 - Math.sin((x / w) * Math.PI * 4) * 5);
    c.lineTo(w, h); c.fill();
    const base = (x: number) => h - 20 - Math.sin((x / w) * Math.PI * 4) * 5;
    for (const x of [22, 54, 118, 150, 204, 232]) { const y = base(x); c.fillRect(x - 5, y - 12, 10, 14); c.fillRect(x - 4, y - 14, 8, 2); }
    for (const x of [38, 98, 176]) { const y = base(x); c.fillRect(x - 1, y - 24, 3, 26); c.fillRect(x - 6, y - 19, 13, 3); }
    c.fillRect(76, base(76) - 36, 3, 38); c.fillRect(70, base(76) - 28, 9, 2); c.fillRect(79, base(76) - 22, 8, 2); c.fillRect(66, base(76) - 18, 6, 2); // dead tree
    c.fillRect(190, base(190) - 30, 22, 32); c.fillRect(194, base(190) - 38, 14, 8); c.clearRect(198, base(190) - 14, 6, 14); // crypt
  });
  const fogTex = ensureCanvasTexture(scene, 'kit-fog', 128, 32, (c, w, h) => {
    for (let i = 0; i < 7; i++) {
      const x = (i * 128) / 7 + 10, g = c.createRadialGradient(x, 20, 0, x, 20, 26); g.addColorStop(0, 'rgba(190,200,255,0.5)'); g.addColorStop(1, 'rgba(190,200,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
  }, true);
  const strip = hillStrip(scene, 'kit-hills', o.hillFrames ?? [8, 9, 10, 11], o.groundFrames ?? [16, 17, 18, 19]);

  const img = (k: string) => scene.add.image(0, 0, k).setScrollFactor(0).setDepth(depth);
  const tile = (k: string, h: number) => scene.add.tileSprite(0, 0, 64, h, k).setScrollFactor(0).setOrigin(0.5, 1);
  const skyI = img(sky).setOrigin(0.5);
  const starT = o.stars === false ? undefined : scene.add.tileSprite(0, 0, 64, 64, stars).setScrollFactor(0).setDepth(depth + 1);
  const moonI = o.moon === false ? undefined : img(moon).setDepth(depth + 2);
  const hills = scene.textures.exists(strip) ? tile(strip, 48).setDepth(depth + 3).setTint(o.hillTint ?? 0x2f3070).setTileScale(2, 2) : undefined;
  const tomb = tile(tombs, 72).setDepth(depth + 4).setTint(o.tombTint ?? 0x14152e);
  const fog = (o.fog ?? 0.22) > 0 ? tile(fogTex, 32).setDepth(depth + 5).setAlpha(o.fog ?? 0.22).setTileScale(3, 2) : undefined;

  const place = (_t = 0, dt = 0) => {
    const z = cam.zoom, w = cam.width / z + 4, h = cam.height / z + 4, cx = cam.width / 2, cy = cam.height / 2, bottom = cy + h / 2 - 2;
    const mx = cam.midPoint.x, my = cam.midPoint.y;
    skyI.setPosition(cx, cy).setDisplaySize(w, h);
    if (starT) { starT.setPosition(cx, cy).setSize(w, h); starT.tilePositionX = mx * 0.03; starT.tilePositionY = my * 0.02; starT.setAlpha(0.75 + 0.25 * Math.sin(scene.time.now / 900)); }
    moonI?.setPosition(cx + w * 0.3, cy - h * 0.3 - (my - 140) * 0.01);
    if (hills) { hills.setPosition(cx, bottom + 6 + Math.max(0, (my - 140) * 0.05)).setSize(w, 96); hills.tilePositionX = mx * 0.08; }
    tomb.setPosition(cx, bottom + 4 + Math.max(0, (my - 140) * 0.08)).setSize(w, 72); tomb.tilePositionX = mx * 0.22;
    if (fog) { fog.setPosition(cx, bottom + 2).setSize(w, 32); fog.tilePositionX = mx * 0.35 + scene.time.now * 0.012 * (dt ? 1 : 1); }
  };
  place();
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, place);
  const parts = [skyI, starT, moonI, hills, tomb, fog];
  return {
    destroy() { scene.events.off(Phaser.Scenes.Events.POST_UPDATE, place); parts.forEach((p) => p?.destroy()); },
  };
}

// ---------------------------------------------------------------- audio binding
/** Route runtime events through an AudioMap-driven controller: one subscription per distinct event type in the map. */
export function bindRuntimeAudio(rt: PlatformerRuntime, audio: { event(type: string, comp?: string): boolean }, map: AudioMap): () => void {
  const types = new Set(Object.keys(map).map((k) => k.split(':')[0]!));
  const offs = [...types].map((t) => rt.on(t, (d) => { audio.event(t, typeof d.comp === 'string' ? d.comp : undefined); }));
  return () => offs.forEach((f) => f());
}
