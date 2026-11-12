// Authoring tool: plans an input replay for a level by randomized search between waypoints (see replay-lib.js), then verifies it
// from a fresh level start. Writes the program into scripts/replay-levels.json.
// Usage: node scripts/replay-plan.mjs <level> [baseUrl]
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { SEGMENTS } from './replay-segments.mjs';

const lvl = Number(process.argv[2]), base = process.argv[3] ?? 'http://localhost:3012';
const exe = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const lib = readFileSync(new URL('./replay-lib.js', import.meta.url), 'utf8');
const b = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });

async function open() {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log('pageerror', e.message));
  await p.goto(`${base}/?level=${lvl}`);
  await p.waitForFunction(() => window.__dash?.run?.debug.state().elapsedMs > 100);
  await p.evaluate(lib); await p.evaluate(() => window.__rp.init());
  return p;
}

const standing = (cx, cy) => `(st) => Math.abs(st.x - ${cx * 18 + 9}) <= 6 && Math.abs(st.y - ${(cy + 1) * 18}) <= 4 && Math.abs(st.vy) < 80`;
const segs = SEGMENTS[lvl];
const p = await open();
const program = []; const ends = []; let cum = 0;
for (const [i, seg] of segs.entries()) {
  console.log('   pre', JSON.stringify(await p.evaluate(() => { const q = window.__rp.state(); return [q.x, q.vx, q.elapsedMs, window.__rp.t, window.__rp.stray.length, window.__rp.stray[0]]; })));
  const spec = { maxSteps: 220, evals: 4000, dir: 1, seed: 7 + i, ...seg }; spec.evals = Math.min(spec.evals, 500);
  if (!seg.to) { spec.dir = 1; spec.tx = 0; spec.ty = 0; }
  if (seg.to) { spec.tx = seg.to[0] * 18 + 9; spec.ty = (seg.to[1] + 1) * 18; spec.pred ??= standing(...seg.to); if (seg.and) spec.pred = `(st, s) => (${spec.pred})(st, s) && (${seg.and})(st, s)`; spec.dir = seg.to[0] * 18 + 9 >= (await p.evaluate(() => window.__rp.state().x)) ? 1 : -1; }
  if (process.env.DBG && i === 5) { console.log(await p.evaluate(() => { const rp = window.__rp, q = () => { const t = rp.state(); return [t.x, t.vx, t.vy].join(','); }; const o = [q()]; const z = rp.snap(); o.push(q()); rp.step(1, 2, false); o.push(q()); rp.restore(z); o.push(q()); rp.step(1, 2, false); o.push(q()); rp.restore(z); o.push(q()); return o.join(' | '); })); }
  let r;
  if (seg.bot) {
    r = await p.evaluate((sp) => window.__rp.bot(sp), seg);
    console.log(`seg ${i} bot: ${r.ok ? 'ok ' + r.steps + ' steps' : 'FAILED'}`);
    if (!r.ok) { console.log('state', JSON.stringify(await p.evaluate(() => window.__rp.state()))); await b.close(); process.exit(1); }
    program.push(...r.prog); { const q = await p.evaluate(() => { const t = window.__rp.state(); return [t.x, t.y]; }); cum += r.prog.reduce((a, [n]) => a + n, 0); ends.push([cum, ...q, i]); }
    continue;
  }
  let tries = 0;
  const histLen = await p.evaluate(() => window.__rp.hist.length);
  let exact = !!seg.exact;
  for (let attempt = 0; attempt < 2; attempt++) {
    tries = 0;
    do { r = await p.evaluate((sp) => window.__rp.search(sp), { ...spec, exact, seed: spec.seed + tries * 101 }); tries++; if (!r.ok) console.log('   try', tries, r.why ?? '', r.best); } while (!r.ok && tries < (seg.optional ? 1 : (spec.retries ?? seg.retries ?? 2)));
    if (!r.ok) break;
    // the search ran on a possibly mutated world: rebuild the true one from history and check we really are where we planned
    const planned = await p.evaluate(() => { const q = window.__rp.state(); return [q.x, q.y]; });
    const got = await p.evaluate(() => { window.__rp.sync(); const q = window.__rp.state(); return [q.x, q.y]; });
    if (Math.abs(got[0] - planned[0]) <= 1 && Math.abs(got[1] - planned[1]) <= 1) break;
    console.log('   resync diverged (' + planned.map(Math.round) + ' vs ' + got.map(Math.round) + '): retrying exact');
    await p.evaluate((n) => window.__rp.sync(n), histLen);
    exact = true; spec.evals = Math.min(spec.evals, seg.exactEvals ?? 140); spec.retries = seg.exactRetries ?? 1; r = { ok: false, best: -2, evals: 0 };
  }
  console.log(`seg ${i} ${JSON.stringify(seg.to ?? seg.name)}: ${r.ok ? 'ok ' + r.steps + ' steps' : 'FAILED best=' + Math.round(r.best)} (evals ${r.evals})`);
  if (process.env.PROG && r.ok) console.log('   prog', JSON.stringify(r.prog));
  console.log('   at', JSON.stringify(await p.evaluate(() => { const q = window.__rp.state(); return [q.x, q.y, q.vx, q.vy, q.hearts]; })));
  if (!r.ok && seg.optional) { console.log('   (optional segment skipped)'); continue; }
  if (!r.ok) { console.log('state', JSON.stringify(await p.evaluate(() => window.__rp.state()))); await b.close(); process.exit(1); }
  program.push(...r.prog);
  { const q = await p.evaluate(() => { const t = window.__rp.state(); return [t.x, t.y]; }); cum += r.prog.reduce((a, [n]) => a + n, 0); ends.push([cum, ...q, i]); }
}
// merge adjacent equal entries
const merged = []; for (const [n, bits] of program) { const l = merged[merged.length - 1]; if (l && l[1] === bits) l[0] += n; else merged.push([n, bits]); }
await p.close();

// verify from a fresh start with full frames
const v = await open();
const res = await v.evaluate(([prog, ends]) => { const rp = window.__rp; let n = 0; const ep = new Map(ends.map((e) => [e[0], e])); const div = []; for (const [c, bits] of prog) { for (let i = 0; i < c; i++) { rp.step(1, bits, true); n++; if (ep.has(n) && !div.length) { const e = ep.get(n), q = rp.state(); if (Math.abs(q.x - e[1]) > 1 || Math.abs(q.y - e[2]) > 1) div.push(`seg ${e[3]} @${n}: planned ${e[1].toFixed(1)},${e[2].toFixed(1)} got ${q.x.toFixed(1)},${q.y.toFixed(1)}`); } if (rp.state().status === 'won') return { won: true, steps: n, st: rp.state(), div }; } } rp.step(120, 0, true); return { won: rp.state().status === 'won', steps: n, st: rp.state(), div }; }, [merged, ends]);
if (res.div?.length) console.log('DIVERGED', res.div[0]);
console.log('verify:', JSON.stringify({ won: res.won, steps: res.steps, seconds: (res.steps / 60).toFixed(1), hearts: res.st.hearts, deaths: res.st.deaths, souls: res.st.souls }));
if (res.won) {
  const file = new URL('./replay-levels.json', import.meta.url);
  const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  all[lvl] = { steps: res.steps, seconds: +(res.steps / 60).toFixed(1), souls: res.st.souls, deaths: res.st.deaths, program: merged };
  writeFileSync(file, JSON.stringify(all));
  console.log('saved level', lvl);
}
await b.close();
process.exit(res.won ? 0 : 2);
