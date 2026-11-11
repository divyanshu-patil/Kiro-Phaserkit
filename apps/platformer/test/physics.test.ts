import { describe, it, expect } from 'vitest';
import { PHYSICS, stepPlayer, initialPlayer, jumpApexHeight, maxJumpDistance, type MoveInput, type PlayerState } from '../src/game/physics.js';

const none: MoveInput = { left: false, right: false, jumpPressed: false, jumpHeld: false };
const DT = 1000 / 60;
// Test harness floor at y = 0 (collision is the caller's job).
function sim(s: PlayerState, inputs: (i: number) => MoveInput, frames: number, floor = 0) {
  const trace: PlayerState[] = [];
  for (let i = 0; i < frames; i++) {
    s = stepPlayer(s, inputs(i), DT);
    if (s.y >= floor && s.vy >= 0) { s = { ...s, y: floor, vy: 0, onGround: true }; } else s = { ...s, onGround: false };
    trace.push(s);
  }
  return trace;
}
const grounded = (): PlayerState => ({ ...initialPlayer(), onGround: true });

describe('physics', () => {
  it('uses the design numbers', () => {
    expect(PHYSICS).toMatchObject({ gravity: 1600, runAccel: 1800, maxRun: 220, jumpV: -520, coyoteMs: 90, bufferMs: 110, iFramesMs: 900, maxFall: 700, tile: 18 });
  });
  it('accelerates to max run and drags to a stop', () => {
    const run = sim(grounded(), () => ({ ...none, right: true }), 30);
    expect(run[run.length - 1].vx).toBe(PHYSICS.maxRun);
    const stop = sim({ ...run[run.length - 1] }, () => none, 30);
    expect(stop[stop.length - 1].vx).toBe(0);
  });
  it('air control is reduced', () => {
    const a = stepPlayer({ ...initialPlayer(), onGround: false }, { ...none, right: true }, 100);
    const g = stepPlayer(grounded(), { ...none, right: true }, 100);
    expect(a.vx / g.vx).toBeCloseTo(PHYSICS.airControl, 5);
  });
  it('coyote: can jump shortly after leaving a ledge, not after the window', () => {
    const off = (waitMs: number) => {
      let s = stepPlayer(grounded(), none, DT); // last grounded frame arms coyote
      s = { ...s, onGround: false };
      for (let t = 0; t < waitMs; t += DT) s = { ...stepPlayer(s, none, DT), onGround: false };
      return stepPlayer(s, { ...none, jumpPressed: true, jumpHeld: true }, DT);
    };
    expect(off(50).vy).toBeLessThan(-400);
    expect(off(PHYSICS.coyoteMs + 40).vy).toBeGreaterThan(-100);
  });
  it('buffer: a press just before landing jumps on landing; too early does not', () => {
    const land = (earlyMs: number) => {
      let s: PlayerState = { ...initialPlayer(), onGround: false, vy: 300 };
      s = stepPlayer(s, { ...none, jumpPressed: true, jumpHeld: true }, DT);
      for (let t = DT; t < earlyMs; t += DT) s = stepPlayer(s, { ...none, jumpHeld: true }, DT);
      return stepPlayer({ ...s, onGround: true }, { ...none, jumpHeld: true }, DT);
    };
    expect(land(60).vy).toBeLessThan(-400);
    expect(land(PHYSICS.bufferMs + 60).vy).toBeGreaterThanOrEqual(0);
  });
  it('variable jump: releasing early cuts the jump', () => {
    const peak = (holdFrames: number) => {
      const t = sim(grounded(), (i) => ({ ...none, jumpPressed: i === 0, jumpHeld: i < holdFrames }), 80);
      return -Math.min(...t.map((s) => s.y));
    };
    const full = peak(80), tap = peak(2);
    expect(tap).toBeLessThan(full * 0.5);
    expect(full).toBeGreaterThan(40);
  });
  it('apex height is about v^2/2g', () => {
    const t = sim(grounded(), (i) => ({ ...none, jumpPressed: i === 0, jumpHeld: true }), 80);
    const apex = -Math.min(...t.map((s) => s.y));
    expect(jumpApexHeight()).toBeCloseTo(84.5, 0);
    expect(Math.abs(apex - jumpApexHeight()) / jumpApexHeight()).toBeLessThan(0.03);
    expect(maxJumpDistance(220)).toBeCloseTo(143, 0);
  });
  it('caps fall speed', () => {
    const t = sim({ ...initialPlayer(0, -5000) }, () => none, 200, 0);
    expect(Math.max(...t.map((s) => s.vy))).toBe(PHYSICS.maxFall);
  });
  it('conveyor momentum carries into a jump', () => {
    const j = stepPlayer(grounded(), { ...none, jumpPressed: true, jumpHeld: true }, DT, { conveyorVx: 120 });
    expect(j.vx).toBe(120);
  });
  it('is deterministic', () => {
    const inp = (i: number): MoveInput => ({ left: i % 40 > 30, right: i % 40 <= 30, jumpPressed: i % 25 === 0, jumpHeld: i % 25 < 12 });
    expect(sim(grounded(), inp, 300)).toEqual(sim(grounded(), inp, 300));
  });
});
