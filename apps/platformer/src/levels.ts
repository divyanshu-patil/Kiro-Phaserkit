// Graveyard Dash campaign: 8 hand-authored v2 levels (see levels/ for the layouts).
import { parseLevelV2, type LevelV2 } from './levelFormat.js';
import l1 from './levels/l1.js';
import l2 from './levels/l2.js';
import l3 from './levels/l3.js';
import l4 from './levels/l4.js';
import l5 from './levels/l5.js';
import l6 from './levels/l6.js';
import l7 from './levels/l7.js';
import l8 from './levels/l8.js';

export const RAW_LEVELS: LevelV2[] = [l1, l2, l3, l4, l5, l6, l7, l8];

/** Parses and validates every level (throws on the first invalid one). */
export function loadLevels(known?: ReadonlySet<string>): LevelV2[] {
  return RAW_LEVELS.map((raw) => parseLevelV2(raw, known));
}
