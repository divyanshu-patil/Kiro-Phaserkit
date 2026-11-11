import { describe, it, expect } from 'vitest';
import { createEnemy, stepEnemy, TELEGRAPH_MS, ENEMY, type EnemyState, type EnemyCtx, type EnemyResult, type PlayerView } from '../src/game/enemies.js';

const DT = 1000 / 60;
/** Run until `frames`, return log. `player` may be a function of time. */
function run(e: EnemyState, player: PlayerView | ((ms: number) => PlayerView), frames: number, hits?: (i: number) => EnemyCtx['hits']) {
  const log: EnemyResult[] = [];
  for (let i = 0; i < frames; i++) {
    const p = typeof player === 'function' ? player(i * DT) : player;
    const res = stepEnemy(e, { player: p, dtMs: DT, hits: hits?.(i) });
    e = res.enemy; log.push(res);
  }
  return log;
}
/** Longest contiguous telegraph (non-damaging) time preceding first damaging frame. */
function telegraphBeforeDamage(log: EnemyResult[]) {
  const first = log.findIndex((r) => r.damaging);
  expect(first).toBeGreaterThan(0);
  let ms = 0;
  for (let i = first - 1; i >= 0 && ['telegraph', 'windup', 'glow'].includes(log[i].anim); i--) ms += DT;
  return ms;
}

describe('bat', () => {
  it('flies a sine wave around home', () => {
    const log = run(createEnemy('bat', 100, 50), { x: 500, y: 50, facing: 1 }, 120);
    const ys = log.map((r) => r.enemy.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(ENEMY.bat.amp);
    expect(log.every((r) => !r.damaging)).toBe(true);
  });
  it('telegraphs >= 350ms before swooping at a player below', () => {
    const log = run(createEnemy('bat', 100, 50), { x: 110, y: 130, facing: 1 }, 120);
    expect(log.some((r) => r.events.some((e) => e.type === 'telegraph'))).toBe(true);
    expect(telegraphBeforeDamage(log)).toBeGreaterThanOrEqual(TELEGRAPH_MS - DT);
    expect(log.find((r) => r.damaging)!.anim).toBe('swoop');
  });
  it('does not swoop when the player is above or far', () => {
    expect(run(createEnemy('bat', 100, 50), { x: 110, y: 10, facing: 1 }, 200).some((r) => r.damaging)).toBe(false);
    expect(run(createEnemy('bat', 100, 50), { x: 400, y: 130, facing: 1 }, 200).some((r) => r.damaging)).toBe(false);
  });
  it('stomp defeats, crystal stuns', () => {
    const d = run(createEnemy('bat', 0, 0), { x: 0, y: 0, facing: 1 }, 2, () => ['stomp']);
    expect(d[0].events.map((e) => e.type)).toContain('defeated');
    const s = run(createEnemy('bat', 0, 0), { x: 400, y: 0, facing: 1 }, 5, (i) => (i === 0 ? ['crystal'] : undefined));
    expect(s[0].events.map((e) => e.type)).toContain('stunned');
    expect(s[4].enemy.state).toBe('stunned');
  });
});

describe('skeleton', () => {
  it('patrols, then winds up 350ms before charging', () => {
    const e = createEnemy('skeleton', 200, 100); // facing -1
    const log = run(e, { x: 150, y: 100, facing: 1 }, 120);
    expect(log[0].anim).toBe('walk');
    expect(telegraphBeforeDamage(log)).toBeGreaterThanOrEqual(TELEGRAPH_MS - DT);
    expect(log.find((r) => r.damaging)!.vel.x).toBeLessThan(0);
  });
  it('is stompable (even while charging) and dies to explosion', () => {
    const log = run(createEnemy('skeleton', 200, 100), { x: 150, y: 100, facing: 1 }, 60);
    expect(log.every((r) => r.stompable)).toBe(true);
    for (const h of ['stomp', 'explosion'] as const) {
      expect(run(createEnemy('skeleton', 0, 0), { x: 90, y: 0, facing: 1 }, 1, () => [h])[0].enemy.alive).toBe(false);
    }
  });
  it('crystal stun interrupts a charge and recovers', () => {
    const log = run(createEnemy('skeleton', 200, 100), { x: 150, y: 100, facing: 1 }, 200, (i) => (i === 40 ? ['crystal'] : undefined));
    expect(log[40].enemy.state).toBe('stunned');
    expect(log[40].damaging).toBe(false);
    expect(log[199].enemy.state).not.toBe('stunned');
  });
});

describe('ghost', () => {
  const away = (x: number): PlayerView => ({ x, y: 100, facing: -1 }); // ghost to the right, player faces left
  it('stays frozen while looked at', () => {
    const log = run(createEnemy('ghost', 200, 100), { x: 100, y: 100, facing: 1 }, 200);
    expect(log.every((r) => !r.damaging && Math.abs(r.vel.x) < 1)).toBe(true);
    expect(log[199].enemy.state).toBe('frozen');
  });
  it('telegraphs 350ms then chases when the player faces away', () => {
    const log = run(createEnemy('ghost', 200, 100), away(100), 150);
    expect(telegraphBeforeDamage(log)).toBeGreaterThanOrEqual(TELEGRAPH_MS - DT);
    expect(log[149].enemy.x).toBeLessThan(200);
  });
  it('freezes again the moment the player turns around', () => {
    const log = run(createEnemy('ghost', 200, 100), (ms) => ({ x: 100, y: 100, facing: ms < 1000 ? -1 : 1 }), 90);
    expect(log[40].damaging).toBe(true);
    expect(log[89].enemy.state).toBe('frozen');
    expect(log[89].damaging).toBe(false);
  });
  it('is not hurt by stomps; stunned by crystal and explosion', () => {
    const stomped = run(createEnemy('ghost', 200, 100), away(100), 3, () => ['stomp']);
    expect(stomped[2].enemy.alive).toBe(true);
    expect(stomped.flatMap((r) => r.events).some((e) => e.type === 'stunned')).toBe(false);
    for (const h of ['crystal', 'explosion'] as const) {
      const log = run(createEnemy('ghost', 200, 100), away(100), 120, (i) => (i === 30 ? [h] : undefined));
      expect(log[30].events.map((e) => e.type)).toContain('stunned');
      expect(log[31].damaging).toBe(false);
    }
  });
});

describe('gravedigger', () => {
  const p: PlayerView = { x: 50, y: 100, facing: 1 };
  it('telegraphs well over 350ms before throwing a barrel', () => {
    const log = run(createEnemy('gravedigger', 200, 100), p, 600);
    const tele = log.findIndex((r) => r.events.some((e) => e.type === 'telegraph'));
    const atk = log.findIndex((r) => r.events.some((e) => e.type === 'attack'));
    expect(tele).toBeGreaterThanOrEqual(0);
    expect((atk - tele) * DT).toBeGreaterThanOrEqual(TELEGRAPH_MS);
    expect(log.some((r) => r.damaging)).toBe(false); // body is never contact damage
    expect(log[atk].events.find((e) => e.type === 'attack')!.data!.projectile).toBe('explosive-barrel');
  });
  it('ignores stomps, loses a hit per explosion across 3 phases, then dies', () => {
    let e = createEnemy('gravedigger', 200, 100);
    let r = stepEnemy(e, { player: p, dtMs: DT, hits: ['stomp'] }); expect(r.enemy.hp).toBe(3);
    const phases: number[] = [];
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 90 && e.state === 'hurt'; k++) e = stepEnemy(e, { player: p, dtMs: DT }).enemy;
      r = stepEnemy(e, { player: p, dtMs: DT, hits: ['explosion'] }); e = r.enemy;
      const ph = r.events.find((x) => x.type === 'phase'); if (ph) phases.push(ph.data!.phase as number);
    }
    expect(phases).toEqual([2, 3]);
    expect(e.alive).toBe(false);
    expect(r.events.map((x) => x.type)).toContain('defeated');
  });
  it('is invulnerable while hurt (no double hit) and throws two barrels in phase 3', () => {
    let e = createEnemy('gravedigger', 200, 100);
    e = stepEnemy(e, { player: p, dtMs: DT, hits: ['explosion'] }).enemy;
    e = stepEnemy(e, { player: p, dtMs: DT, hits: ['explosion'] }).enemy;
    expect(e.hp).toBe(2);
    e = { ...createEnemy('gravedigger', 200, 100), hp: 1 };
    const log = run(e, p, 900);
    const atk = log.find((r) => r.events.some((x) => x.type === 'attack'))!;
    expect((atk.events.find((x) => x.type === 'attack')!.data!.barrels as unknown[]).length).toBe(2);
  });
  it('crystal stuns it', () => {
    const r = stepEnemy(createEnemy('gravedigger', 200, 100), { player: p, dtMs: DT, hits: ['crystal'] });
    expect(r.events.map((e) => e.type)).toContain('stunned');
  });
});
