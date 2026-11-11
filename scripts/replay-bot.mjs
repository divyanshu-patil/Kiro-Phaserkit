// Reactive platforming bot for Graveyard Dash: drives the real input path (touch commands) from level data.
// It only runs right and jumps over walls/gaps, so it proves pure-platforming levels; puzzle levels need scripted segments.
// Usage: node scripts/replay-bot.mjs <level 1-8> [seconds] [baseUrl]
import { chromium } from 'playwright-core';
const [lvl = '1', secs = '90', base = 'http://localhost:3012'] = process.argv.slice(2);
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(`${base}/?level=${lvl}`);
await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 300);
const res = await p.evaluate(async (limit) => {
  const s = window.__dash, lv = s.registry.get('dash').levels[s.index], T = 18, pad = s.pad;
  const solid = (x, y) => '#IBX='.includes(lv.tiles[y]?.[x] ?? '.');
  let held = { right: false, jump: false }, jumpUntil = 0, best = 0;
  const set = (k, v) => { if (held[k] !== v) { held[k] = v; pad.touch(k, v); } };
  return await new Promise((resolve) => {
    const t0 = performance.now();
    const tick = () => {
      const st = s.run.debug.state(), cx = Math.floor(st.x / T), cy = Math.floor((st.y - 4) / T), now = performance.now();
      best = Math.max(best, st.x);
      if (st.status === 'won') { set('right', false); set('jump', false); return resolve({ won: true, secs: (now - t0) / 1000, ...st }); }
      if (now - t0 > limit * 1000) { set('right', false); set('jump', false); return resolve({ won: false, best: Math.round(best / T), goal: lv.goal.x, ...st }); }
      set('right', true);
      const wall = solid(cx + 1, cy) || solid(cx + 1, cy - 1);
      const gap = !solid(cx + 1, cy + 1) && !solid(cx + 2, cy + 1) && !solid(cx + 1, cy + 2);
      const grounded = Math.abs(st.vy) < 70;
      if (grounded && (wall || gap) && now > jumpUntil) { jumpUntil = now + 450; set('jump', false); setTimeout(() => set('jump', true), 20); }
      if (now > jumpUntil - 150 && held.jump && now > jumpUntil - 300) set('jump', false);
      requestAnimationFrame(tick);
    };
    tick();
  });
}, Number(secs));
console.log(`level ${lvl}:`, JSON.stringify({ won: res.won, secs: res.secs?.toFixed?.(1), x: Math.round(res.x), hearts: res.hearts, deaths: res.deaths, best: res.best, goal: res.goal }));
await b.close();
