// Waypoints for the replay planner: each segment is "reach standing cell [x, y]" (or a custom predicate). See replay-plan.mjs.
const plate = `(st, s) => s.run.debug.rt.handles().find((q) => q.comp === 'pressure-plate').props.pressed === true`;
const crateToPlate = `(st, s) => { const h = s.run.debug.rt.handles(); const c = h.find((q) => q.comp === 'crate'), p = h.find((q) => q.comp === 'pressure-plate'); return Math.abs(c.sprite.x - p.sprite.x) + Math.abs(st.x - c.sprite.x) * 0.1; }`;
const soul = (n, cx, cy) => ({ exact: true, optional: true, evals: 150, maxSteps: 200, pred: `(st) => st.souls >= ${n}`, guide: `(st) => Math.abs(st.x - ${cx * 18 + 9}) + 1.5 * Math.abs(st.y - ${cy * 18 + 18})` });
const onPlat = (y, xl, xr) => `(st) => Math.abs(st.y - ${y}) <= 4 && Math.abs(st.vy) < 80 && st.x >= ${xl} && st.x <= ${xr}`;
const doorOpen = (ch) => `(st, s) => s.run.debug.rt.handles().filter((q) => q.comp === 'door' && q.props.channel === '${ch}').some((q) => q.props.open === true)`;
const T = 18;
const wallGone = (cx) => `(st, s) => !s.run.debug.rt.handles().some((q) => q.comp === 'cracked-wall' && q.sprite.active && Math.round((q.sprite.x - 9) / 18) === ${cx})`;
/** Scripted barrel push: shove the barrel at column bx right until it lights, then back off until the cracked wall at column wx is gone. */
const pushBot = (bx, wx, limit, safeMin = 0) => ({ bot: true, maxSteps: 700, fn: `(st, s) => {
  const rt = s.run.debug.rt, M = (s.__push ??= { lit: false });
  const wall = rt.handles().some((q) => q.comp === 'cracked-wall' && q.sprite.active && Math.round((q.sprite.x - 9) / 18) === ${wx});
  if (rt.handles().some((q) => q.comp === 'explosive-barrel' && q.sprite.active && Math.abs(q.sprite.x - ${bx * 18}) < ${12 * 18} && q.props.ignited)) M.lit = true;
  if (!wall) return st.x < ${limit} && Math.abs(st.vy) < 80 ? (s.__push = null, null) : (st.x < ${safeMin} ? 2 : 1);
  return M.lit ? (st.x < ${safeMin} ? 0 : 1) : 2;
}` });
/** Closed-loop controller for hopping over floor torches: runs right, tap-hops cleanly under the ceiling and over the torch at column tx, lands at landX. */
const hopTorchBot = (tx, landX) => ({ bot: true, maxSteps: 300, fn: `(st, s) => {
  const targetX = ${landX * 18 + 9};
  if (st.x >= targetX && Math.abs(st.vy) < 80) return null;
  const torchX = ${tx * 18};
  if (st.x < torchX - 27) return 2;
  if (st.x < torchX - 12) return 2 | 4;
  return 2;
}` });
/** Closed-loop controller for moving platforms: hop to each mover when it is within reach, ride it, then step off to solid ground. */
const rideBot = () => ({ bot: true, maxSteps: 2500, fn: `(st, s) => {
  const M = (s.__chasm ??= { stage: 'ground', hold: 0, lastM2x: 0 });
  const mv = s.run.debug.movers;
  const m0 = mv[0], m1 = mv[1], m2 = mv[2];
  const grounded = Math.abs(st.vy) < 80;
  const m2MovingRight = m2.x >= M.lastM2x;
  M.lastM2x = m2.x;

  if (M.hold > 0) {
    M.hold--; return 2 | 4;
  }
  if (M.stage === 'ground') {
    if (st.x >= 715) { M.hold = 18; M.stage = 'jump_to_m0'; return 2 | 4; }
    return 2;
  }
  if (M.stage === 'jump_to_m0') {
    const onM0 = grounded && Math.abs(st.y - (m0.y - 9)) <= 4 && Math.abs(st.x - m0.x) < 30;
    if (onM0) { M.stage = 'on_m0'; return 0; }
    return 2;
  }
  if (M.stage === 'on_m0') {
    if (grounded && m0.x > 870 && m1.y >= 165) {
      if (st.x > m0.x + 8) { M.hold = 22; M.stage = 'jump_to_m1'; return 2 | 4; }
      return 2;
    }
    if (st.x < m0.x - 4) return 2;
    if (st.x > m0.x + 4) return 1;
    return 1; // face left to freeze the chasing ghost
  }
  if (M.stage === 'jump_to_m1') {
    const onM1 = grounded && Math.abs(st.y - (m1.y - 9)) <= 4 && Math.abs(st.x - m1.x) < 30;
    if (onM1) { M.stage = 'on_m1'; return 0; }
    return 2;
  }
  if (M.stage === 'on_m1') {
    if (grounded && m1.y < 175 && m2.x < 1150 && m2MovingRight) {
      if (st.x > m1.x + 6) { M.hold = 20; M.stage = 'jump_to_m2'; return 2 | 4; }
      return 2;
    }
    if (st.x < m1.x - 3) return 2;
    if (st.x > m1.x + 3) return 1;
    return 0;
  }
  if (M.stage === 'jump_to_m2') {
    const onM2 = grounded && Math.abs(st.y - (m2.y - 9)) <= 4 && Math.abs(st.x - m2.x) < 30;
    if (onM2) { M.stage = 'on_m2'; return 0; }
    if (st.x > m2.x + 5) return 1;
    if (st.x > m2.x) return 0;
    return 2;
  }
  if (M.stage === 'on_m2') {
    if (grounded && m2.x > 1195) {
      if (st.x > m2.x + 8) { M.hold = 20; M.stage = 'jump_to_ground'; return 2 | 4; }
      return 2;
    }
    if (st.x < m2.x - 4) return 2;
    if (st.x > m2.x + 4) return 1;
    return 0;
  }
  if (M.stage === 'jump_to_ground') {
    if (grounded && st.x >= 1278 && Math.abs(st.y - 216) <= 4) return null;
    return 2;
  }
  return 0;
}` });
/** Closed-loop controller for the elevator in Level 6: waits at edge of ground 100, jumps onto elevator when at bottom, rides it to top, walks into goal. */
const elevatorBot = () => ({ bot: true, maxSteps: 1500, fn: `(st, s) => {
  const elev = s.run.debug.movers[3];
  const grounded = Math.abs(st.vy) < 80;
  const M = (s.__elev ??= { stage: 'ground', hold: 0 });
  if (M.hold > 0) {
    M.hold--; return 2 | 4;
  }
  if (M.stage === 'ground') {
    if (st.x < 1800) return 2;
    if (elev.y > 220) {
      M.hold = 16; M.stage = 'jumping_to_elev'; return 2 | 4;
    }
    return st.x > 1805 ? 1 : (st.x < 1795 ? 2 : 0);
  }
  if (M.stage === 'jumping_to_elev') {
    const onElev = grounded && Math.abs(st.y - (elev.y - 9)) <= 4 && Math.abs(st.x - elev.x) < 25;
    if (onElev) { M.stage = 'on_elev'; return 0; }
    return 2;
  }
  if (M.stage === 'on_elev') {
    if (elev.y <= 105 && grounded) {
      M.stage = 'to_goal'; return 2;
    }
    if (st.x < elev.x - 3) return 2;
    if (st.x > elev.x + 3) return 1;
    return 0;
  }
  if (M.stage === 'to_goal') {
    if (st.status === 'won' || st.x >= 2070) return null;
    return 2;
  }
  return 0;
}` });
const barrelGuide = (bx, tx) => `(st, s) => { const b = s.run.debug.rt.handles().find((q) => q.comp === 'explosive-barrel' && q.sprite.active && Math.abs(q.sprite.x - ${bx * T}) < ${14 * T}); return b ? Math.abs(b.sprite.x - ${tx * T}) + Math.abs(st.x - b.sprite.x) * 0.2 : 0; }`;
export const SEGMENTS = {
  1: [{ to: [13, 12] }, { to: [24, 12] }, { to: [28, 12] }, { to: [35, 12] }, { to: [41, 12] }, { to: [48, 12] }, { to: [50, 11] }, { to: [53, 10] }, { to: [56, 9] }, { to: [60, 8] }, { to: [64, 9] }, { to: [70, 11] }].map((s) => ({ maxSteps: 150, evals: 300, ...s })),
  2: [{ pred: plate, guide: crateToPlate, maxSteps: 200 }, { to: [18, 14], and: plate, maxSteps: 220 }, { to: [21, 14] }, { to: [28, 14] }, { to: [34, 7], maxSteps: 200 }, soul(1, 45, 6), { to: [47, 11] }, soul(2, 49, 9), { to: [55, 14] }, { to: [63, 12] }, { to: [67, 11] }, { to: [73, 11] }, { to: [78, 5], maxSteps: 200 }, { to: [86, 6] }, { to: [93, 6] }].map((s) => ({ maxSteps: 160, evals: 800, ...s })),
  3: [{ to: [13, 12] }, { to: [24, 12], maxSteps: 260 }, { to: [31, 12] }, { to: [36, 12], maxSteps: 220 }, { to: [46, 12], maxSteps: 300 }, { to: [59, 12], maxSteps: 300 }, { to: [63, 9] }, { to: [72, 12] }, { to: [87, 11], maxSteps: 260 }, { to: [90, 9] }, { to: [93, 7] }, { to: [96, 5] }, { to: [98, 5] }].map((s) => ({ maxSteps: 160, evals: 800, ...s })),
  4: [{ to: [21, 14], maxSteps: 200 }, { to: [28, 14] }, { pred: plate, guide: crateToPlate, maxSteps: 320, evals: 1500 }, { to: [43, 14], and: doorOpen('A'), maxSteps: 260 }, { to: [46, 14] }, { to: [57, 14], maxSteps: 220 }, { to: [64, 14] }, { to: [70, 14], maxSteps: 200 }, { to: [78, 14], maxSteps: 220 }, { pred: plate, guide: crateToPlate, maxSteps: 360, evals: 1500 }, { to: [98, 14], and: doorOpen('B'), maxSteps: 260 }, { to: [101, 14] }, { to: [103, 11] }, { to: [110, 8] }, { to: [105, 5] }, { to: [112, 2] }].map((s) => ({ maxSteps: 170, evals: 800, ...s })),
  6: [{ to: [11, 14] }, { to: [20, 14], maxSteps: 120 }, { to: [30, 14], maxSteps: 200 }, { to: [40, 14] }, rideBot(), { to: [88, 13] }, { to: [98, 13], maxSteps: 200 }, elevatorBot()].map((s) => ({ maxSteps: 170, evals: 800, ...s })),
  7: [{ to: [27, 16], maxSteps: 400, evals: 1500 }, { to: [29, 16], and: doorOpen('M'), maxSteps: 120 }, { to: [33, 13] }, { to: [40, 10] }, { to: [47, 7] }, { to: [53, 7] }, { to: [62, 7] }, { to: [72, 7], maxSteps: 260 }, { to: [83, 7] }, { to: [90, 16], maxSteps: 260 }, { to: [94, 16] }, { to: [102, 16], maxSteps: 240 }, { to: [106, 13] }, { to: [112, 10] }, { to: [117, 7] }, { to: [118, 7] }].map((s) => ({ maxSteps: 170, evals: 800, ...s })),
  5: [pushBot(12, 20, 16 * 18), hopTorchBot(19, 22), { to: [33, 14], maxSteps: 220 }, { to: [36, 11] }, { to: [44, 14], maxSteps: 200 }, { to: [50, 14] }, pushBot(52, 56, 53 * 18, 51 * 18), hopTorchBot(55, 58), { to: [65, 14], maxSteps: 300, exactEvals: 600, exactRetries: 2 }, { to: [70, 14] }, { to: [76, 13], maxSteps: 220 }, { to: [81, 11] }, { to: [86, 9] }, { to: [91, 7] }, { to: [106, 7], maxSteps: 220 }].map((s) => ({ maxSteps: 170, evals: 800, ...s })),
  8: [{ to: [30, 12], maxSteps: 400, exact: true, evals: 100 }, {
    bot: true, maxSteps: 6000,
    fn: `(st, s) => {
      const b = st.foes.find((f) => f.kind === 'gravedigger'); if (!b || !b.alive) return null;
      const M = (s.__m ??= { mode: 'approach', t: 0 }); M.t++;
      const dx = b.x - st.x;
      if (M.mode === 'approach') { if (b.state === 'telegraph' && dx < 60) { M.mode = 'flee'; M.t = 0; return 1; } if (dx > 34) return 2; if (dx < 14) return 1; return 0; }
      if (M.mode === 'flee') { if (M.t > 170) { M.mode = 'wait'; M.t = 0; } return 1 | (M.t % 30 < 12 ? 4 : 0); } // hop: a barrel may have landed right beside us
      if (M.t > 90 && b.state !== 'hurt') M.mode = 'approach';
      return 0;
    }`,
  }, { bot: true, maxSteps: 600, fn: `(st) => st.status === 'won' ? null : 2` }].map((s) => ({ maxSteps: 170, evals: 800, ...s })),
};
