import { parseLevel, type Level, type Registry } from 'phaserkit';
import lvl1 from './levels/01-ice.json';
import lvl2 from './levels/02-spring.json';
import lvl3 from './levels/03-conveyor-spikes.json';
import lvl4 from './levels/04-fire-water.json';
import lvl5 from './levels/05-melt.json';

export const RAW_LEVELS: unknown[] = [lvl1, lvl2, lvl3, lvl4, lvl5];

export interface LevelValidationResult {
  readonly levels: Level[];
  readonly error?: string;
}

export function validateAllLevels(registry: Registry): LevelValidationResult {
  const levels: Level[] = [];
  try {
    for (const raw of RAW_LEVELS) {
      const parsed = parseLevel(raw, registry);
      levels.push(parsed);
    }
    return { levels };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return { levels: [], error: message };
  }
}
