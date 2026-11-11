// Built-in blocks - one file per block.
// This is pure data; behavior lives in the adapters.
// The phaserkit MCP server inserts new blocks between the markers below.

// phaserkit:exports:start
export { empty } from './empty.js';
export { wall } from './wall.js';
export { ice } from './ice.js';
export { spring } from './spring.js';
export { fire } from './fire.js';
export { water } from './water.js';
export { spikes } from './spikes.js';
export { conveyorRight } from './conveyor-right.js';
export { conveyorLeft } from './conveyor-left.js';
// phaserkit:exports:end

import type { BlockDef } from '../core/schema.js';

// phaserkit:imports:start
import { empty } from './empty.js';
import { wall } from './wall.js';
import { ice } from './ice.js';
import { spring } from './spring.js';
import { fire } from './fire.js';
import { water } from './water.js';
import { spikes } from './spikes.js';
import { conveyorRight } from './conveyor-right.js';
import { conveyorLeft } from './conveyor-left.js';
// phaserkit:imports:end

export const builtins: BlockDef[] = [
  empty,
  wall,
  ice,
  spring,
  fire,
  water,
  spikes,
  conveyorRight,
  conveyorLeft,
  // phaserkit:registry:end
];
