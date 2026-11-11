import type { BlockDef } from '../core/schema.js';

export const fire: BlockDef = {
  id: 'fire',
  tags: [],
  solid: false,
  element: 'fire',
  effects: [{ kind: 'hazard' }],
};