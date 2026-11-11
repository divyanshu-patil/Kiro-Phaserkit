import type { BlockDef } from '../core/schema.js';

export const spikes: BlockDef = {
  id: 'spikes',
  tags: [],
  solid: false,
  element: undefined,
  effects: [{ kind: 'hazard' }],
};