// Screenshots of specific mechanics by replaying the recorded programs (scripts/replay-levels.json) with full frames.
// Usage: node scripts/dash-mechanics.mjs [baseUrl]   (needs the dev server and a recorded replay for each level used)
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:3012';
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const lib = readFileSync(new URL('./replay-lib.js', import.meta.url), 'utf8');
const replays = JSON.parse(readFileSync(new URL('./replay-levels.json', import.meta.url), 'utf8'));
mkdirSync('docs/screenshots', { recursive: true });
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });

/** Replay level `lvl` until `until(state, rp)` is true (evaluated each step), then step `after` more frames and screenshot. */
async function shot(lvl, name, until, after = 0, viewport = { width: 1280, height: 720 }) {
  const p = await b.newPage({ viewport });
  await p.goto(`${base}/?level=${lvl}`);
  await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 100);
  await p.evaluate(lib); await p.evaluate(() => window.__rp.init());
  const hit = await p.evaluate(([prog, cond, after]) => {
    const rp = window.__rp, f = new Function('st', 'rp', 'return (' + cond + ')(st, rp)'); let n = 0;
    for (const [c, bits] of prog) for (let i = 0; i < c; i++) { rp.step(1, bits, true); n++; if (f(rp.state(), rp)) { rp.step(after, bits, true); return n; } }
    return -1;
  }, [replays[lvl].program, until, after]);
  await p.waitForTimeout(150);
  if (hit >= 0) await p.screenshot({ path: `docs/screenshots/dash-${name}.png` });
  console.log(name, hit >= 0 ? `captured at step ${hit}` : 'CONDITION NEVER MET');
  await p.close();
}
const evt = (type) => `(st, rp) => { rp.ev ??= {}; if (!rp.hooked) { rp.hooked = true; rp.s.run.debug.rt.on('${type}', () => { rp.ev['${type}'] = true; }); } return !!rp.ev['${type}']; }`;
await shot(2, 'spring', evt('launched'), 12);
await shot(6, 'portal', evt('teleported'), 8);
await shot(7, 'magnet', `(st, rp) => rp.s.run.debug.rt.handles().some((q) => q.comp === 'pressure-plate' && q.props.pressed)`, 10);
await shot(8, 'boss-defeated', `(st) => st.bossHp === 0`, 40);
await shot(3, 'ice-water', `(st) => st.x > ${56 * 18}`, 0);
await b.close();
