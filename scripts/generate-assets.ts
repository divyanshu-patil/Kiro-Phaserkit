// Generates PhaserKit's default-presentation sprite sheets (CC0, authored in this repo).
// Run: npx tsx scripts/generate-assets.ts
// Output: packages/phaserkit/assets/generated/{elements,ui}.png + .json
// Art is drawn in code (palette-indexed grids + tiny drawing helpers), no dependencies: PNG is encoded with node:zlib.
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- palette (Tiny Dungeon family) ----------
const PAL: Record<string, string> = {
  o: '3f2631', n: '262b44', m: '52607c', d: '5a6988', s: '8b9bb4', l: 'c0cbdc', w: 'ffffff',
  b: '763b36', B: 'bd6c4a', c: 'cf8254', C: 'eaa56c', y: 'f7c282',
  r: 'e84537', R: 'ff706d', O: 'f77622', Y: 'ffd34e', k: 'be4a2f',
  g: '25956a', G: '43e1b3', u: '0099db', U: '75e3ff', v: '0a6fb8', e: 'e4edf9', p: '9b4ca3', P: 'd176d0',
};
const RGBA = new Map<string, number>(Object.entries(PAL).map(([k, h]) => [k, ((parseInt(h, 16) << 8) | 0xff) >>> 0]));

// ---------- canvas ----------
class Img {
  data: Uint32Array; // 0 = transparent, else RGBA packed
  constructor(public w: number, public h: number) { this.data = new Uint32Array(w * h); }
  set(x: number, y: number, ch: string) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.data[y * this.w + x] = ch === '.' ? 0 : (RGBA.get(ch) ?? (() => { throw new Error(`bad colour ${ch}`); })());
  }
  get(x: number, y: number) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.data[y * this.w + x]!; }
  rect(x: number, y: number, w: number, h: number, ch: string) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, ch); }
  line(x0: number, y0: number, x1: number, y1: number, ch: string) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) this.set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, ch);
  }
  disc(cx: number, cy: number, r: number, ch: string) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) this.set(x, y, ch);
  }
  /** Paint a char grid at (ox,oy); '.' and ' ' are skipped. Rows are validated. */
  grid(rows: string[], ox = 0, oy = 0, map?: Record<string, string>) {
    rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.' && c !== ' ') this.set(ox + i, oy + j, map?.[c] ?? c); }));
  }
  /** Dark 1px outline around opaque pixels (4-neighbourhood), like the Kenney sprites. */
  outline(ch = 'o') {
    const add: [number, number][] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    add.forEach(([x, y]) => this.set(x, y, ch));
    return this;
  }
  blit(src: Img, dx: number, dy: number) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const p = src.get(x, y); if (p) this.data[(y + dy) * this.w + (x + dx)] = p; }
  }
  /** Remove pixels on a checkerboard (poor-man's alpha fade). */
  dither(parity: number) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if ((x + y) % 2 === parity) this.data[y * this.w + x] = 0; }
}
const sprite = (draw: (c: Img) => void, outline = true) => { const c = new Img(16, 16); draw(c); if (outline) c.outline(); return c; };
const mirrorRows = (half: string[]) => half.map((r) => r + [...r].reverse().join(''));

function check(rows: string[], w: number, name: string) { rows.forEach((r, i) => { if (r.length !== w) throw new Error(`${name} row ${i} has ${r.length} chars, want ${w}`); }); return rows; }

// ---------- PNG encoder ----------
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type: string, body: Buffer) {
  const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(img: Img) {
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) {
    raw[y * (img.w * 4 + 1)] = 0;
    for (let x = 0; x < img.w; x++) { const p = img.get(x, y), o = y * (img.w * 4 + 1) + 1 + x * 4; raw[o] = p >>> 24; raw[o + 1] = (p >>> 16) & 255; raw[o + 2] = (p >>> 8) & 255; raw[o + 3] = p & 255; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// deterministic noise in [0,1)
const hash = (a: number, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ================= ELEMENT FRAMES (16x16) =================
type Frames = Img[];

function fire(): Frames {
  const tops = [2, 1, 3, 2], sway = [0, 1, 0, -1];
  return [0, 1, 2, 3].map((f) => sprite((c) => {
    const flame = (hw0: number, top: number, base: number, ch: string, off = 0) => {
      for (let y = base; y >= top; y--) {
        const t = (base - y) / Math.max(1, base - top), hw = hw0 * Math.pow(1 - t, 0.75), cx = 8 + (sway[f]! + off) * t * 1.4;
        for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) c.set(x, y, ch);
      }
    };
    c.rect(4, 14, 8, 1, 'b'); // charred bed
    flame(5.4, tops[f]!, 14, 'r');
    flame(4.0, tops[f]! + 3, 14, 'O', 0.3);
    flame(2.6, tops[f]! + 6, 13, 'Y', 0.2);
    flame(1.2, tops[f]! + 9, 13, 'y', 0.2);
    const sp = [[11, 3], [4, 5], [12, 6], [3, 2]][f]!; c.set(sp[0]!, sp[1]!, 'Y');
    c.set(14 - f * 2, 14, 'R'); c.set(2 + f * 3, 14, 'O');
  }));
}

function water(): Frames {
  return [0, 1, 2, 3].map((f) => {
    const c = new Img(16, 16); c.rect(0, 0, 16, 16, 'u');
    c.rect(0, 11, 16, 5, 'v'); // deeper band
    for (const [row, ch] of [[2, 'U'], [7, 'U'], [12, 'U']] as [number, string][]) for (let x = 0; x < 16; x++) {
      const dy = Math.round(Math.sin(((x + f * 4 + row) / 16) * Math.PI * 2 * 1.5));
      if ((x + row) % 8 < 5) c.set(x, row + dy, ch);
    }
    c.set((f * 5 + 3) % 16, 4, 'e'); c.set((f * 5 + 11) % 16, 9, 'e'); c.set((f * 3 + 6) % 16, 14, 'U');
    return c;
  });
}

function ice(): Frames {
  return [0, 1, 2, 3].map((f) => sprite((c) => {
    c.rect(1, 1, 14, 14, 'U'); c.rect(1, 12, 14, 3, 'u'); c.rect(12, 1, 3, 14, 'u'); c.rect(1, 1, 14, 1, 'e'); c.rect(1, 1, 1, 14, 'e');
    c.set(1, 1, '.'); c.set(14, 1, '.'); c.set(1, 14, '.'); c.set(14, 14, '.');
    c.rect(4, 4, 3, 1, 'e'); c.rect(4, 4, 1, 3, 'e'); c.line(7, 9, 10, 6, 'e'); c.line(5, 11, 6, 10, 'e'); c.line(9, 12, 11, 10, 'v');
    const s = [[11, 3], [3, 11], [9, 9], [6, 6]][f]!; // travelling twinkle
    c.set(s[0]!, s[1]!, 'w'); c.set(s[0]! - 1, s[1]!, 'e'); c.set(s[0]! + 1, s[1]!, 'e'); c.set(s[0]!, s[1]! - 1, 'e'); c.set(s[0]!, s[1]! + 1, 'e');
  }));
}

function frostVent(): Frames {
  return [0, 1].map((f) => sprite((c) => {
    c.rect(1, 7, 14, 8, 's'); c.rect(1, 7, 14, 1, 'l'); c.rect(1, 13, 14, 2, 'm'); c.rect(3, 9, 10, 3, 'n');
    for (const x of [4, 6, 8, 10, 12]) c.rect(x, 9, 1, 3, 'm');
    c.rect(2, 8, 1, 1, 'w'); c.rect(13, 8, 1, 1, 'w');
    const puffs = f === 0 ? [[5, 5, 1.6], [10, 4, 1.8]] : [[6, 3, 2.2], [10, 1.5, 1.6], [4, 5, 1.2]];
    puffs.forEach(([x, y, r]) => c.disc(x!, y!, r!, 'U')); puffs.forEach(([x, y]) => c.set(x! - 0.5, y! - 0.5, 'e'));
    c.set(8, f === 0 ? 5 : 3, 'e');
  }));
}

function brush(): Frames {
  return [sprite((c) => {
    const blades: [number, number, number][] = [[2, 6, -1], [4, 3, -1], [6, 5, 0], [8, 2, 0], [10, 4, 1], [12, 3, 1], [14, 7, 1]];
    for (const [x, h, lean] of blades) for (let i = 0; i < h + 5; i++) {
      const y = 14 - i, xx = x + Math.round((lean * i) / 4);
      c.set(xx, y, i > h + 2 ? 'y' : i % 3 === 0 ? 'C' : 'c'); c.set(xx + 1, y, i % 2 ? 'B' : 'c');
    }
    c.rect(1, 14, 14, 1, 'b'); c.set(7, 10, 'B'); c.set(9, 8, 'b');
  })];
}

function brickWall(c: Img) {
  c.rect(0, 0, 16, 16, 'm');
  const rows = [[0, 5], [5, 5], [10, 6]];
  rows.forEach(([y, h], r) => {
    const off = r % 2 ? 4 : 0;
    for (let x = -off; x < 16; x += 8) {
      const x0 = Math.max(0, x), x1 = Math.min(16, x + 7);
      c.rect(x0, y! + 1, x1 - x0, h! - 1, 's'); c.rect(x0, y! + 1, x1 - x0, 1, 'l'); c.rect(x0, y! + h! - 1, x1 - x0, 1, 'd');
    }
  });
}
function crackedWall(): Frames {
  const c = new Img(16, 16); brickWall(c);
  const crack: [number, number][] = [[8, 0], [7, 2], [8, 4], [6, 6], [7, 8], [5, 10], [6, 12], [5, 15]];
  for (let i = 0; i < crack.length - 1; i++) c.line(crack[i]![0], crack[i]![1], crack[i + 1]![0], crack[i + 1]![1], 'o');
  c.line(6, 6, 10, 7, 'o'); c.line(10, 7, 11, 10, 'o'); c.set(9, 6, 'n'); c.set(4, 9, 'n');
  [[3, 3], [12, 12], [13, 2]].forEach(([x, y]) => { c.set(x!, y!, 'o'); });
  return [c];
}

function spikes(): Frames {
  return [sprite((c) => {
    c.rect(0, 14, 16, 2, 'm'); c.rect(0, 14, 16, 1, 'd');
    [[3, 5], [8, 3], [13, 5]].forEach(([cx, ay]) => {
      for (let y = ay!; y <= 13; y++) { const hw = Math.round(((y - ay!) * 2.4) / (13 - ay!)); for (let x = cx! - hw; x <= cx! + hw; x++) c.set(x, y, x < cx! ? 'l' : x === cx! ? 'w' : 's'); }
      c.set(cx!, ay!, 'w'); c.rect(cx! + 1, 12, 2, 2, 'm');
    });
  }, true)];
}

function plate(): Frames {
  const up = sprite((c) => { c.rect(2, 8, 12, 4, 'C'); c.rect(2, 12, 12, 3, 'B'); c.rect(2, 8, 12, 1, 'y'); c.rect(5, 9, 6, 2, 'c'); c.rect(2, 14, 12, 1, 'b'); });
  const down = sprite((c) => { c.rect(2, 11, 12, 2, 'C'); c.rect(2, 13, 12, 2, 'B'); c.rect(2, 11, 12, 1, 'y'); c.rect(5, 11, 6, 1, 'Y'); c.set(7, 11, 'w'); c.rect(2, 14, 12, 1, 'b'); });
  return [up, down];
}

function spark(bob = true, size = 16): Frames {
  const rays = [4, 5, 4, 3], b = [0, -1, 0, 1];
  return [0, 1, 2, 3].map((f) => sprite((c) => {
    const cx = size / 2 - 0.5, cy = size / 2 - 0.5 + (bob ? b[f]! : 0), r = rays[f]!;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.abs(x) + Math.abs(y); if (d > r) continue;
      c.set(cx + x + 0.5, cy + y + 0.5, d <= 1 ? 'w' : d <= r - 2 ? 'U' : 'G');
    }
    c.set(cx + 0.5, cy + 0.5 - r - 1, 'G'); c.set(cx + 0.5, cy + 0.5 + r + 1, 'g');
    const tw = [[3, 3], [12, 4], [11, 12], [4, 11]][f]!; if (size === 16) { c.set(tw[0]!, tw[1]!, 'e'); }
  }));
}

function portal(): Frames {
  return [0, 1, 2, 3].map((f) => sprite((c) => {
    const ph = (f * Math.PI) / 2, cx = 7.5, cy = 7.5;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - cx, dy = (y - cy) * 0.9, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d > 6.8) continue;
      if (d > 5) { const s = Math.sin(a * 3 + ph); c.set(x, y, s > 0.35 ? 'P' : s > -0.35 ? 'p' : 'U'); }
      else c.set(x, y, 'n');
    }
    for (let r = 0.8; r < 5; r += 0.5) { const a = ph + r * 0.95; c.set(cx + 0.5 + r * Math.cos(a), cy + 0.5 + r * Math.sin(a) * 0.9, 'U'); c.set(cx + 0.5 + r * Math.cos(a + Math.PI), cy + 0.5 + r * Math.sin(a + Math.PI) * 0.9, 'P'); }
    c.set(8, 8, 'w');
  }));
}

function emitter(): Frames {
  return [sprite((c) => {
    c.rect(2, 3, 9, 10, 's'); c.rect(2, 3, 9, 1, 'l'); c.rect(2, 12, 9, 1, 'm'); c.rect(9, 3, 2, 10, 'm'); c.rect(3, 5, 2, 2, 'l');
    c.rect(11, 6, 4, 4, 'm'); c.rect(11, 6, 4, 1, 's'); c.rect(13, 7, 2, 2, 'r'); c.set(14, 7, 'R'); c.set(7, 8, 'r'); c.set(6, 8, 'R'); c.rect(4, 9, 3, 2, 'd');
  })];
}

function mirror(): Frames {
  return [sprite((c) => {
    c.rect(1, 12, 3, 3, 'm'); c.rect(12, 1, 3, 3, 'm'); c.set(1, 12, 's'); c.set(12, 1, 's');
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.abs(x + y - 15); if (x < 2 || x > 13 || y < 2 || y > 13) continue;
      if (d === 0) c.set(x, y, 'w'); else if (d === 1) c.set(x, y, 'e'); else if (d <= 2) c.set(x, y, 'U'); else if (d === 3) c.set(x, y, 'u');
    }
  })];
}

function receiver(): Frames {
  const body = (c: Img) => { c.rect(1, 1, 14, 14, 's'); c.rect(1, 1, 14, 1, 'l'); c.rect(1, 14, 14, 1, 'm'); c.rect(14, 1, 1, 14, 'm'); [[2, 2], [12, 2], [2, 12], [12, 12]].forEach(([x, y]) => c.set(x!, y!, 'd')); c.disc(7.5, 7.5, 4.6, 'm'); };
  const off = sprite((c) => { body(c); c.disc(7.5, 7.5, 3.2, 'n'); c.set(6, 6, 'd'); });
  const on = sprite((c) => { body(c); c.disc(7.5, 7.5, 3.4, 'r'); c.disc(7.5, 7.5, 2.2, 'R'); c.rect(7, 7, 2, 2, 'w'); c.set(1, 7, 'R'); c.set(14, 8, 'R'); });
  return [off, on];
}

function magnet(): Frames {
  return [0, 1].map((f) => sprite((c) => {
    for (let y = 0; y < 14; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 9), inArm = (x >= 2 && x <= 5) || (x >= 10 && x <= 13);
      if ((y >= 9 && d <= 6.2 && d >= 2.6) || (y < 9 && y >= 4 && inArm && d >= 2.6 && d <= 6.4)) c.set(x, y, 'r');
    }
    for (let y = 4; y < 14; y++) for (let x = 0; x < 16; x++) if (c.get(x, y) && c.get(x - 1, y) === 0 && c.get(x + 1, y)) c.set(x, y, 'R');
    [2, 3, 4, 5, 10, 11, 12, 13].forEach((x) => { c.set(x, 4, 'l'); c.set(x, 5, 's'); });
    if (f === 0) { c.set(4, 2, 'e'); c.set(11, 2, 'e'); c.set(7, 1, 'U'); } else { c.line(5, 3, 7, 1, 'U'); c.line(8, 1, 10, 3, 'U'); c.set(8, 0, 'w'); c.set(3, 1, 'e'); c.set(12, 1, 'e'); }
  }));
}

function crystal(): Frames {
  const levels: [string, string, string, string][] = [['u', 'v', 'U', 'm'], ['U', 'u', 'e', 'd'], ['e', 'U', 'w', 's']];
  const spans = [[7, 8], [6, 9], [5, 10], [4, 11], [4, 11], [4, 11], [4, 11], [4, 11], [4, 11], [5, 10], [5, 10], [6, 9], [6, 9], [7, 8]];
  return levels.map(([lt, dk, hi, base], f) => sprite((c) => {
    c.rect(1, 13, 5, 2, base); c.rect(10, 12, 5, 3, base); c.rect(1, 13, 5, 1, 's'); c.rect(10, 12, 5, 1, 's');
    spans.forEach(([a, b], i) => { for (let x = a!; x <= b!; x++) c.set(x, 1 + i - (i > 9 ? 0 : 0), x < 8 ? lt : dk); });
    c.line(6, 3, 6, 8, hi); c.set(5, 5, hi); c.set(9, 9, f === 0 ? lt : hi);
    if (f === 2) { c.set(2, 3, 'w'); c.set(13, 5, 'e'); c.set(8, 0, 'e'); }
  }));
}

function conveyor(): Frames {
  return [0, 1, 2, 3].map((f) => {
    const c = new Img(16, 16);
    c.rect(0, 1, 16, 1, 'o'); c.rect(0, 14, 16, 1, 'o');
    c.rect(0, 2, 16, 1, 'l'); c.rect(0, 3, 16, 1, 's'); c.rect(0, 4, 16, 8, 'n'); c.rect(0, 12, 16, 1, 'm'); c.rect(0, 13, 16, 1, 'd');
    for (let k = 0; k < 2; k++) {
      const ax = (f * 2 + k * 8) % 16;
      for (let dy = -3; dy <= 3; dy++) for (const t of [0, 1]) c.set((ax + 5 - Math.abs(dy) - t + 16) % 16, 8 + dy, t ? 'O' : 'Y');
    }
    c.set(0, 3, 'w'); c.set(8, 3, 'w');
    return c;
  });
}

function spring(): Frames {
  const draw = (padY: number, coilTop: number, coilBot: number) => sprite((c) => {
    c.rect(2, 13, 12, 2, 'm'); c.rect(2, 13, 12, 1, 's');
    for (let y = coilTop; y <= coilBot; y++) { const z = (y - coilTop) % 4; c.line(z < 2 ? 4 : 5, y, z < 2 ? 11 : 10, y, z === 0 || z === 3 ? 'l' : 's'); c.set(z < 2 ? 4 : 5, y, 'd'); }
    c.rect(2, padY, 12, 3, 'r'); c.rect(2, padY, 12, 1, 'R'); c.rect(2, padY + 2, 12, 1, 'k');
  });
  return [draw(2, 5, 12), draw(8, 11, 12)];
}

function door(): Frames {
  const frame = (c: Img) => { c.rect(1, 1, 14, 14, 's'); c.rect(1, 1, 14, 1, 'l'); c.rect(1, 1, 1, 14, 'l'); c.rect(14, 1, 1, 14, 'm'); c.set(1, 1, '.'); c.set(14, 1, '.'); };
  const closed = sprite((c) => {
    frame(c); c.rect(3, 3, 10, 12, 'B'); for (const x of [5, 8, 11]) c.rect(x, 3, 1, 12, 'b');
    c.rect(3, 3, 10, 1, 'C'); c.rect(3, 6, 10, 1, 'd'); c.rect(3, 11, 10, 1, 'd'); c.rect(9, 8, 2, 2, 'Y'); c.set(9, 8, 'y');
  });
  const open = sprite((c) => {
    frame(c); c.rect(3, 3, 10, 12, 'n'); c.rect(3, 13, 10, 2, 'm'); c.rect(3, 3, 10, 1, 'o'); c.rect(3, 3, 2, 12, 'B'); c.rect(3, 3, 1, 12, 'C'); c.rect(4, 7, 1, 2, 'Y');
    c.set(9, 9, 'm'); c.set(10, 8, 'm');
  });
  return [closed, open];
}

function explosion(): Frames {
  // radius, outer, mid, inner (inner/mid as radius fractions), ring mode
  const spec: { r: number; cols: [string, string, string]; hole: number }[] = [
    { r: 3, cols: ['Y', 'y', 'w'], hole: 0 }, { r: 5.2, cols: ['O', 'Y', 'w'], hole: 0 }, { r: 7, cols: ['r', 'O', 'Y'], hole: 0 },
    { r: 7.6, cols: ['k', 'r', 'O'], hole: 0.35 }, { r: 7.8, cols: ['b', 'k', 'r'], hole: 0.62 }, { r: 7.8, cols: ['m', 'b', 'd'], hole: 0.78 },
  ];
  return spec.map((s, f) => sprite((c) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const rag = 1 + 0.28 * (hash(Math.round(((a + Math.PI) / (2 * Math.PI)) * 10), f) - 0.5) * 2, R = s.r * rag;
      if (d > R || d < R * s.hole) continue;
      const q = d / R; if (s.hole > 0.5 && hash(x, y + f * 31) < 0.35) continue;
      c.set(x, y, q > 0.75 ? s.cols[0] : q > 0.4 ? s.cols[1] : s.cols[2]);
    }
    if (f >= 2) for (let i = 0; i < 6; i++) { const a = hash(i, f) * 6.28, r = s.r + 0.5 + f * 0.3; c.set(7.5 + Math.cos(a) * Math.min(r, 7.4), 7.5 + Math.sin(a) * Math.min(r, 7.4), f > 3 ? 's' : 'Y'); }
  }, false));
}

function smoke(): Frames {
  const sz = [[[7.5, 8.5, 3]], [[6, 9, 3.2], [10, 7.5, 3.4], [8, 5, 2.6]], [[4.5, 10, 3], [11, 8.5, 3.2], [7, 4, 3], [8.5, 8, 2.4]]];
  return sz.map((blobs, f) => {
    const c = new Img(16, 16);
    blobs.forEach(([x, y, r]) => c.disc(x!, y!, r!, 'l')); blobs.forEach(([x, y, r]) => c.disc(x! + 0.6, y! + 0.8, r! * 0.55, 's'));
    blobs.forEach(([x, y]) => c.set(x! - 1, y! - 1, 'w'));
    c.outline('m'); if (f === 2) c.dither(1);
    return c;
  });
}

function ember(): Frames {
  const c = new Img(16, 16); c.set(8, 7, 'w'); c.set(7, 8, 'Y'); c.set(8, 8, 'Y'); c.set(9, 8, 'O'); c.set(8, 9, 'O'); c.set(8, 6, 'O'); c.set(7, 7, 'O'); c.set(9, 7, 'k'); c.set(7, 9, 'k'); c.set(9, 9, 'r'); return [c];
}

function beam(): Frames {
  return [0, 1].map((f) => {
    const c = new Img(16, 16);
    for (let x = 0; x < 16; x++) {
      if ((x + f) % 2 === 0) { c.set(x, 5, 'r'); c.set(x, 10, 'r'); }
      c.set(x, 6, 'R'); c.set(x, 9, 'R'); c.set(x, 7, 'w'); c.set(x, 8, (x + f * 3) % 6 < 3 ? 'w' : 'y');
    }
    return c;
  });
}

function metalCrate(): Frames {
  return [sprite((c) => {
    c.rect(1, 1, 14, 14, 's'); c.rect(1, 1, 14, 1, 'l'); c.rect(1, 1, 1, 14, 'l'); c.rect(1, 14, 14, 1, 'm'); c.rect(14, 1, 1, 14, 'm');
    c.rect(3, 3, 10, 10, 'd'); c.rect(4, 4, 8, 8, 's');
    c.line(4, 4, 11, 11, 'm'); c.line(11, 4, 4, 11, 'm'); c.line(4, 5, 10, 11, 'l'); c.line(11, 5, 5, 11, 'l');
    [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([x, y]) => { c.set(x!, y!, 'w'); }); c.rect(7, 7, 2, 2, 'r'); c.rect(7, 8, 2, 1, 'u');
  })];
}

function exitHatch(): Frames {
  const steps = ['Y', 'O', 'k', 'b'];
  return [0, 1, 2, 3].map((f) => sprite((c) => {
    c.rect(1, 1, 14, 14, 'm'); c.rect(1, 1, 14, 1, 's'); c.rect(1, 1, 1, 14, 's'); c.rect(1, 14, 14, 1, 'd'); c.rect(14, 1, 1, 14, 'd');
    c.rect(3, 3, 10, 10, 'n');
    for (let i = 0; i < 4; i++) { const ch = steps[(i + f) % 4]!; c.rect(4 + i, 4 + i * 2, 8 - 2 * i, 2, ch); c.rect(4 + i, 4 + i * 2, 8 - 2 * i, 1, i === (3 - f + 4) % 4 ? 'w' : ch); }
    const sp = [[3, 2], [12, 3], [13, 11], [2, 12]][f]!; c.set(sp[0]!, sp[1]!, 'Y'); c.set(sp[0]! + 1, sp[1]!, 'y');
  }));
}

function torch(): Frames {
  const tops = [4, 3, 4], sway = [0, 1, -1];
  return [0, 1, 2].map((f) => {
    const c = new Img(16, 16);
    c.rect(7, 9, 2, 5, 'b'); c.rect(6, 8, 4, 1, 'm'); c.rect(7, 14, 2, 1, 'o');
    for (let y = 8; y >= tops[f]!; y--) { const t = (8 - y) / (8 - tops[f]!), hw = 2.2 * Math.pow(1 - t, 0.7); for (let x = Math.round(8 + sway[f]! * t - hw); x <= Math.round(8 + sway[f]! * t + hw); x++) c.set(x, y, t < 0.45 ? 'Y' : 'O'); }
    c.set(8, 7, 'w'); c.set(8 + sway[f]!, tops[f]! - 1, 'r');
    return c;
  });
}

// ================= SHEET: elements =================
const ELEMENTS: [string, Frames, number][] = [
  ['fire', fire(), 8], ['water', water(), 4], ['ice', ice(), 3], ['frost-vent', frostVent(), 3], ['brush', brush(), 0], ['cracked-wall', crackedWall(), 0],
  ['spikes', spikes(), 0], ['plate', plate(), 0], ['spark', spark(), 6], ['portal', portal(), 8], ['emitter', emitter(), 0], ['mirror', mirror(), 0],
  ['receiver', receiver(), 0], ['magnet', magnet(), 3], ['crystal', crystal(), 5], ['conveyor', conveyor(), 10], ['spring', spring(), 12],
  ['door', door(), 0], ['explosion', explosion(), 14], ['smoke', smoke(), 6], ['ember', ember(), 0], ['beam', beam(), 12], ['metal-crate', metalCrate(), 0],
  ['exit', exitHatch(), 6], ['torch', torch(), 8],
];

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'packages', 'phaserkit', 'assets', 'generated');
mkdirSync(out, { recursive: true });

{
  const COLS = 16, total = ELEMENTS.reduce((n, [, f]) => n + f.length, 0), rows = Math.ceil(total / COLS);
  const sheet = new Img(COLS * 16, rows * 16);
  const assets: Record<string, { start: number; frames: number; fps: number }> = {};
  let i = 0;
  for (const [id, frames, fps] of ELEMENTS) {
    assets[id] = { start: i, frames: frames.length, fps };
    for (const f of frames) { sheet.blit(f, (i % COLS) * 16, Math.floor(i / COLS) * 16); i++; }
  }
  writeFileSync(join(out, 'elements.png'), png(sheet));
  writeFileSync(join(out, 'elements.json'), JSON.stringify({ image: 'elements.png', frameWidth: 16, frameHeight: 16, columns: COLS, frameCount: total, assets }, null, 2) + '\n');
  console.log(`elements.png ${sheet.w}x${sheet.h}, ${total} frames`);
}

// ================= SHEET: ui =================
function panel(kind: 'panel' | 'button' | 'button-down'): Img {
  const c = new Img(24, 24); const W = 24;
  const inner = kind === 'panel' ? 'n' : kind === 'button' ? 'c' : 'B';
  c.rect(0, 0, W, W, 'o'); c.rect(1, 1, W - 2, W - 2, kind === 'button-down' ? 'B' : 'C'); c.rect(2, 2, W - 4, W - 4, kind === 'button-down' ? 'b' : 'c');
  c.rect(3, 3, W - 6, W - 6, inner);
  if (kind === 'panel') { c.rect(3, 3, W - 6, 1, 'o'); c.rect(3, 3, 1, W - 6, 'o'); } else if (kind === 'button') { c.rect(3, 3, W - 6, 1, 'y'); c.rect(3, W - 4, W - 6, 1, 'B'); }
  else { c.rect(3, 3, W - 6, 1, 'b'); }
  // rivets + rounded corners
  for (const [x, y] of [[0, 0], [W - 1, 0], [0, W - 1], [W - 1, W - 1]]) c.set(x!, y!, '.');
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, W - 3], [W - 3, W - 3]]) c.set(x!, y!, kind === 'panel' ? 'Y' : 'y');
  return c;
}

const HEART = mirrorRows(check([
  '........', '........', '..oooo.o', '.orRrrrr', 'orRwrrrr', 'orRrrrrr', 'orrrrrrr', '.orrrrrr', '..orrrrr', '...orrrr', '....orrr', '.....orr', '......or', '.......o', '........', '........',
], 8, 'heart'));
const STAR = mirrorRows(check([
  '........', '.......o', '......oY', '......oY', 'ooooooYY', 'oYYYYYYw', '.oYYYYYY', '..oYYYYY', '..oYYYYY', '.oYYYYYY', '.oYYYoYY', 'oYYYo.oY', 'oYYo....', 'oYo.....', 'oo......', '........',
], 8, 'star'));

const GLYPH: Record<string, string[]> = {
  pause: ['..........', '.##....##.', '.##....##.', '.##....##.', '.##....##.', '.##....##.', '.##....##.', '.##....##.', '.##....##.', '..........'],
  play: ['..........', '..##......', '..####....', '..######..', '..#######.', '..#######.', '..######..', '..####....', '..##......', '..........'],
  undo: ['..........', '...#......', '..##......', '.#########', '..##....##', '...#.....##', '.........##', '....#...##.', '.....####..', '..........'].map((r) => r.slice(0, 10).padEnd(10, '.')),
  restart: ['..........', '...####...', '..##..##..', '.##....##.', '.##....#..', '.##...###.', '.##....#..', '..##..#...', '...####...', '..........'],
  'sound-on': ['..........', '...#......', '..##..#...', '.###...#..', '####.#.#..', '####.#.#..', '.###...#..', '..##..#...', '...#......', '..........'],
  'sound-off': ['..........', '...#......', '..##.#..#.', '.###..##..', '####..##..', '####..##..', '.###.#..#.', '..##.....#', '...#......', '..........'].map((r) => r.slice(0, 10).padEnd(10, '.')),
  arrow: ['..........', '....#.....', '...###....', '..#####...', '.#######..', '...###....', '...###....', '...###....', '..........', '..........'],
};
for (const [k, g] of Object.entries(GLYPH)) check(g, 10, `glyph ${k}`);

function roundButton(glyph: string[], rot = 0, ink = 'o'): Img {
  const c = new Img(16, 16);
  c.disc(7.5, 7.5, 7.4, 'o'); c.disc(7.5, 7.5, 6.4, 'C'); c.disc(7.5, 8, 5.4, 'c'); c.rect(4, 2, 6, 1, 'y');
  const g = new Img(10, 10); g.grid(glyph, 0, 0, { '#': ink });
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
    const p = g.get(x, y); if (!p) continue;
    const [rx, ry] = rot === 0 ? [x, y] : rot === 1 ? [9 - y, x] : rot === 2 ? [9 - x, 9 - y] : [y, 9 - x];
    c.data[(ry! + 3) * 16 + rx! + 3] = p;
  }
  return c;
}
function icon(glyph: string[], ink = 'Y') { const c = new Img(16, 16); c.grid(glyph, 3, 3, { '#': ink }); return c.outline(); }
const recolor = (src: Img, map: Record<string, string>) => {
  const r = new Img(src.w, src.h); const inv = new Map([...RGBA].map(([k, v]) => [v, k]));
  for (let i = 0; i < src.data.length; i++) { const p = src.data[i]!; if (p) { const k = inv.get(p)!; r.data[i] = RGBA.get(map[k] ?? k)!; } }
  return r;
};

{
  const heartFull = new Img(16, 16); heartFull.grid(HEART); const star = new Img(16, 16); star.grid(STAR);
  const items: [string, Img][] = [
    ['panel', panel('panel')], ['button', panel('button')], ['button-down', panel('button-down')],
    ['heart-full', heartFull], ['heart-empty', recolor(heartFull, { r: 'd', R: 's', w: 's' })],
    ['star-full', star], ['star-empty', recolor(star, { Y: 'd', w: 's' })], ['soul', spark(false)[0]!],
    ['arrow-up', roundButton(GLYPH.arrow!, 0)], ['arrow-right', roundButton(GLYPH.arrow!, 1)], ['arrow-down', roundButton(GLYPH.arrow!, 2)], ['arrow-left', roundButton(GLYPH.arrow!, 3)],
    ['pause', roundButton(GLYPH.pause!)], ['play', roundButton(GLYPH.play!)], ['undo', roundButton(GLYPH.undo!)], ['restart', roundButton(GLYPH.restart!)],
    ['sound-on', roundButton(GLYPH['sound-on']!)], ['sound-off', roundButton(GLYPH['sound-off']!, 0, 'r')],
  ];
  const W = 128; let x = 0, y = 0, rowH = 0; const placed: [string, Img, number, number][] = [];
  for (const [name, img] of items) { if (x + img.w > W) { x = 0; y += rowH; rowH = 0; } placed.push([name, img, x, y]); x += img.w; rowH = Math.max(rowH, img.h); }
  const sheet = new Img(W, y + rowH);
  const frames: Record<string, unknown> = {};
  for (const [name, img, px, py] of placed) {
    sheet.blit(img, px, py);
    frames[name] = { frame: { x: px, y: py, w: img.w, h: img.h }, sourceSize: { w: img.w, h: img.h }, spriteSourceSize: { x: 0, y: 0, w: img.w, h: img.h }, trimmed: false, rotated: false };
  }
  writeFileSync(join(out, 'ui.png'), png(sheet));
  writeFileSync(join(out, 'ui.json'), JSON.stringify({ frames, meta: { image: 'ui.png', size: { w: sheet.w, h: sheet.h }, scale: '1', nineSlice: { panel: 8, button: 8, 'button-down': 8 } } }, null, 2) + '\n');
  console.log(`ui.png ${sheet.w}x${sheet.h}, ${items.length} frames`);
}
