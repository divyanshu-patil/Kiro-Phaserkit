import type { BlockDef } from '../core/schema.js';

export const conveyorLeft: BlockDef = {
  id: 'conveyor-left',
  tags: [],
  solid: true,
  element: undefined,
  effects: [{ kind: 'conveyor', direction: 'left', speed: 2 }],
};