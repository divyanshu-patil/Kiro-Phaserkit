// Deliberately broken block definitions used by the conformance tests.
// They are data only and are never registered in the built-in registry.

import type { BlockDef } from '../../core/schema.js';

function asBlock(value: unknown): BlockDef {
  return value as BlockDef;
}

export const unknownEffectBlock = asBlock({
  id: 'broken-unknown-effect',
  tags: [],
  solid: false,
  effects: [{ kind: 'teleport', distance: 2 }],
});

export const outOfRangeParamBlock = asBlock({
  id: 'broken-out-of-range',
  tags: [],
  solid: true,
  element: 'ice',
  effects: [{ kind: 'slide', friction: 2 }],
});

// A slide whose friction equals the control surface. The platformer derives no
// momentum advantage, so the declared slide is not observable.
export const fakeSlideBlock = asBlock({
  id: 'broken-fake-slide',
  tags: [],
  solid: true,
  element: 'ice',
  effects: [{ kind: 'slide', friction: 1 }],
});

export const overrideWithoutReasonBlock = asBlock({
  id: 'broken-no-reason',
  tags: [],
  solid: false,
  effects: [],
  adapterOverrides: { grid: { note: 'looks different' } },
});

// Valid data, but the grid emits entered_swim while the platformer derives no
// drag or buoyancy. The signatures disagree, and there is no override reason.
export const signatureMismatchBlock = asBlock({
  id: 'broken-signature-mismatch',
  tags: [],
  solid: false,
  element: 'water',
  effects: [{ kind: 'swim', drag: 0, buoyancy: 0 }],
});

export const brokenBlocks: BlockDef[] = [
  unknownEffectBlock,
  outOfRangeParamBlock,
  fakeSlideBlock,
  overrideWithoutReasonBlock,
  signatureMismatchBlock,
];
