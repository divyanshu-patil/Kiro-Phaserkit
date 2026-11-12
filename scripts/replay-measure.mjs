// Measures the REAL in-game jump capability (apex, range, spring launch) in the browser. node scripts/replay-measure.mjs
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:3012';
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const lib = readFileSync(new URL('./replay-lib.js', import.meta.url), 'utf8');
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
async function open(level) {
  const p = await b.newPage(); await p.goto(`${base}/?level=${level}`);
  await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 100);
  await p.evaluate(lib); await p.evaluate(() => window.__rp.init()); return p;
}
const out = {};
let p = await open(1);
out.jump = await p.evaluate(() => {
  const rp = window.__rp, res = {}; rp.step(5, 0);
  const z = rp.snap();
  for (const hold of [6, 12, 20, 60]) { rp.restore(z); const y0 = rp.state().y; let top = y0; rp.step(hold, 4); for (let i = 0; i < 90; i++) { rp.step(1, 0); top = Math.min(top, rp.state().y); } res['standing hold' + hold + 'f apex px'] = Math.round(y0 - top); }
  // running jump on flat ground (level 1 x<12): distance travelled at takeoff height until landing back
  for (const hold of [12, 60]) { rp.restore(z); rp.step(30, 2); const x0 = rp.state().x, y0 = rp.state().y; rp.step(hold, 2 | 4); let x1 = x0, top = y0; for (let i = 0; i < 120; i++) { rp.step(1, 2); const q = rp.state(); top = Math.min(top, q.y); x1 = q.x; if (i > 3 && q.y >= y0 - 0.5 && Math.abs(q.vy) < 80) break; } res['running hold' + hold + 'f range px'] = Math.round(x1 - x0); res['running hold' + hold + 'f apex px'] = Math.round(y0 - top); }
  return res;
});
await p.close();
p = await open(2);
out.spring = await p.evaluate(() => {
  const rp = window.__rp, res = {}, h = rp.s.run.debug.rt.handles().find((q) => q.comp === 'spring');
  const sx = h.sprite.x, sy = h.sprite.y; // spring cell centre
  for (const power of [1, 2, 3, 4, 5]) { h.props.power = power; rp.s.run.debug.teleport(Math.floor(sx / 18), Math.floor(sy / 18)); rp.step(2, 0); let top = 1e9; const y0 = rp.state().y; for (let i = 0; i < 200; i++) { rp.step(1, 0); top = Math.min(top, rp.state().y); } res['power' + power + ' apex px (no jump hold)'] = Math.round(y0 - top); }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await b.close();
