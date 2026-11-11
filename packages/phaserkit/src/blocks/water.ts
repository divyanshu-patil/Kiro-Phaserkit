import type { BlockDef } from '../core/schema.js';

export const water: BlockDef = {
  id: 'water',
  tags: [],
  solid: false,
  element: 'water',
  effects: [{ kind: 'swim', drag: 0.4, buoyancy: 0.6 }],
};