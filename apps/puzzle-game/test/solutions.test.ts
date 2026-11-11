import { describe, it, expect } from 'vitest';
import { createRegistry, parseLevel, builtinRules } from 'phaserkit';
import { createWorld, createGridContext, move, type Dir } from 'phaserkit/grid';
import { RAW_LEVELS } from '../src/levels.js';

describe('Crypt Slide — Solutions Verification (Property 1)', () => {
  const registry = createRegistry();
  const context = createGridContext(registry, builtinRules);

  it('contains exactly five shipped levels', () => {
    expect(RAW_LEVELS.length).toBe(5);
  });

  for (let i = 0; i < RAW_LEVELS.length; i++) {
    const raw = RAW_LEVELS[i];
    const parsed = parseLevel(raw, registry);

    it(`Level ${i + 1} (${parsed.name}): solution '${parsed.solution}' reaches goal and status 'won'`, () => {
      expect(parsed.solution).toBeDefined();
      expect(parsed.solution!.length).toBeGreaterThan(0);

      let world = createWorld(parsed, registry);
      expect(world.status).toBe('playing');
      expect(world.turn).toBe(0);

      for (let s = 0; s < parsed.solution!.length; s++) {
        const dir = parsed.solution![s] as Dir;
        const result = move(world, dir, context);
        world = result.world;
      }

      expect(world.status).toBe('won');
      expect(world.actor.x).toBe(parsed.goal.x);
      expect(world.actor.y).toBe(parsed.goal.y);
      expect(world.turn).toBe(parsed.solution!.length);
    });
  }
});
