// Page-side replay toolkit for Graveyard Dash (evaluated in the browser; needs the dev build, which exposes window.__dash).
// Deterministic: the loop is stopped and the fixed-step simulation is advanced by hand with scripted inputs.
// Input bits: 1 = left, 2 = right, 4 = jump held (a jump press is the rising edge of bit 4).
(() => {
  const s = window.__dash, world = s.physics.world, DT = 1000 / 60;
  const rp = { t: 0, bits: 0, prevJump: false, s };
  rp.stray = []; world.on('worldstep', () => { if (!rp.inStep) rp.stray.push(new Error().stack.split('\n').slice(2, 9).join(' | ')); });
  rp.init = () => {
    s.game.loop.stop();
    s.registry.get('dash').bridge.send({ type: 'restart' }); rp.t = 0; // a fresh level at step 0: planning and verification start identically
    s.pad.read = () => { const b = rp.bits, j = !!(b & 4), r = { left: !!(b & 1), right: !!(b & 2), jumpPressed: j && !rp.prevJump, jumpHeld: j }; rp.prevJump = j; return r; };
  };
  rp.state = () => s.run.debug.state();
  rp.hist = []; rp.exact = false;
  // Fast mode snapshots the player/loose bodies/enemies; exact mode (for segments that destroy things: souls, barrels, walls)
  // restores by restarting the level and replaying the committed history, which is slower but always faithful.
  rp.snap = () => ({ k: rp.exact ? null : s.run.debug.snapshot(), t: rp.t, prev: rp.prevJump, h: rp.exact ? rp.hist.map((e) => [e[0], e[1]]) : null });
  rp.restore = (z) => {
    if (z.h) { s.registry.get('dash').bridge.send({ type: 'restart' }); rp.t = 0; rp.prevJump = false; for (const [n, b] of z.h) rp.step(n, b, false); return; }
    s.run.debug.restore(z.k); rp.t = z.t; rp.prevJump = z.prev;
    const q = s.run.debug.state(); if (Math.abs(q.x - z.k.p.x) > 0.01 || Math.abs(q.vx - z.k.p.vx) > 0.01) throw new Error('restore mismatch');
  };
  /** Advance n fixed steps with inputs `bits`. fast = physics only (planning); otherwise a full frame (scene timers, tweens, render). */
  rp.step = (n, bits, full) => { rp.bits = bits; rp.inStep = true; try { for (let i = 0; i < n; i++) { world._elapsed = 0; rp.t += DT; if (full) s.game.step(rp.t, DT); else { world.update(rp.t, DT); world.postUpdate(); } } } finally { rp.inStep = false; } };
  /** Rebuild the true world: restart the level and replay everything committed so far. */
  rp.sync = (len) => { if (len !== undefined) rp.hist.length = len; s.registry.get('dash').bridge.send({ type: 'restart' }); rp.t = 0; rp.prevJump = false; for (const [n, b] of rp.hist) rp.step(n, b, false); };
  rp.run = (prog, full) => { for (const [n, b] of prog) { rp.step(n, b, full); rp.hist.push([n, b]); } };
  rp.restart = () => { s.run.destroy(); s.run = undefined; s.scene.get ? 0 : 0; };

  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const expand = (g, L) => { // genome -> per-step bits
    const out = new Array(L).fill(0);
    let i = 0; for (const [dir, dur] of g.dirs) { for (let k = 0; k < dur && i < L; k++, i++) out[i] = dir === 1 ? 2 : dir === -1 ? 1 : 0; }
    for (; i < L; i++) out[i] = g.dirs.length ? (g.dirs[g.dirs.length - 1][0] === 1 ? 2 : g.dirs[g.dirs.length - 1][0] === -1 ? 1 : 0) : 0;
    for (const [at, hold] of g.jumps) for (let k = at; k < Math.min(L, at + hold); k++) out[k] |= 4;
    return out;
  };
  const rnd = (r, a, b) => a + Math.floor(r() * (b - a + 1));
  const randGenome = (r, L, dir) => ({
    dirs: Array.from({ length: rnd(r, 1, 3) }, (_, i) => [r() < 0.8 ? dir : r() < 0.5 ? 0 : -dir, rnd(r, 10, Math.max(12, L / 2))]),
    jumps: Array.from({ length: rnd(r, 0, 4) }, () => [rnd(r, 0, L - 10), rnd(r, 3, 30)]),
  });
  const mutate = (r, g, L, dir) => {
    const c = JSON.parse(JSON.stringify(g)), m = r();
    if (m < 0.35 && c.jumps.length) { const j = c.jumps[rnd(r, 0, c.jumps.length - 1)]; j[0] = Math.max(0, Math.min(L - 4, j[0] + rnd(r, -8, 8))); j[1] = Math.max(2, Math.min(40, j[1] + rnd(r, -6, 6))); }
    else if (m < 0.5) c.jumps.push([rnd(r, 0, L - 10), rnd(r, 3, 30)]);
    else if (m < 0.6 && c.jumps.length) c.jumps.splice(rnd(r, 0, c.jumps.length - 1), 1);
    else if (m < 0.85 && c.dirs.length) { const d = c.dirs[rnd(r, 0, c.dirs.length - 1)]; d[1] = Math.max(1, d[1] + rnd(r, -10, 10)); if (r() < 0.2) d[0] = r() < 0.6 ? dir : r() < 0.5 ? 0 : -dir; }
    else c.dirs.push([r() < 0.7 ? dir : 0, rnd(r, 5, 40)]);
    return c;
  };
  const rle = (arr) => { const out = []; for (const b of arr) { const l = out[out.length - 1]; if (l && l[1] === b) l[0]++; else out.push([1, b]); } return out; };

  /**
   * Find an input program that satisfies `pred(state)` (checked every step; must not lose hearts, must not fall out of the world).
   * spec: { tx, ty (px target, used for guidance), pred (function string), maxSteps, evals, seed, dir (+1/-1) }
   * On success the program is APPLIED (state advances) and returned as run-length [[n,bits],...].
   */
  rp.search = (spec) => {
    rp.exact = !!spec.exact;
    const L = spec.maxSteps ?? 240, evals = spec.evals ?? 3000, dir = spec.dir ?? 1, r = rng(spec.seed ?? 1);
    const pred = new Function('st', 's', 'return (' + spec.pred + ')(st, s)');
    const st0 = rp.state(); const start = rp.snap(), h0 = rp.state().hearts, H = s.registry.get('dash').levels[rp.state().levelIndex].tiles.length * 18;
    const guide = spec.guide ? new Function('st', 's', 'return (' + spec.guide + ')(st, s)') : (st) => Math.abs(st.x - spec.tx) + 1.5 * Math.abs(st.y - spec.ty);
    const trial = (g) => {
      rp.restore(start);
      const bits = expand(g, L); let best = 1e9, bestAt = 0;
      for (let i = 0; i < L; i++) {
        rp.step(1, bits[i], false);
        const st = rp.state();
        if (st.hearts < h0 || st.y > H + 30) return { score: best + 500, ok: false };
        const sc = guide(st, s); if (sc < best) { best = sc; bestAt = i; }
        if (pred(st, s)) return { score: -1, ok: true, len: i + 1, bits: bits.slice(0, i + 1), fin: [st.x, st.y, st.vx, st.vy] };
      }
      return { score: best, ok: false };
    };
    let pop = []; let n = 0;
    const consider = (g) => { const t = trial(g); n++; pop.push({ g, t }); };
    for (let i = 0; i < 60; i++) consider(randGenome(r, L, dir));
    while (n < evals) {
      pop.sort((a, b) => a.t.score - b.t.score);
      if (pop[0].t.ok) break;
      pop = pop.slice(0, 20);
      for (let k = 0; k < 40 && n < evals; k++) consider(mutate(r, pop[rnd(r, 0, Math.min(5, pop.length - 1))].g, L, dir));
    }
    pop.sort((a, b) => a.t.score - b.t.score);
    const w = pop[0];
    if (!w.t.ok) { rp.restore(start); rp.exact = false; return { ok: false, evals: n, best: w.t.score, st0: [st0.x, st0.vx], snapP: start.k?.p.x }; }
    rp.restore(start);
    const prog = rle(w.t.bits); rp.run(prog, false); rp.exact = false;
    if (!pred(rp.state(), s)) return { ok: false, evals: n, best: -1, why: 'apply diverged from trial', st: rp.state(), prog, fin: w.t.fin };
    return { ok: true, evals: n, prog, steps: w.t.len, st0: [st0.x, st0.vx] };
  };
  /** Closed-loop controller for scripted fights: fn(state, scene) returns input bits, or null when done. Recorded as a normal program. */
  rp.bot = (spec) => {
    const fn = new Function('st', 's', 'return (' + spec.fn + ')(st, s)'); const bits = []; let done = false;
    for (let i = 0; i < (spec.maxSteps ?? 3000); i++) { const b = fn(rp.state(), s); if (b === null) { done = true; break; } rp.step(1, b, false); bits.push(b); }
    const prog = rle(bits); for (const e of prog) rp.hist.push(e);
    return { ok: done, prog, steps: bits.length, evals: 0, best: 0 };
  };
  window.__rp = rp;
})();
