import type { BlockDef } from '../core/schema.js';

export const conveyorRight: BlockDef = {
  id: 'conveyor-right',
  tags: [],
  solid: true,
  element: undefined,
  effects: [{ kind: 'conveyor', direction: 'right', speed: 2 }],
};