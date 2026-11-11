// Platformer interaction tick.
// This is pure TypeScript with no Phaser dependency. The Phaser glue
// (spec 04) owns the timer and tile rebuilds; it delegates the transformation
// itself to this ticker so both adapters run the same interaction engine.

import type { Registry } from '../core/registry.js';
import { validateRules, type InteractionRule } from '../interactions/rules.js';
import { step, type BlockGrid, type StepResult } from '../interactions/step.js';

export interface InteractionTicker {
  tick(grid: BlockGrid): StepResult;
}

// Rules are validated once, at integration time, rather than on every tick.
export function createInteractionTicker(
  rules: InteractionRule[],
  registry: Registry
): InteractionTicker {
  validateRules(rules, registry);
  const validatedRules = [...rules];

  return {
    tick(grid: BlockGrid): StepResult {
      return step(grid, validatedRules);
    },
  };
}
