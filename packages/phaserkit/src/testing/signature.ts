// Behavior signatures for the conformance suite.
// A signature summarizes what a block does in five booleans. Each adapter is
// treated as a black box: the suite runs small scenarios and observes the
// result instead of reading the resolver's implementation.

import type { BlockDef, Effect } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import { createRegistry } from '../core/registry.js';
import { createGridContext, move, type Dir, type GridWorld } from '../grid/index.js';
import { BASE_DRAG, type ActorState } from '../platformer/resolve.js';
import { simulateKinematic } from './kinematic.js';

export interface Signature {
  carries: boolean;
  launches: boolean;
  lethal: boolean;
  drags: boolean;
  transports: boolean;
}

export type SignatureKind = keyof Signature;

export const SIGNATURE_KEYS: SignatureKind[] = [
  'carries',
  'launches',
  'lethal',
  'drags',
  'transports',
];

const PROBE_ID = 'conformance-probe';

const CONTROL_BLOCK: BlockDef = {
  id: '__conformance-control',
  tags: [],
  solid: true,
  effects: [],
};

function emptySignature(): Signature {
  return {
    carries: false,
    launches: false,
    lethal: false,
    drags: false,
    transports: false,
  };
}

function effectsOf(def: BlockDef, kind: Effect['kind']): Effect[] {
  if (!Array.isArray(def.effects)) return [];
  return def.effects.filter((effect) => effect.kind === kind);
}

function probeRegistry(def: BlockDef, effects: Effect[]): Registry {
  const registry = createRegistry();
  registry.register(
    { ...def, id: PROBE_ID, effects },
    { overwrite: true }
  );
  return registry;
}

function gridRun(
  def: BlockDef,
  effect: Effect,
  grid: string[][],
  actor: { x: number; y: number },
  goal: { x: number; y: number },
  dir: Dir
): ReturnType<typeof move> {
  const registry = probeRegistry(def, [effect]);
  const world: GridWorld = {
    grid: grid.map((row) => [...row]),
    actor: { ...actor },
    goal: { ...goal },
    status: 'playing',
    turn: 0,
  };

  return move(world, dir, createGridContext(registry, []));
}

function corridor(width: number): string[][] {
  return [Array.from({ length: width }, () => 'empty')];
}

// The probe occupies the second cell. A slide carries the actor past the cell
// it entered; a conveyor transports it; a plain block stops it immediately.
function gridSlideCarries(def: BlockDef, effect: Effect): boolean {
  const grid = corridor(8);
  grid[0][1] = PROBE_ID;

  const result = gridRun(def, effect, grid, { x: 0, y: 0 }, { x: 7, y: 0 }, 'R');
  return result.world.actor.x > 1;
}

function gridLaunches(def: BlockDef, effect: Effect): boolean {
  const grid = [
    ['empty', 'empty', 'empty'],
    ['empty', 'empty', 'empty'],
    ['empty', PROBE_ID, 'empty'],
  ];

  const result = gridRun(def, effect, grid, { x: 0, y: 2 }, { x: 2, y: 2 }, 'R');
  return result.world.actor.y < 2;
}

function gridLethal(def: BlockDef, effect: Effect): boolean {
  const grid = [['empty', PROBE_ID, 'empty']];
  const result = gridRun(def, effect, grid, { x: 0, y: 0 }, { x: 2, y: 0 }, 'R');

  return (
    result.world.status === 'dead' &&
    result.events.some((event) => event.type === 'died')
  );
}

function gridDrags(def: BlockDef, effect: Effect): boolean {
  const grid = [['empty', PROBE_ID, 'empty']];
  const result = gridRun(def, effect, grid, { x: 0, y: 0 }, { x: 2, y: 0 }, 'R');

  return (
    result.world.status === 'playing' &&
    result.world.actor.x === 1 &&
    result.events.some((event) => event.type === 'entered_swim')
  );
}

function gridTransports(def: BlockDef, effect: Effect): boolean {
  const grid = corridor(8);
  grid[0][1] = PROBE_ID;

  const result = gridRun(def, effect, grid, { x: 0, y: 0 }, { x: 7, y: 0 }, 'R');
  return Math.abs(result.world.actor.x - 1) >= 1;
}

function platformerSlideCarries(def: BlockDef, effect: Effect): boolean {
  const start: ActorState = { vx: 300, vy: 0, onGround: true, inputX: 0 };
  const input = { inputX: 0 as const, onGround: true };

  const probe = simulateKinematic(start, { ...def, effects: [effect] }, input, 30);
  const control = simulateKinematic(start, CONTROL_BLOCK, input, 30);

  return Math.abs(probe.state.vx) > Math.abs(control.state.vx);
}

function platformerLaunches(def: BlockDef, effect: Effect): boolean {
  const start: ActorState = { vx: 0, vy: 0, onGround: true, inputX: 0 };
  const result = simulateKinematic(
    start,
    { ...def, effects: [effect] },
    { inputX: 0, onGround: true },
    1
  );

  return result.state.vy < 0;
}

function platformerLethal(def: BlockDef, effect: Effect): boolean {
  const start: ActorState = { vx: 0, vy: 0, onGround: true, inputX: 0 };
  const result = simulateKinematic(
    start,
    { ...def, effects: [effect] },
    { inputX: 0, onGround: true },
    1
  );

  return result.died;
}

function platformerDrags(def: BlockDef, effect: Effect): boolean {
  const falling: ActorState = { vx: 0, vy: 0, onGround: false, inputX: 0 };
  const fallInput = { onGround: false };
  const probeDef = { ...def, effects: [effect] };

  const probeFall = simulateKinematic(falling, probeDef, fallInput, 120);
  const controlFall = simulateKinematic(falling, CONTROL_BLOCK, fallInput, 120);
  const slowerFall =
    Math.abs(probeFall.state.vy) < Math.abs(controlFall.state.vy);

  const moving: ActorState = { vx: 300, vy: 0, onGround: true, inputX: 0 };
  const groundInput = { inputX: 0 as const, onGround: true };
  const probeDrag = simulateKinematic(moving, probeDef, groundInput, 10);
  const controlDrag = simulateKinematic(moving, CONTROL_BLOCK, groundInput, 10);
  const extraDrag =
    Math.abs(probeDrag.state.vx) < Math.abs(controlDrag.state.vx);

  return slowerFall || extraDrag;
}

function platformerTransports(def: BlockDef, effect: Effect): boolean {
  if (effect.kind !== 'conveyor') return false;

  const start: ActorState = { vx: 0, vy: 0, onGround: true, inputX: 0 };
  const result = simulateKinematic(
    start,
    { ...def, effects: [effect] },
    { inputX: 0, onGround: true },
    5
  );

  return effect.direction === 'right'
    ? result.state.vx > 0
    : result.state.vx < 0;
}

export function gridSignature(def: BlockDef, reg: Registry): Signature {
  void reg;
  const signature = emptySignature();

  for (const effect of effectsOf(def, 'slide')) {
    if (gridSlideCarries(def, effect)) signature.carries = true;
  }
  for (const effect of effectsOf(def, 'launch')) {
    if (gridLaunches(def, effect)) signature.launches = true;
  }
  for (const effect of effectsOf(def, 'hazard')) {
    if (gridLethal(def, effect)) signature.lethal = true;
  }
  for (const effect of effectsOf(def, 'swim')) {
    if (gridDrags(def, effect)) signature.drags = true;
  }
  for (const effect of effectsOf(def, 'conveyor')) {
    if (gridTransports(def, effect)) signature.transports = true;
  }

  return signature;
}

export function platformerSignature(def: BlockDef): Signature {
  const signature = emptySignature();

  for (const effect of effectsOf(def, 'slide')) {
    if (platformerSlideCarries(def, effect)) signature.carries = true;
  }
  for (const effect of effectsOf(def, 'launch')) {
    if (platformerLaunches(def, effect)) signature.launches = true;
  }
  for (const effect of effectsOf(def, 'hazard')) {
    if (platformerLethal(def, effect)) signature.lethal = true;
  }
  for (const effect of effectsOf(def, 'swim')) {
    if (platformerDrags(def, effect)) signature.drags = true;
  }
  for (const effect of effectsOf(def, 'conveyor')) {
    if (platformerTransports(def, effect)) signature.transports = true;
  }

  return signature;
}

// The signature a block's declared effect kinds imply. A declared effect that
// produces no observable behavior (for example a slide whose friction equals the
// control surface) is a failed signature check rather than a silently neutral
// block.
export function expectedSignature(def: BlockDef): Signature {
  const expected = emptySignature();

  for (const effect of Array.isArray(def.effects) ? def.effects : []) {
    switch (effect.kind) {
      case 'slide':
        expected.carries = true;
        break;
      case 'launch':
        expected.launches = true;
        break;
      case 'hazard':
        expected.lethal = true;
        break;
      case 'swim':
        expected.drags = true;
        break;
      case 'conveyor':
        expected.transports = true;
        break;
      default:
        break;
    }
  }

  return expected;
}

export function compareSignatures(
  a: Signature,
  b: Signature
): SignatureKind[] {
  return SIGNATURE_KEYS.filter((key) => a[key] !== b[key]);
}

export function allFalse(signature: Signature): boolean {
  return SIGNATURE_KEYS.every((key) => signature[key] === false);
}

export function controlSignatures(reg: Registry): {
  grid: Record<string, Signature>;
  platformer: Record<string, Signature>;
} {
  const grid: Record<string, Signature> = {};
  const platformer: Record<string, Signature> = {};

  for (const id of ['empty', 'wall']) {
    const def = reg.get(id);
    if (!def) continue;
    grid[id] = gridSignature(def, reg);
    platformer[id] = platformerSignature(def);
  }

  return { grid, platformer };
}

// Exported so tests can document the baseline drag the slide scenario uses.
export const CONTROL_DRAG = BASE_DRAG;
