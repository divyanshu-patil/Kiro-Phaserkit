// Generates PhaserKit theme packs: one recoloured copy of every kit sheet per theme, with the SAME size and frame layout,
// plus Halloween sprite swaps (CC0 1-bit graveyard pack, colorized here). No dependencies: PNG via node:zlib.
// Run: npx tsx scripts/generate-themes.ts
// Output: packages/phaserkit/assets/themes/<theme>/<sheet>.png   (spec: .kiro/specs/12-theme-packs)
import { deflateSync, inflateSync } from 'node:zlib';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const ASSETS = join(ROOT, 'packages/phaserkit/assets');
const THIRD = join(ASSETS, 'third-party/halloween-1bit');

// ---------- PNG ----------
interface Px { w: number; h: number; d: Uint8Array } // RGBA

export function decodePng(buf: Buffer): Px {
  let p = 8, w = 0, h = 0, depth = 0, type = 0, plte: Buffer | undefined, trns: Buffer | undefined;
  const idat: Buffer[] = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), kind = buf.toString('ascii', p + 4, p + 8), body = buf.subarray(p + 8, p + 8 + len);
    if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); depth = body[8]!; type = body[9]!; if (body[12]) throw new Error('interlaced PNG not supported'); }
    else if (kind === 'PLTE') plte = body; else if (kind === 'tRNS') trns = body; else if (kind === 'IDAT') idat.push(body);
    p += 12 + len;
  }
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type as 0 | 2 | 3 | 4 | 6];
  if (!ch || (depth !== 8 && type !== 3)) throw new Error(`unsupported PNG type ${type}/${depth}`);
  const bpp = Math.max(1, (ch * depth) >> 3), stride = (w * ch * depth + 7) >> 3;
  const raw = inflateSync(Buffer.concat(idat)), out = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]!, line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp]! : 0, b = prev[i]!, c = i >= bpp ? prev[i - bpp]! : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      cur[i] = (line[i]! + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]!) & 255;
    }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (type === 3) {
        const bit = x * depth, idx = (cur[bit >> 3]! >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
        out[o] = plte![idx * 3]!; out[o + 1] = plte![idx * 3 + 1]!; out[o + 2] = plte![idx * 3 + 2]!; out[o + 3] = trns && idx < trns.length ? trns[idx]! : 255;
      } else {
        const s = x * ch, g = cur[s]!;
        if (type === 0) out.set([g, g, g, 255], o); else if (type === 4) out.set([g, g, g, cur[s + 1]!], o);
        else out.set([cur[s]!, cur[s + 1]!, cur[s + 2]!, type === 6 ? cur[s + 3]! : 255], o);
      }
    }
    prev = cur;
  }
  return { w, h, d: out };
}

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t: string, d: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'ascii'), d]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
export function encodePng({ w, h, d }: Px): Buffer {
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(d.buffer, d.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- colour ----------
type HSL = [number, number, number];
function toHsl(r: number, g: number, b: number): HSL {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  if (!dd) return [0, 0, l];
  const s = dd / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / dd + 6) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
  return [h * 60, s, l];
}
function toRgb([h, s, l]: HSL): [number, number, number] {
  s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l)); h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
const hex = (n: number): [number, number, number] => [(n >> 16) & 255, (n >> 8) & 255, n & 255];

type Sheet = 'kit-elements' | 'kit-dungeon' | 'kit-platformer' | 'kit-chars' | 'kit-bg';
type Rule = (c: HSL, sheet: Sheet) => HSL;
const between = (h: number, a: number, b: number) => h >= a && h < b;

/** Halloween: night purple terrain, violet dead grass, pumpkin-warm wood; ghost-green water; fire stays fire. */
const halloween: Rule = ([h, s, l], sheet) => {
  if (sheet === 'kit-elements') {
    if (between(h, 170, 255) && s > 0.45) return [h - 70, s * 0.55, l > 0.6 ? Math.min(0.9, l * 1.02) : l * 0.85]; // water/ice -> ghost green
    if (s < 0.12) return [268, 0.16, l * 0.9];
    return [h, s, l];
  }
  if (sheet === 'kit-chars') return s < 0.12 ? [268, 0.14, l * 0.9] : [h, s * 0.95, l * 0.92];
  if (s < 0.12) return [266, 0.2, l * 0.78]; // stone/greys -> purple-grey
  if (between(h, 65, 170)) return [282, s * 0.55, l * 0.72]; // grass/leaves -> dead violet
  if (between(h, 170, 260)) return [270, Math.min(1, s * 0.85), l * (sheet === 'kit-bg' ? 0.55 : 0.62)]; // sky/water -> night purple
  if (between(h, 15, 40)) return [h - 4, s * 0.78, l * 0.7]; // wood/dirt/sand -> deep pumpkin brown
  if (between(h, 40, 62)) return [h, s, l * 0.92]; // gold/coins stay gold
  return [h, s * 0.9, l * 0.8];
};

/** Frost: terrain cooled toward ice blue and lightened; fire/red stays warm so hazards stay readable. */
const frost: Rule = ([h, s, l], sheet) => {
  const warm = h < 50 || h >= 330;
  if (sheet === 'kit-elements' || sheet === 'kit-chars') {
    if (warm) return [h, s, l];
    if (between(h, 65, 170)) return [188, s * 0.7, Math.min(0.92, l * 1.05)];
    return s < 0.12 ? [212, 0.14, Math.min(0.95, l * 1.05)] : [h, s, l];
  }
  if (s < 0.12) return [212, 0.16, 0.25 + l * 0.75];
  if (between(h, 65, 170)) return [186, s * 0.55, 0.3 + l * 0.65]; // grass -> frosted teal
  if (between(h, 170, 260)) return [205, s * 0.8, Math.min(0.94, l * 1.08)];
  if (between(h, 12, 40) || l < 0.4) return [214, s * 0.32, 0.28 + l * 0.62]; // wood/dirt/dark floors -> slate
  return [h, s, l]; // reds (hearts), golds (coins), purples keep their colour
};

/** Tiny Dungeon frames 84+ are characters and items: recolour them like the character sheet so heroes stay readable. */
const ACTOR_ROWS: Partial<Record<Sheet, { frame: number; from: number }>> = { 'kit-dungeon': { frame: 16, from: 84 } };

function recolour(img: Px, sheet: Sheet, rule: Rule): Px {
  const d = new Uint8Array(img.d), actors = ACTOR_ROWS[sheet];
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const px = (i / 4) % img.w, py = Math.floor(i / 4 / img.w);
    const as = actors && Math.floor(py / actors.frame) * (img.w / actors.frame) + Math.floor(px / actors.frame) >= actors.from ? 'kit-chars' : sheet;
    const [r, g, b] = toRgb(rule(toHsl(d[i]!, d[i + 1]!, d[i + 2]!), as));
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  return { ...img, d };
}

// ---------- 1-bit sprite colorizer ----------
interface Paint { light: number; dark: number; outline: number; inner?: number; flame?: { rows: number; colour: number } }
/** White -> shaded ramp, black connected to the border -> transparent, other black -> `inner` (or outline). Adds a 1px outline. */
function colorize(src: Px, paint: Paint): Px {
  const { w, h } = src, at = (x: number, y: number) => (y * w + x) * 4;
  const white = (x: number, y: number) => src.d[at(x, y) + 3]! > 0 && src.d[at(x, y)]! + src.d[at(x, y) + 1]! + src.d[at(x, y) + 2]! > 380;
  const outside = new Uint8Array(w * h), stack: [number, number][] = [];
  for (let x = 0; x < w; x++) stack.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y++) stack.push([0, y], [w - 1, y]);
  while (stack.length) {
    const [x, y] = stack.pop()!;
    if (x < 0 || y < 0 || x >= w || y >= h || outside[y * w + x] || white(x, y)) continue;
    outside[y * w + x] = 1; stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  const d = new Uint8Array(w * h * 4), put = (x: number, y: number, c: number) => d.set([...hex(c), 255], at(x, y));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (outside[y * w + x]) continue;
    if (!white(x, y)) { put(x, y, paint.inner ?? paint.outline); continue; }
    if (paint.flame && y < paint.flame.rows) { put(x, y, paint.flame.colour); continue; }
    const lit = (x > 0 && !white(x - 1, y)) || (y > 0 && !white(x, y - 1));
    const shade = (x < w - 1 && !white(x + 1, y)) || (y < h - 1 && !white(x, y + 1));
    put(x, y, lit && !shade ? paint.light : shade && !lit ? paint.dark : mix(paint.light, paint.dark));
  }
  const filled = d.slice(); // outline only around the sprite body, not around freshly added outline pixels
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (filled[at(x, y) + 3]) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx!, Y = y + dy!; return X >= 0 && Y >= 0 && X < w && Y < h && filled[at(X, Y) + 3]; });
    if (near) put(x, y, paint.outline);
  }
  return { w, h, d };
}
const mix = (a: number, b: number) => { const A = hex(a), B = hex(b); return (((A[0] + B[0]) >> 1) << 16) | (((A[1] + B[1]) >> 1) << 8) | ((A[2] + B[2]) >> 1); };

/** Clear a frame, then paste `sprite` centred horizontally and bottom-aligned. */
function placeInFrame(sheet: Px, frameSize: number, frame: number, sprite: Px) {
  const cols = sheet.w / frameSize, fx = (frame % cols) * frameSize, fy = Math.floor(frame / cols) * frameSize;
  for (let y = 0; y < frameSize; y++) sheet.d.fill(0, ((fy + y) * sheet.w + fx) * 4, ((fy + y) * sheet.w + fx + frameSize) * 4);
  const ox = fx + ((frameSize - sprite.w) >> 1), oy = fy + frameSize - sprite.h;
  for (let y = 0; y < sprite.h; y++) for (let x = 0; x < sprite.w; x++) {
    const s = (y * sprite.w + x) * 4;
    if (sprite.d[s + 3]) sheet.d.set(sprite.d.subarray(s, s + 4), ((oy + y) * sheet.w + ox + x) * 4);
  }
}

// ---------- Halloween sprite swaps ----------
const load1bit = (name: string) => decodePng(readFileSync(join(THIRD, `${name}.png`)));
const PUMPKIN: Paint = { light: 0xffa23a, dark: 0xc4521a, outline: 0x2a0f12 };
const STONE: Paint = { light: 0xc7bfd8, dark: 0x7d7194, outline: 0x1d1428 };
const WEED: Paint = { light: 0x9c7bb8, dark: 0x5c3f78, outline: 0x1d1428 };
const WAX: Paint = { light: 0xf4ead2, dark: 0xb8a98a, outline: 0x241626 };

/** A carved, glowing face on a pumpkin (jack-o'-lantern). */
function jack(base: Px, glow = 0xffe066): Px {
  const out = colorize(base, PUMPKIN), set = (x: number, y: number) => out.d.set([...hex(glow), 255], (y * out.w + x) * 4);
  [[5, 7], [6, 7], [5, 8], [10, 7], [9, 7], [10, 8]].forEach(([x, y]) => set(x!, y!)); // eyes
  for (let x = 5; x <= 10; x++) set(x, 11); [5, 7, 9].forEach((x) => set(x, 10)); // grin
  return out;
}
const candle = (name: string, flame: number, rows = 6) => colorize(load1bit(name), { ...WAX, flame: { rows, colour: flame } });

/** Paint a char grid (one string per row) with a colour per char; '.' is transparent. Rows are length-checked. */
function fromGrid(rows: string[], colours: Record<string, number>): Px {
  const w = rows[0]!.length, h = rows.length, d = new Uint8Array(w * h * 4);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`grid row ${y} has ${row.length} chars, want ${w}`);
    [...row].forEach((ch, x) => { if (ch !== '.') d.set([...hex(colours[ch] ?? (() => { throw new Error(`bad colour ${ch}`); })()), 255], (y * w + x) * 4); });
  });
  return { w, h, d };
}

/** Original 16x16 skeleton (CC0, drawn here): Tiny Dungeon frame 86 is a bald villager, so Halloween gets a real skeleton. */
const SKELETON = fromGrid([
  '.....oooooo.....',
  '....owwwwwwo....',
  '...owwwwwwwso...',
  '...owkkwwkkso...',
  '...owkewwkeso...',
  '...owwwkkwwso...',
  '....owkwkwso....',
  '.....oowwoo.....',
  '.oooooowwoooooo.',
  '.owwwwwwwwwwwso.',
  '.owo..owwo..oso.',
  '.owoowwwwwwooso.',
  '.owo..owwo..oso.',
  '.oso.owsswo.oso.',
  '..o..owoowo..o..',
  '....owwoowwo....',
], { o: 0x241626, w: 0xece6d6, s: 0xb3a994, k: 0x2a1a22, e: 0x8cff7a });

/** frame -> sprite, per sheet. Frame numbers follow skin-data.ts (crate 73, barrel 82, tombs 64/65, banner 29, torch 61-63). */
function halloweenSwaps(): Partial<Record<Sheet, Record<number, Px>>> {
  return {
    'kit-dungeon': {
      73: colorize(load1bit('DECOR-Pumpkin_B'), PUMPKIN), // crate -> pumpkin
      82: jack(load1bit('DECOR-Pumpkin_A')), // barrel / explosive barrel -> jack-o'-lantern
      64: colorize(load1bit('DECOR-Gravestone_E'), STONE), 65: colorize(load1bit('DECOR-Gravestone_F'), STONE),
      29: colorize(load1bit('DECOR-Statue_A'), STONE),
      86: SKELETON, // skeleton enemy (both games)
    },
    'kit-platformer': {
      129: candle('DECOR-Candle_B', 0xffb347, 4), // checkpoint lamp -> candelabra
      124: colorize(load1bit('DECOR-Weed_A'), WEED), 125: colorize(load1bit('DECOR-Weed_B'), WEED), 126: colorize(load1bit('PLANT-Shrub_A'), WEED), 127: colorize(load1bit('DECOR-Weed_C'), WEED),
      128: colorize(load1bit('DECOR-Pumpkin_C'), PUMPKIN), 145: jack(load1bit('DECOR-Pumpkin_A')),
    },
    'kit-elements': { 61: candle('DECOR-Candle_A', 0xffd34e), 62: candle('DECOR-Candle_A', 0xff9a40), 63: candle('DECOR-Candle_A', 0xfff1a8) }, // torch flicker
  };
}

// ---------- main ----------
const SHEETS: Record<Sheet, { file: string; frame: number }> = {
  'kit-elements': { file: 'generated/elements.png', frame: 16 },
  'kit-dungeon': { file: 'default/tilesets/dungeon/tiny-dungeon-tilemap_packed.png', frame: 16 },
  'kit-platformer': { file: 'default/tilesets/platformer/pixel-platformer-tilemap_packed.png', frame: 18 },
  'kit-chars': { file: 'default/characters/platformer/pixel-platformer-tilemap-characters_packed.png', frame: 24 },
  'kit-bg': { file: 'default/backgrounds/platformer/pixel-platformer-tilemap-backgrounds_packed.png', frame: 24 },
};
const THEMES: Record<string, { rule: Rule; swaps?: () => Partial<Record<Sheet, Record<number, Px>>> }> = { halloween: { rule: halloween, swaps: halloweenSwaps }, frost: { rule: frost } };

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  for (const [id, theme] of Object.entries(THEMES)) {
    const swaps = theme.swaps?.() ?? {};
    mkdirSync(join(ASSETS, 'themes', id), { recursive: true });
    for (const [sheet, { file, frame }] of Object.entries(SHEETS) as [Sheet, (typeof SHEETS)[Sheet]][]) {
      const src = decodePng(readFileSync(join(ASSETS, file)));
      const out = recolour(src, sheet, theme.rule);
      for (const [f, sprite] of Object.entries(swaps[sheet] ?? {})) placeInFrame(out, frame, Number(f), sprite);
      if (out.w !== src.w || out.h !== src.h) throw new Error(`${id}/${sheet}: size changed`);
      writeFileSync(join(ASSETS, 'themes', id, `${sheet}.png`), encodePng(out));
      console.log(`themes/${id}/${sheet}.png ${out.w}x${out.h}`);
    }
  }
}
