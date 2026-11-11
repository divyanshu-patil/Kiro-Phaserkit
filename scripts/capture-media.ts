// Captures short clips from the RUNNING playground previews (real Phaser canvases) into playground/public/media/.
// Needs the playground served on BASE (default http://localhost:4173): `pnpm --filter @phaserkit/playground build && pnpm --filter @phaserkit/playground preview`.
// Uses playwright-core with system Chrome (override with CHROME=...) and ffmpeg (override with FFMPEG=...).
// Output per clip: <id>.webm (docs pages), <id>.gif (README), <id>.png (poster); plus media/manifest.json entries.
import { chromium, type Locator, type Page } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = process.env.FFMPEG ?? '/opt/homebrew/bin/ffmpeg';
const OUT = join(process.cwd(), 'playground', 'public', 'media') // run from the repository root;
const TMP = join(OUT, '.tmp');
mkdirSync(OUT, { recursive: true });

interface Clip { id: string; title: string; caption: string; view: 'grid' | 'platformer'; run(p: Page): Promise<void>; seconds: number }
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true }).first();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function registerCrystal(p: Page) {
  await btn(p, 'registry.use(chargedCrystalPlugin)').click();
  await btn(p, 'Place crystal next to the plate').click();
  await wait(1500);
}

const clips: Clip[] = [
  { id: 'barrel-explosion', title: 'Explosive barrel', caption: 'The barrel flashes, then explodes and pushes the metal crate (platformer runtime).', view: 'platformer', seconds: 3.6,
    run: async (p) => { await wait(500); await btn(p, 'Explode barrel').click(); await wait(2600); } },
  { id: 'spring-launch', title: 'Spring launch', caption: 'A crate lands on the spring and is launched (platformer runtime).', view: 'platformer', seconds: 3.4,
    run: async (p) => { await wait(400); await btn(p, 'Launch spring').click(); await wait(2600); } },
  { id: 'plate-door', title: 'Pressure plate and door', caption: 'A crate presses the plate; the door on the same channel opens.', view: 'platformer', seconds: 3.6,
    run: async (p) => { await wait(400); await btn(p, 'Press plate').click(); await wait(2800); } },
  { id: 'ice-water', title: 'Fire, ice and water', caption: 'Fire next to ice melts it; the resulting water extinguishes the fire (grid, turn by turn).', view: 'grid', seconds: 4.2,
    run: async (p) => {
      await btn(p, 'Fire').click();
      const painter = p.locator('canvas.painter'); const box = (await painter.boundingBox())!;
      await painter.click({ position: { x: (9.5 / 16) * box.width, y: (9.5 / 10) * box.height } }); // fire at (9,9), next to the ice strip
      await wait(1200);
      for (let i = 0; i < 3; i++) { await btn(p, 'Wait').click(); await wait(800); }
    } },
  { id: 'crystal-grid', title: 'Charged crystal (grid)', caption: 'The same crystal powers the plate and opens the door in the grid adapter.', view: 'grid', seconds: 3.4,
    run: async (p) => { await registerCrystal(p); await btn(p, 'Power mode').click(); await wait(2200); } },
  { id: 'crystal-platformer', title: 'Charged crystal (platformer)', caption: 'The same crystal powers the plate and opens the door in the platformer runtime.', view: 'platformer', seconds: 3.4,
    run: async (p) => { await registerCrystal(p); await btn(p, 'Power mode').click(); await wait(2200); } },
];

const ff = (...args: string[]) => execFileSync(FFMPEG, ['-y', '-loglevel', 'error', ...args]);

async function capture(browser: import('playwright-core').Browser, c: Clip) {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, reducedMotion: 'no-preference' });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/#/playground`);
  await btn(p, c.view === 'grid' ? 'Grid' : 'Platformer').click();
  await p.waitForFunction(() => document.querySelectorAll('.demo canvas').length >= 1);
  await wait(2500);
  const canvas: Locator = p.locator('.demo canvas').first();
  await canvas.scrollIntoViewIfNeeded();
  await wait(300);
  // Playwright's own video recorder needs a bundled ffmpeg; instead grab canvas frames while the scripted action runs, then encode with system ffmpeg.
  const t0 = Date.now();
  let n = 0;
  const action = c.run(p);
  while (Date.now() - t0 < c.seconds * 1000) {
    await canvas.screenshot({ path: join(TMP, `f${String(n++).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 90 });
  }
  await action;
  const fps = n / ((Date.now() - t0) / 1000);
  await ctx.close();
  const input = ['-framerate', fps.toFixed(2), '-i', join(TMP, 'f%04d.jpg')];
  ff(...input, '-vf', 'scale=480:-2:flags=neighbor', '-r', '24', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36', '-an', join(OUT, `${c.id}.webm`));
  ff(...input, '-vf', 'fps=12,scale=400:-2:flags=neighbor,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', '-loop', '0', join(OUT, `${c.id}.gif`));
  ff(...input, '-vf', 'select=eq(n\\,' + Math.floor(n / 2) + '),scale=480:-2:flags=neighbor', '-frames:v', '1', join(OUT, `${c.id}.png`));
  const size = (ext: string) => (statSync(join(OUT, `${c.id}.${ext}`)).size / 1024).toFixed(0);
  console.log(`${c.id}: ${n} frames @ ${fps.toFixed(1)} fps; webm ${size('webm')} KB, gif ${size('gif')} KB, png ${size('png')} KB`);
}

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
  try {
    for (const c of clips) await capture(browser, c);
  } finally { await browser.close(); rmSync(TMP, { recursive: true, force: true }); }

  // Manifest: keep entries captured by other steps (game footage slots), replace ours.
  const manifestPath = join(OUT, 'manifest.json');
  type Item = { id: string; title: string; caption: string; source: string; webm?: string; gif?: string; poster?: string };
  const prev: Item[] = existsSync(manifestPath) ? (JSON.parse(readFileSync(manifestPath, 'utf8')) as { items: Item[] }).items : [];
  const ours = new Set(clips.map((c) => c.id));
  const items: Item[] = [
    ...prev.filter((i) => !ours.has(i.id)),
    ...clips.map((c): Item => ({ id: c.id, title: c.title, caption: c.caption, source: 'playground', webm: `media/${c.id}.webm`, gif: `media/${c.id}.gif`, poster: `media/${c.id}.png` })),
  ];
  writeFileSync(manifestPath, JSON.stringify({ items }, null, 2) + '\n');
  console.log(`manifest: ${items.length} items`);
}
main().catch((e) => { console.error(e); process.exit(1); });
