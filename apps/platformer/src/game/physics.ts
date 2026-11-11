// Single source of truth for Graveyard Dash movement tuning (GAME_DESIGN 4.1) plus pure,
// Phaser-free movement helpers. Collision is NOT handled here: the caller (Arcade) sets
// `onGround` and resolves overlaps; this module only integrates velocity and input.

export const PHYSICS = {
  gravity: 1600,
  runAccel: 1800,
  maxRun: 220,
  groundDrag: 1600,
  airControl: 0.65,
  jumpV: -520,
  jumpReleaseCut: 0.45,
  coyoteMs: 90,
  bufferMs: 110,
  stompBounce: -380,
  knockback: { x: 260, y: -240 },
  iFramesMs: 900,
  maxFall: 700,
  body: { w: 12, h: 16 },
  tile: 18,
  // surface modifiers (not in the headline table, tuned here)
  iceAccelScale: 0.25,
  iceDragScale: 0.08,
  waterGravityScale: 0.35,
  waterMaxFall: 120,
  waterRunScale: 0.6,
  swimStrokeV: -190,
} as const;

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: -1 | 1;
  coyoteMs: number;
  bufferMs: number;
  jumping: boolean; // true while ascending from a jump (eligible for release cut)
}

export interface MoveInput {
  left: boolean;
  right: boolean;
  jumpPressed: boolean; // edge: true only on the frame the key went down
  jumpHeld: boolean;
}

export interface Surface {
  ice?: boolean;
  water?: boolean;
  conveyorVx?: number; // px/s added to a grounded player and inherited on take-off
}

export const initialPlayer = (x = 0, y = 0): PlayerState => ({
  x, y, vx: 0, vy: 0, onGround: false, facing: 1, coyoteMs: 0, bufferMs: 0, jumping: false,
});

export function stepPlayer(s: PlayerState, input: MoveInput, dtMs: number, surface: Surface = {}): PlayerState {
  const P = PHYSICS;
  const dt = dtMs / 1000;
  const n = { ...s };
  const conveyor = surface.conveyorVx ?? 0;

  n.coyoteMs = n.onGround ? P.coyoteMs : Math.max(0, n.coyoteMs - dtMs);
  n.bufferMs = input.jumpPressed ? P.bufferMs : Math.max(0, n.bufferMs - dtMs);

  if (surface.water) {
    if (input.jumpPressed) { n.vy = P.swimStrokeV; n.bufferMs = 0; n.jumping = false; }
  } else if (n.bufferMs > 0 && n.coyoteMs > 0) {
    n.vy = P.jumpV;
    n.vx += n.onGround ? conveyor : 0; // conveyor momentum carries into the jump
    n.onGround = false;
    n.coyoteMs = 0;
    n.bufferMs = 0;
    n.jumping = true;
  }

  if (n.jumping && n.vy < 0 && !input.jumpHeld) { n.vy *= P.jumpReleaseCut; n.jumping = false; }
  if (n.vy >= 0) n.jumping = false;

  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const maxRun = P.maxRun * (surface.water ? P.waterRunScale : 1);
  if (dir !== 0) {
    n.facing = dir as -1 | 1;
    const accel = P.runAccel * (n.onGround ? 1 : P.airControl) * (surface.ice && n.onGround ? P.iceAccelScale : 1);
    n.vx += dir * accel * dt;
    if (Math.abs(n.vx) > maxRun) n.vx = Math.sign(n.vx) * maxRun;
  } else if (n.onGround) {
    const drag = P.groundDrag * (surface.ice ? P.iceDragScale : 1) * dt;
    n.vx = Math.abs(n.vx) <= drag ? 0 : n.vx - Math.sign(n.vx) * drag;
  }

  const vyOld = n.vy;
  if (n.onGround) {
    n.vy = 0;
  } else {
    const g = P.gravity * (surface.water ? P.waterGravityScale : 1);
    n.vy = Math.min(n.vy + g * dt, surface.water ? P.waterMaxFall : P.maxFall);
  }
  n.x += (n.vx + (n.onGround ? conveyor : 0)) * dt;
  n.y += n.onGround ? 0 : ((vyOld + n.vy) / 2) * dt;
  return n;
}

/** Peak height (px) of a full-hold jump (or launch with speed `v`, px/s, sign ignored). */
export const jumpApexHeight = (v: number = PHYSICS.jumpV): number => (v * v) / (2 * PHYSICS.gravity);

/** Flat-ground jump range (px) at horizontal speed `runSpeed`. */
export const maxJumpDistance = (runSpeed: number = PHYSICS.maxRun, v: number = PHYSICS.jumpV): number =>
  (runSpeed * 2 * Math.abs(v)) / PHYSICS.gravity;
