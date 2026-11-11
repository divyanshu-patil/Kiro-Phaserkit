// Pure, data-driven enemy AI for Graveyard Dash. No Phaser, no randomness, no clocks:
// the scene feeds `dtMs` and the player's position/facing and applies `vel`/`anim`/`events`.
// Positions are px (y down). Fairness rule (GAME_DESIGN 2.7): every damaging action is
// preceded by >= TELEGRAPH_MS of a non-damaging `telegraph` state.

export type EnemyKind = 'bat' | 'skeleton' | 'ghost' | 'gravedigger';
export type HitKind = 'stomp' | 'explosion' | 'crystal';
export type EnemyEventType = 'telegraph' | 'attack' | 'stunned' | 'defeated' | 'hurt' | 'phase';

export const TELEGRAPH_MS = 350;
export const ENEMY = {
  bat: { amp: 14, periodMs: 1800, patrol: 40, range: 96, minBelow: 20, maxBelow: 150, swoopSpeed: 260, swoopMs: 650, returnSpeed: 110, cooldownMs: 1400, stunMs: 1200 },
  skeleton: { patrol: 36, patrolRange: 72, sight: 108, chargeSpeed: 150, chargeMs: 700, recoverMs: 600, stunMs: 1500 },
  ghost: { drift: 18, chaseSpeed: 48, bobAmp: 6, bobPeriodMs: 2200, contact: 14, explosionStunMs: 3000, crystalStunMs: 1800 },
  gravedigger: { hp: 3, walk: 28, patrolRange: 54, telegraphMs: 700, hurtMs: 1200, stunMs: 1200, cooldownMs: [2600, 2000, 1500], throwTime: 0.9 },
} as const;

export interface EnemyState {
  kind: EnemyKind;
  x: number; y: number;
  homeX: number; homeY: number;
  facing: -1 | 1;
  state: string;
  stateMs: number; // time in current state
  t: number; // total ms (for sine motion)
  hp: number;
  cooldownMs: number;
  target: { x: number; y: number } | null;
  alive: boolean;
}
export interface PlayerView { x: number; y: number; facing: -1 | 1 }
export interface EnemyCtx { player: PlayerView; dtMs: number; hits?: readonly HitKind[]; blocked?: boolean }
export interface EnemyEvent { type: EnemyEventType; data?: Record<string, unknown> }
export interface EnemyResult {
  enemy: EnemyState;
  vel: { x: number; y: number }; // px/s requested
  anim: string;
  damaging: boolean; // contact currently hurts the player
  stompable: boolean; // a stomp defeats it right now
  events: EnemyEvent[];
}

const HP: Record<EnemyKind, number> = { bat: 1, skeleton: 1, ghost: 1, gravedigger: ENEMY.gravedigger.hp };
const START: Record<EnemyKind, string> = { bat: 'fly', skeleton: 'patrol', ghost: 'idle', gravedigger: 'idle' };

export function createEnemy(kind: EnemyKind, x: number, y: number): EnemyState {
  return { kind, x, y, homeX: x, homeY: y, facing: -1, state: START[kind], stateMs: 0, t: 0, hp: HP[kind], cooldownMs: 0, target: null, alive: true };
}

const go = (e: EnemyState, state: string) => { e.state = state; e.stateMs = 0; };
const sgn = (n: number): -1 | 1 => (n < 0 ? -1 : 1);

export function stepEnemy(prev: EnemyState, ctx: EnemyCtx): EnemyResult {
  const e: EnemyState = { ...prev, target: prev.target && { ...prev.target } };
  const events: EnemyEvent[] = [];
  const r: EnemyResult = { enemy: e, vel: { x: 0, y: 0 }, anim: 'idle', damaging: false, stompable: false, events };
  if (!e.alive) { r.anim = 'defeat'; return r; }
  e.t += ctx.dtMs; e.stateMs += ctx.dtMs;
  e.cooldownMs = Math.max(0, e.cooldownMs - ctx.dtMs);
  const dt = ctx.dtMs / 1000;

  if (ctx.hits?.length && applyHits(e, ctx.hits, events)) { r.anim = 'defeat'; return r; }
  ({ bat, skeleton, ghost, gravedigger } as const)[e.kind](e, ctx, r, dt);
  e.x += r.vel.x * dt; e.y += r.vel.y * dt; // dead-reckoned; scene may overwrite from the physics body
  return r;
}

function stun(e: EnemyState, ms: number, events: EnemyEvent[]) {
  go(e, 'stunned'); e.cooldownMs = ms; e.target = null;
  events.push({ type: 'stunned', data: { ms } });
}
function defeat(e: EnemyState, events: EnemyEvent[], by: HitKind) { e.alive = false; e.hp = 0; go(e, 'defeated'); events.push({ type: 'defeated', data: { by } }); }

/** Returns true if the enemy was defeated this frame. */
function applyHits(e: EnemyState, hits: readonly HitKind[], events: EnemyEvent[]): boolean {
  if (e.state === 'hurt') return false;
  for (const h of hits) {
    switch (e.kind) {
      case 'bat':
        if (h === 'stomp' || h === 'explosion') { defeat(e, events, h); return true; }
        if (h === 'crystal' && e.state !== 'stunned') stun(e, ENEMY.bat.stunMs, events);
        break;
      case 'skeleton':
        if (h === 'stomp' || h === 'explosion') { defeat(e, events, h); return true; }
        if (h === 'crystal' && e.state !== 'stunned') stun(e, ENEMY.skeleton.stunMs, events);
        break;
      case 'ghost': // never defeated; stomps pass through; only crystal/explosion stun
        if (h === 'explosion') stun(e, ENEMY.ghost.explosionStunMs, events);
        else if (h === 'crystal' && e.state !== 'stunned') stun(e, ENEMY.ghost.crystalStunMs, events);
        break;
      case 'gravedigger': // only explosions hurt; crystal stuns
        if (h === 'explosion') {
          e.hp -= 1; e.target = null;
          if (e.hp <= 0) { defeat(e, events, h); return true; }
          go(e, 'hurt'); e.cooldownMs = ENEMY.gravedigger.cooldownMs[Math.min(2, ENEMY.gravedigger.hp - e.hp)];
          events.push({ type: 'hurt', data: { hp: e.hp } }, { type: 'phase', data: { phase: bossPhase(e) } });
        } else if (h === 'crystal' && e.state !== 'stunned' && e.state !== 'hurt') stun(e, ENEMY.gravedigger.stunMs, events);
        break;
    }
  }
  return false;
}
export const bossPhase = (e: EnemyState): 1 | 2 | 3 => (Math.min(3, ENEMY.gravedigger.hp - e.hp + 1) as 1 | 2 | 3);

// ---- Bat -------------------------------------------------------------------------------
function bat(e: EnemyState, ctx: EnemyCtx, r: EnemyResult, dt: number) {
  const C = ENEMY.bat, p = ctx.player;
  r.stompable = true;
  const sine = () => {
    const targetY = e.homeY + Math.sin((e.t / C.periodMs) * 2 * Math.PI) * C.amp;
    return (targetY - e.y) / Math.max(dt, 1e-3) > 400 ? 400 : (targetY - e.y) / Math.max(dt, 1e-3);
  };
  switch (e.state) {
    case 'fly': {
      if (Math.abs(e.x - e.homeX) > 48) e.facing = sgn(e.homeX - e.x); else if (e.stateMs % 3000 < ctx.dtMs) e.facing = (-e.facing) as -1 | 1;
      r.vel = { x: e.facing * C.patrol, y: sine() }; r.anim = 'flap';
      const dx = p.x - e.x, below = p.y - e.y;
      if (e.cooldownMs === 0 && Math.abs(dx) <= C.range && below >= C.minBelow && below <= C.maxBelow) {
        go(e, 'telegraph'); e.target = { x: p.x, y: p.y }; events(r, 'telegraph', { attack: 'swoop' });
      }
      break;
    }
    case 'telegraph': // hover and shake; locked onto where the player WAS
      r.anim = 'telegraph';
      if (e.stateMs >= TELEGRAPH_MS) { go(e, 'swoop'); events(r, 'attack', { attack: 'swoop' }); }
      break;
    case 'swoop': {
      const t = e.target ?? { x: e.x, y: e.y };
      const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1;
      e.facing = sgn(dx || e.facing);
      r.vel = { x: (dx / d) * C.swoopSpeed, y: (dy / d) * C.swoopSpeed }; r.anim = 'swoop'; r.damaging = true;
      if (d < 6 || e.stateMs >= C.swoopMs) { go(e, 'return'); e.cooldownMs = C.cooldownMs; }
      break;
    }
    case 'return': {
      const dx = e.homeX - e.x, dy = e.homeY - e.y, d = Math.hypot(dx, dy) || 1;
      r.vel = { x: (dx / d) * C.returnSpeed, y: (dy / d) * C.returnSpeed }; r.anim = 'flap';
      if (d < 4) go(e, 'fly');
      break;
    }
    case 'stunned':
      r.anim = 'stunned'; r.vel = { x: 0, y: 160 };
      if (e.stateMs >= e.cooldownMs) { e.cooldownMs = 0; go(e, 'return'); }
      break;
  }
}
const events = (r: EnemyResult, type: EnemyEventType, data?: Record<string, unknown>) => r.events.push({ type, data });

// ---- Skeleton --------------------------------------------------------------------------
function skeleton(e: EnemyState, ctx: EnemyCtx, r: EnemyResult) {
  const C = ENEMY.skeleton, p = ctx.player;
  const sees = Math.abs(p.y - e.y) < 24 && Math.abs(p.x - e.x) <= C.sight && sgn(p.x - e.x) === e.facing;
  switch (e.state) {
    case 'patrol':
      if (ctx.blocked || Math.abs(e.x - e.homeX) > C.patrolRange) e.facing = sgn(e.homeX - e.x) === e.facing && !ctx.blocked ? e.facing : ((-e.facing) as -1 | 1);
      r.vel.x = e.facing * C.patrol; r.anim = 'walk'; r.stompable = true;
      if (e.cooldownMs === 0 && sees) { go(e, 'windup'); events(r, 'telegraph', { attack: 'charge' }); }
      break;
    case 'windup': // raises weapon, stands still, vulnerable to stomp
      r.anim = 'windup'; r.stompable = true;
      if (e.stateMs >= TELEGRAPH_MS) { go(e, 'charge'); events(r, 'attack', { attack: 'charge' }); }
      break;
    case 'charge':
      r.vel.x = e.facing * C.chargeSpeed; r.anim = 'charge'; r.damaging = true; r.stompable = true;
      if (ctx.blocked || e.stateMs >= C.chargeMs) { go(e, 'recover'); }
      break;
    case 'recover':
      r.anim = 'recover'; r.stompable = true;
      if (e.stateMs >= C.recoverMs) { e.cooldownMs = 800; go(e, 'patrol'); }
      break;
    case 'stunned':
      r.anim = 'stunned';
      if (e.stateMs >= e.cooldownMs) { e.cooldownMs = 0; go(e, 'patrol'); }
      break;
  }
}

// ---- Ghost -----------------------------------------------------------------------------
const looksAt = (p: PlayerView, e: EnemyState) => p.facing === sgn(e.x - p.x);
function ghost(e: EnemyState, ctx: EnemyCtx, r: EnemyResult) {
  const C = ENEMY.ghost, p = ctx.player;
  const watched = looksAt(p, e);
  const bob = Math.sin((e.t / C.bobPeriodMs) * 2 * Math.PI) * C.bobAmp;
  const bobVy = (e.homeY + bob - e.y) * 4;
  e.facing = sgn(p.x - e.x);
  switch (e.state) {
    case 'idle': case 'frozen':
      r.vel = { x: 0, y: bobVy }; r.anim = watched ? 'frozen' : 'idle';
      if (!watched) { go(e, 'telegraph'); events(r, 'telegraph', { attack: 'chase' }); } else if (e.state === 'idle') e.state = 'frozen';
      break;
    case 'telegraph': // glows and rises for 350 ms; looking at it freezes it again
      r.vel = { x: 0, y: bobVy }; r.anim = 'glow';
      if (watched) go(e, 'frozen');
      else if (e.stateMs >= TELEGRAPH_MS) { go(e, 'chase'); events(r, 'attack', { attack: 'chase' }); }
      break;
    case 'chase': {
      if (watched) { go(e, 'frozen'); r.anim = 'frozen'; break; }
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
      r.vel = { x: (dx / d) * C.chaseSpeed, y: (dy / d) * C.chaseSpeed + bobVy * 0.2 }; r.anim = 'chase'; r.damaging = true;
      break;
    }
    case 'stunned':
      r.anim = 'stunned'; r.vel = { x: 0, y: bobVy };
      if (e.stateMs >= e.cooldownMs) { e.cooldownMs = 0; go(e, 'idle'); }
      break;
  }
}

// ---- Gravedigger boss ------------------------------------------------------------------
function gravedigger(e: EnemyState, ctx: EnemyCtx, r: EnemyResult) {
  const C = ENEMY.gravedigger, p = ctx.player, phase = bossPhase(e);
  e.facing = sgn(p.x - e.x);
  switch (e.state) {
    case 'idle': {
      const off = e.x - e.homeX;
      const dir = Math.abs(off) > C.patrolRange ? -sgn(off) : (Math.floor(e.t / 2400) % 2 ? 1 : -1);
      r.vel.x = dir * C.walk * (1 + (phase - 1) * 0.4); r.anim = 'walk';
      if (e.cooldownMs === 0) { go(e, 'telegraph'); e.target = { x: p.x, y: p.y }; events(r, 'telegraph', { attack: 'throw', phase }); }
      break;
    }
    case 'telegraph': // winds up the shovel with a barrel overhead
      r.anim = 'telegraph';
      if (e.stateMs >= C.telegraphMs) {
        const n = phase === 3 ? 2 : 1, T = C.throwTime;
        const barrels = Array.from({ length: n }, (_, i) => {
          const tx = (e.target?.x ?? p.x) + (i === 0 ? 0 : sgn(p.x - e.x) * -48);
          return { vx: (tx - e.x) / T, vy: -0.5 * 1600 * T * 0.5 };
        });
        events(r, 'attack', { attack: 'throw', projectile: 'explosive-barrel', barrels, phase });
        e.cooldownMs = C.cooldownMs[phase - 1]; go(e, 'recover');
      }
      break;
    case 'recover': r.anim = 'throw'; if (e.stateMs >= 500) go(e, 'idle'); break;
    case 'hurt':
      r.anim = 'hurt'; if (e.stateMs >= C.hurtMs) go(e, 'idle'); break;
    case 'stunned':
      r.anim = 'stunned'; if (e.stateMs >= e.cooldownMs) { e.cooldownMs = C.cooldownMs[phase - 1]; go(e, 'idle'); } break;
  }
}
