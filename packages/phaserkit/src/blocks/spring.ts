import type { BlockDef } from '../core/schema.js';

export const spring: BlockDef = {
  id: 'spring',
  tags: [],
  solid: true,
  element: undefined,
  effects: [{ kind: 'launch', power: 4, direction: 'up' }],
};