// Replays the recorded input programs (scripts/replay-levels.json) in the real browser and checks each reaches the goal gate.
// The simulation is stepped deterministically with full frames (scene, physics, tweens, rendering); inputs go through the game's
// real input reader. Usage: node scripts/replay-script.mjs all|<level>... [--live] [--base=http://localhost:3012]
//   --live  plays the program in real time (rAF) instead, which is what a video recording of a run uses.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2), base = (args.find((a) => a.startsWith('--base=')) ?? '--base=http://localhost:3012').slice(7), live = args.includes('--live');
const replays = JSON.parse(readFileSync(new URL('./replay-levels.json', import.meta.url), 'utf8'));
const levels = args.filter((a) => /^\d$|^all$/.test(a)).flatMap((a) => (a === 'all' ? Object.keys(replays) : [a]));
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const lib = readFileSync(new URL('./replay-lib.js', import.meta.url), 'utf8');
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let failed = 0;
for (const l of levels) {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  await p.goto(`${base}/?level=${l}`);
  await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 100);
  await p.evaluate(lib); await p.evaluate(() => window.__rp.init());
  const par = await p.evaluate((l) => window.__dash.registry.get('dash').levels[l - 1].meta.parSeconds, Number(l));
  const r = await p.evaluate((prog) => {
    const rp = window.__rp; let n = 0;
    for (const [c, bits] of prog) for (let i = 0; i < c; i++) { rp.step(1, bits, true); n++; const st = rp.state(); if (st.status === 'won') return { won: true, n, st }; }
    rp.step(60, 0, true); return { won: rp.state().status === 'won', n, st: rp.state() };
  }, replays[l].program);
  const secs = (r.n / 60).toFixed(1);
  console.log(`level ${l}: ${r.won ? 'GOAL' : 'NOT REACHED'} in ${secs}s (par ${par}s), souls ${r.st.souls}, hearts ${r.st.hearts}, deaths ${r.st.deaths}`);
  if (!r.won) failed++;
  await p.close();
}
await b.close();
process.exit(failed ? 1 : 0);
