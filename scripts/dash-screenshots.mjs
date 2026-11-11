// Captures Graveyard Dash screenshots with playwright-core + system Chrome. Run the dev server first:
//   npm run dev -w apps/platformer -- --port 3012   then   node scripts/dash-screenshots.mjs [baseUrl]
import { chromium } from 'playwright-core';
const base = process.argv[2] ?? 'http://localhost:3012';
const out = 'docs/screenshots/dash-';
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const logs = [];
async function page(viewport, url) {
  const p = await b.newPage({ viewport });
  p.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) logs.push(m.text()); });
  p.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await p.goto(base + url);
  return p;
}
const ready = (p) => p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 400);
const tp = (p, x, y) => p.evaluate(([x, y]) => window.__dash.run.debug.teleport(x, y), [x, y]);
const D = { width: 1280, height: 720 };

let p = await page(D, '/');
await p.waitForTimeout(1500); await p.screenshot({ path: out + 'title.png' });
await p.click('[data-testid=select-btn]'); await p.waitForTimeout(900); await p.screenshot({ path: out + 'level-select.png' }); await p.close();

p = await page(D, '/?level=1'); await ready(p);
await p.keyboard.down('ArrowRight'); await p.waitForTimeout(700); await p.keyboard.press('Space'); await p.waitForTimeout(1500); await p.keyboard.up('ArrowRight');
await p.screenshot({ path: out + 'gameplay.png' });
await p.keyboard.press('Escape'); await p.waitForTimeout(500); await p.screenshot({ path: out + 'pause.png' }); await p.keyboard.press('Escape');
await p.evaluate(() => window.__dash.registry.get('dash').levels[0].goal).then(async (g) => { await tp(p, g.x, g.y); });
await p.waitForTimeout(2600); await p.screenshot({ path: out + 'victory.png' }); await p.close();

p = await page(D, '/?level=5'); await ready(p);
await tp(p, 9, 14); await p.keyboard.down('ArrowRight');
await p.evaluate(() => { window.__boom = false; window.__dash.run.debug.rt.on('exploded', () => { window.__boom = true; }); });
await p.waitForFunction(() => window.__boom, null, { timeout: 8000 }); await p.waitForTimeout(120); await p.screenshot({ path: out + 'explosion.png' }); await p.keyboard.up('ArrowRight'); await p.close();

p = await page(D, '/?level=8'); await ready(p);
await tp(p, 36, 12); await p.waitForTimeout(2200); await p.screenshot({ path: out + 'boss.png' }); await p.close();

p = await page({ width: 390, height: 780 }, '/?level=2'); await ready(p); await p.waitForTimeout(1200); await p.screenshot({ path: out + 'mobile.png' }); await p.close();
await b.close();
console.log('console errors:', logs.length ? logs : 'none');
