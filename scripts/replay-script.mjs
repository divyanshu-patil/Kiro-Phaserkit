// Scripted input replay: hold right and jump at listed x positions (tiles, hold ms). Drives the real touch-input path.
// Usage: node scripts/replay-script.mjs <level> '<json [[x,holdMs],...]>' [seconds]
import { chromium } from 'playwright-core';
const [lvl, json, secs = '60'] = process.argv.slice(2);
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`http://localhost:3012/?level=${lvl}`);
await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 300);
const res = await p.evaluate(([script, limit]) => new Promise((resolve) => {
  const s = window.__dash, pad = s.pad, T = 18; let i = 0, t0 = performance.now(), log = [], lastD = 0, stall = 0, nextAssist = 0;
  window.__trace = []; s.run.debug.rt.on('player_damaged', (d) => { const q = s.run.debug.state(); log.push('dmg:' + d.cause + '@' + (q.x/T).toFixed(2) + ',' + (q.y/T).toFixed(2)); }); pad.touch('right', true);
  const tick = () => {
    const st = s.run.debug.state(), x = st.x / T;
    if (st.deaths + (3 - st.hearts) !== lastD) { lastD = st.deaths + (3 - st.hearts); log.push(`hurt@${x.toFixed(1)},${(st.y / T).toFixed(1)}`); }
    if (window.__trace && x > 24 && x < 33) window.__trace.push(`${x.toFixed(1)},${(st.y/T).toFixed(2)}`);
    if (st.status === 'won') { pad.touch('right', false); return resolve({ won: true, log, st }); }
    if (performance.now() - t0 > limit * 1000) { pad.touch('right', false); return resolve({ won: false, log, st, tr: window.__trace.filter((_, k) => k % 4 === 0).join(' ') }); }
    // stall assist (a human taps jump when blocked by a step): grounded and not moving for ~100 ms -> hop
    stall = (Math.abs(st.vx) < 60 && Math.abs(st.vy) < 70) ? stall + 1 : 0;
    if (stall > 6 && performance.now() > nextAssist) { nextAssist = performance.now() + 500; stall = 0; pad.touch('jump', true); setTimeout(() => pad.touch('jump', false), 380); }
    while (i < script.length && x >= script[i][0]) { const hold = script[i][1]; i++; pad.touch('jump', true); setTimeout(() => pad.touch('jump', false), hold); }
    requestAnimationFrame(tick);
  };
  tick();
}), [JSON.parse(json), Number(secs)]);
if (process.env.TRACE) console.log(res.tr);
console.log(JSON.stringify({ won: res.won, log: res.log, x: Math.round(res.st.x / 18), souls: res.st.souls, deaths: res.st.deaths, ms: Math.round(res.st.elapsedMs) }));
await b.close();
