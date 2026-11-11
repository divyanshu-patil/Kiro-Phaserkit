// Headless kinematic simulator for the platformer adapter.
// Pure TypeScript: explicit Euler integration of ActorDelta values, used by
// tests and the conformance suite. It intentionally does not try to match
// Phaser's integrator exactly.

import type { BlockDef } from '../core/schema.js';
import {
  BASE_DRAG,
  GRAVITY,
  resolveEffect,
  type ActorState,
} from '../platformer/resolve.js';

export interface KinematicInput {
  inputX?: -1 | 0 | 1;
  onGround?: boolean;
}

export interface KinematicResult {
  state: ActorState;
  trace: ActorState[];
  died: boolean;
}

export const SIMULATION_DT = 1 / 60;
export const MAX_FALL_SPEED = 1200;

function clampSpeed(value: number, limit: number): number {
  if (value > limit) return limit;
  if (value < -limit) return -limit;
  return value;
}

function applyDrag(vx: number, dragX: number, dt: number): number {
  if (dragX <= 0) return vx;

  const deceleration = dragX * dt;
  if (Math.abs(vx) <= deceleration) return 0;

  return vx - Math.sign(vx) * deceleration;
}

// Simulate `steps` fixed-size frames. `inputs` may be a single input profile
// applied to every frame or one profile per frame (the last profile repeats).
export function simulateKinematic(
  actor: ActorState,
  block: BlockDef,
  inputs: KinematicInput | KinematicInput[],
  steps: number
): KinematicResult {
  let state: ActorState = { ...actor };
  const trace: ActorState[] = [];
  let died = false;

  for (let frame = 0; frame < steps; frame++) {
    const input = Array.isArray(inputs)
      ? inputs[Math.min(frame, inputs.length - 1)] ?? {}
      : inputs;

    if (input.inputX !== undefined) state.inputX = input.inputX;
    if (input.onGround !== undefined) state.onGround = input.onGround;

    let dragX = BASE_DRAG;
    let gravityScale = 1;
    let accelX = 0;
    let launchVy: number | undefined;
    let kill = false;

    for (const effect of block.effects) {
      const delta = resolveEffect(effect, state, {
        dt: SIMULATION_DT,
        cause: block.id,
      });

      if (delta.dragX !== undefined) dragX = delta.dragX;
      if (delta.gravityScale !== undefined) gravityScale = delta.gravityScale;
      if (delta.accelX !== undefined) accelX = delta.accelX;
      if (delta.vy !== undefined) launchVy = delta.vy;
      if (delta.kill === true) kill = true;
    }

    if (kill) {
      died = true;
      trace.push({ ...state });
      break;
    }

    // Horizontal motion. Ground drag is replaced by the block's dragX.
    if (state.onGround) {
      state.vx = applyDrag(state.vx + accelX * SIMULATION_DT, dragX, SIMULATION_DT);
    }

    // Vertical motion. A launch sets the velocity impulse directly; otherwise
    // gravity accumulates and a per-block terminal speed applies.
    if (launchVy !== undefined) {
      state.vy = launchVy;
      state.onGround = false;
    } else if (state.onGround) {
      state.vy = 0;
    } else {
      state.vy += GRAVITY * gravityScale * SIMULATION_DT;
      state.vy = clampSpeed(state.vy, MAX_FALL_SPEED * gravityScale);
    }

    trace.push({ ...state });
  }

  return { state, trace, died };
}
