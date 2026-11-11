import type { BlockDef } from '../core/schema.js';

export const ice: BlockDef = {
  id: 'ice',
  tags: [],
  solid: true,
  element: 'ice',
  effects: [{ kind: 'slide', friction: 0.05 }],
};