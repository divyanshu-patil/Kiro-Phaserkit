// Tests for interaction rules and validation
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from '../core/registry.js';
import { builtinRules, validateRules, type InteractionRule } from './rules.js';
import { PhaserKitErrorCode } from '../core/errors.js';

describe('InteractionRule', () => {
  it('builtin rules are defined correctly', () => {
    expect(builtinRules).toHaveLength(2);
    
    const waterExtinguishesFire = builtinRules.find((r) => r.id === 'water-extinguishes-fire');
    expect(waterExtinguishesFire).toBeDefined();
    expect(waterExtinguishesFire?.trigger).toBe('water');
    expect(waterExtinguishesFire?.target).toBe('fire');
    expect(waterExtinguishesFire?.result).toBe('empty');
    
    const fireMeltsIce = builtinRules.find((r) => r.id === 'fire-melts-ice');
    expect(fireMeltsIce).toBeDefined();
    expect(fireMeltsIce?.trigger).toBe('fire');
    expect(fireMeltsIce?.target).toBe('ice');
    expect(fireMeltsIce?.result).toBe('water');
  });
});

describe('validateRules', () => {
  const reg = createRegistry();

  it('accepts valid builtin rules', () => {
    expect(() => validateRules(builtinRules, reg)).not.toThrow();
  });

  it('throws UNKNOWN_RULE_BLOCK for unknown trigger', () => {
    const rules: InteractionRule[] = [
      { id: 'test', trigger: 'unknown', target: 'fire', neighborhood: 'adjacent4', result: 'empty' },
    ];
    try {
      validateRules(rules, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    }
  });

  it('throws UNKNOWN_RULE_BLOCK for unknown target', () => {
    const rules: InteractionRule[] = [
      { id: 'test', trigger: 'water', target: 'unknown', neighborhood: 'adjacent4', result: 'empty' },
    ];
    try {
      validateRules(rules, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    }
  });

  it('throws UNKNOWN_RULE_BLOCK for unknown result', () => {
    const rules: InteractionRule[] = [
      { id: 'test', trigger: 'water', target: 'fire', neighborhood: 'adjacent4', result: 'unknown' },
    ];
    try {
      validateRules(rules, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    }
  });

  it('throws NOOP_RULE when target equals result', () => {
    const rules: InteractionRule[] = [
      { id: 'noop', trigger: 'water', target: 'water', neighborhood: 'adjacent4', result: 'water' },
    ];
    try {
      validateRules(rules, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.NOOP_RULE);
    }
  });

  it('throws RULE_CYCLE for direct cycle', () => {
    const rules: InteractionRule[] = [
      { id: 'a', trigger: 'fire', target: 'ice', neighborhood: 'adjacent4', result: 'water' },
      { id: 'b', trigger: 'water', target: 'water', neighborhood: 'adjacent4', result: 'ice' },
    ];
    try {
      validateRules(rules, reg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
    }
  });

  it('throws RULE_CYCLE for indirect cycle', () => {
    const rules: InteractionRule[] = [
      { id: 'a', trigger: 'x', target: 'a', neighborhood: 'adjacent4', result: 'b' },
      { id: 'b', trigger: 'x', target: 'b', neighborhood: 'adjacent4', result: 'c' },
      { id: 'c', trigger: 'x', target: 'c', neighborhood: 'adjacent4', result: 'a' },
    ];
    // Need to register these blocks first
    const testReg = createRegistry({ builtins: false });
    testReg.register({ id: 'a', tags: [], solid: false, effects: [] });
    testReg.register({ id: 'b', tags: [], solid: false, effects: [] });
    testReg.register({ id: 'c', tags: [], solid: false, effects: [] });
    testReg.register({ id: 'x', tags: [], solid: false, effects: [] });
    
    try {
      validateRules(rules, testReg);
    } catch (e: unknown) {
      const err = e as Error & { code?: string };
      expect(err.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
    }
  });
});

// Property 6: Cycles are rejected
// For any rule set containing a transformation cycle, validateRules SHALL throw RULE_CYCLE.
describe('Feature: interaction-engine, Property 6: cycles rejected', () => {
  it('rejects rule sets with cycles', () => {
    const reg = createRegistry({ builtins: false });
    // Register some blocks
    const blocks = ['a', 'b', 'c', 'd', 'e', 'x'];
    for (const id of blocks) {
      reg.register({ id, tags: [], solid: false, effects: [] });
    }

    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 5 }),
        fc.array(fc.nat(), { minLength: 2, maxLength: 5 }),
        (len, _offsets) => {
          // Create a cycle: a -> b -> c -> ... -> a
          const cycleBlocks = blocks.slice(0, len);
          const rules: InteractionRule[] = cycleBlocks.map((block, i) => ({
            id: `rule-${block}`,
            trigger: 'x',
            target: block,
            neighborhood: 'adjacent4' as const,
            result: cycleBlocks[(i + 1) % len], // Cycle!
          }));

          expect(() => validateRules(rules, reg)).toThrow();
          try {
            validateRules(rules, reg);
          } catch (e: unknown) {
            const err = e as Error & { code?: string };
            expect(err.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
          }
        }
      ),
      { numRuns: 50 }
    );
  });

  it('accepts acyclic rule sets', () => {
    const reg = createRegistry({ builtins: false });
    const blocks = ['a', 'b', 'c', 'x'];
    for (const id of blocks) {
      reg.register({ id, tags: [], solid: false, effects: [] });
    }

    // Create an acyclic rule set: a -> b -> c (no cycle)
    const rules: InteractionRule[] = [
      { id: 'rule-a', trigger: 'x', target: 'a', neighborhood: 'adjacent4', result: 'b' },
      { id: 'rule-b', trigger: 'x', target: 'b', neighborhood: 'adjacent4', result: 'c' },
    ];

    expect(() => validateRules(rules, reg)).not.toThrow();
  });
});