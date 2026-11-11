// Tests for interaction rules and validation.
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from '../core/registry.js';
import { builtinRules, validateRules, type InteractionRule } from './rules.js';
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';

function captureError(fn: () => void): PhaserKitError {
  try {
    fn();
  } catch (error) {
    if (error instanceof PhaserKitError) return error;
    throw error;
  }
  throw new Error('Expected the call to throw');
}

function makeRule(
  id: string,
  trigger: string,
  target: string,
  result: string
): InteractionRule {
  return { id, trigger, target, neighborhood: 'adjacent4', result };
}

function createTestRegistry(ids: string[]) {
  const reg = createRegistry({ builtins: false });
  for (const id of ids) {
    reg.register({ id, tags: [], solid: false, effects: [] });
  }
  return reg;
}

describe('InteractionRule', () => {
  it('defines the two built-in rules correctly', () => {
    expect(builtinRules).toHaveLength(2);

    const waterExtinguishesFire = builtinRules.find((r) => r.id === 'water-extinguishes-fire');
    expect(waterExtinguishesFire).toBeDefined();
    expect(waterExtinguishesFire?.trigger).toBe('water');
    expect(waterExtinguishesFire?.target).toBe('fire');
    expect(waterExtinguishesFire?.result).toBe('empty');
    expect(waterExtinguishesFire?.neighborhood).toBe('adjacent4');

    const fireMeltsIce = builtinRules.find((r) => r.id === 'fire-melts-ice');
    expect(fireMeltsIce).toBeDefined();
    expect(fireMeltsIce?.trigger).toBe('fire');
    expect(fireMeltsIce?.target).toBe('ice');
    expect(fireMeltsIce?.result).toBe('water');
    expect(fireMeltsIce?.neighborhood).toBe('adjacent4');
  });
});

describe('validateRules: registered block references', () => {
  const reg = createRegistry();

  it('accepts the valid built-in rules', () => {
    expect(() => validateRules(builtinRules, reg)).not.toThrow();
  });

  it('reports an unknown trigger with the trigger in the error context', () => {
    const error = captureError(() =>
      validateRules([makeRule('test', 'unknown', 'fire', 'empty')], reg)
    );

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    expect(error.details?.ruleId).toBe('test');
    expect(error.details?.trigger).toBe('unknown');
    expect(error.details?.target).toBeUndefined();
    expect(error.details?.result).toBeUndefined();
  });

  it('reports an unknown target with the target in the error context', () => {
    const error = captureError(() =>
      validateRules([makeRule('test', 'water', 'unknown', 'empty')], reg)
    );

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    expect(error.details?.target).toBe('unknown');
    expect(error.details?.trigger).toBeUndefined();
  });

  it('reports an unknown result with the result in the error context', () => {
    const error = captureError(() =>
      validateRules([makeRule('test', 'water', 'fire', 'unknown')], reg)
    );

    expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
    expect(error.details?.result).toBe('unknown');
    expect(error.details?.trigger).toBeUndefined();
    expect(error.details?.target).toBeUndefined();
  });
});

describe('validateRules: no-op rules', () => {
  it('rejects a rule whose target equals its result', () => {
    const error = captureError(() =>
      validateRules([makeRule('noop', 'water', 'water', 'water')], createRegistry())
    );

    expect(error.code).toBe(PhaserKitErrorCode.NOOP_RULE);
    expect(error.details?.ruleId).toBe('noop');
    expect(error.details?.target).toBe('water');
    expect(error.details?.result).toBe('water');
  });
});

describe('validateRules: duplicate rule ids', () => {
  it('rejects two rules that share an id', () => {
    const rules = [
      makeRule('dup', 'water', 'fire', 'empty'),
      makeRule('dup', 'fire', 'ice', 'water'),
    ];

    const error = captureError(() => validateRules(rules, createRegistry()));

    expect(error.code).toBe(PhaserKitErrorCode.DUPLICATE_RULE_ID);
    expect(error.details?.ruleId).toBe('dup');
  });

  it('rejects duplicate ids even when the rule set is otherwise valid and acyclic', () => {
    const rules = [
      makeRule('same', 'water', 'fire', 'empty'),
      makeRule('same', 'water', 'ice', 'water'),
      makeRule('other', 'fire', 'spikes', 'empty'),
    ];

    expect(() => validateRules(rules, createRegistry())).toThrow(PhaserKitError);
  });
});

describe('validateRules: neighborhoods', () => {
  it('rejects an unsupported neighborhood value', () => {
    const bad = {
      ...makeRule('bad-neighborhood', 'water', 'fire', 'empty'),
      neighborhood: 'adjacent8',
    } as unknown as InteractionRule;

    const error = captureError(() => validateRules([bad], createRegistry()));

    expect(error.code).toBe(PhaserKitErrorCode.INVALID_RULE_NEIGHBORHOOD);
    expect(error.details?.ruleId).toBe('bad-neighborhood');
    expect(error.details?.neighborhood).toBe('adjacent8');
  });
});

describe('validateRules: cycles', () => {
  it('rejects a direct cycle', () => {
    const rules = [
      makeRule('a', 'fire', 'ice', 'water'),
      makeRule('b', 'water', 'water', 'ice'),
    ];

    const error = captureError(() => validateRules(rules, createRegistry()));

    expect(error.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
  });

  it('rejects an indirect cycle', () => {
    const reg = createTestRegistry(['a', 'b', 'c', 'x']);
    const rules = [
      makeRule('a', 'x', 'a', 'b'),
      makeRule('b', 'x', 'b', 'c'),
      makeRule('c', 'x', 'c', 'a'),
    ];

    const error = captureError(() => validateRules(rules, reg));

    expect(error.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
  });

  it('accepts an acyclic rule set', () => {
    const reg = createTestRegistry(['a', 'b', 'c', 'x']);
    const rules = [
      makeRule('rule-a', 'x', 'a', 'b'),
      makeRule('rule-b', 'x', 'b', 'c'),
    ];

    expect(() => validateRules(rules, reg)).not.toThrow();
  });
});

describe('validateRules: multiple outgoing edges per target', () => {
  const reg = createTestRegistry(['a', 'b', 'c', 'd', 'x']);

  it('detects a cycle reachable only through a non-first edge from one target', () => {
    const rules = [
      makeRule('a-to-c', 'x', 'a', 'c'),
      makeRule('a-to-b', 'x', 'a', 'b'),
      makeRule('c-to-a', 'x', 'c', 'a'),
    ];

    // The old single-value Map overwrote a->c with a->b (or vice versa), which
    // could hide the a -> c -> a cycle. Both orders must be rejected.
    for (const ordered of [rules, [...rules].reverse()]) {
      const error = captureError(() => validateRules(ordered, reg));
      expect(error.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
    }
  });

  it('accepts multiple outgoing edges when no path returns to its target', () => {
    const rules = [
      makeRule('a-to-b', 'x', 'a', 'b'),
      makeRule('a-to-c', 'x', 'a', 'c'),
      makeRule('b-to-d', 'x', 'b', 'd'),
      makeRule('c-to-d', 'x', 'c', 'd'),
    ];

    expect(() => validateRules(rules, reg)).not.toThrow();
  });
});

// Property 6: Cycles are rejected.
// For any rule set containing a transformation cycle, validateRules SHALL throw RULE_CYCLE.
describe('Feature: interaction-engine, Property 6: cycles rejected', () => {
  it('rejects generated single cycles', () => {
    const reg = createTestRegistry(['a', 'b', 'c', 'd', 'e', 'x']);
    const blocks = ['a', 'b', 'c', 'd', 'e'];

    fc.assert(
      fc.property(fc.integer({ min: 2, max: 5 }), (length) => {
        const cycleBlocks = blocks.slice(0, length);
        const rules: InteractionRule[] = cycleBlocks.map((block, i) => ({
          id: `rule-${block}`,
          trigger: 'x',
          target: block,
          neighborhood: 'adjacent4' as const,
          result: cycleBlocks[(i + 1) % length],
        }));

        const error = captureError(() => validateRules(rules, reg));
        expect(error.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
      }),
      { numRuns: 100 }
    );
  });

  it('agrees with an independent oracle on arbitrary multi-edge graphs', () => {
    const nodes = ['a', 'b', 'c', 'd'] as const;
    const reg = createTestRegistry([...nodes, 'x']);
    const nodeArb = fc.constantFrom(...nodes);

    // Independent reference: transitive closure over an adjacency list.
    function referenceHasCycle(edges: ReadonlyArray<readonly [string, string]>): boolean {
      const allNodes = new Set<string>();
      const adjacency = new Map<string, Set<string>>();

      for (const [from, to] of edges) {
        allNodes.add(from);
        allNodes.add(to);
        const outgoing = adjacency.get(from) ?? new Set<string>();
        outgoing.add(to);
        adjacency.set(from, outgoing);
      }

      let changed = true;
      while (changed) {
        changed = false;
        for (const from of allNodes) {
          const outgoing = adjacency.get(from);
          if (!outgoing) continue;
          for (const via of [...outgoing]) {
            const downstream = adjacency.get(via);
            if (!downstream) continue;
            for (const to of downstream) {
              if (!outgoing.has(to)) {
                outgoing.add(to);
                changed = true;
              }
            }
          }
        }
      }

      for (const node of allNodes) {
        if (adjacency.get(node)?.has(node)) return true;
      }
      return false;
    }

    const edgesArb = fc
      .array(fc.tuple(nodeArb, nodeArb), { maxLength: 8 })
      .map((pairs) => pairs.filter(([from, to]) => from !== to));

    fc.assert(
      fc.property(edgesArb, (edges) => {
        const rules = edges.map(([from, to], i) => makeRule(`rule-${i}`, 'x', from, to));

        if (referenceHasCycle(edges)) {
          const error = captureError(() => validateRules(rules, reg));
          expect(error.code).toBe(PhaserKitErrorCode.RULE_CYCLE);
        } else {
          expect(() => validateRules(rules, reg)).not.toThrow();
        }
      }),
      { numRuns: 100 }
    );
  });
});

describe('validateRules: duplicate ids (property)', () => {
  it('rejects any duplicated rule id', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }),
        fc.constantFrom('dup-a', 'dup-b'),
        (uniqueCount, duplicateId) => {
          const rules: InteractionRule[] = [];
          for (let i = 0; i < uniqueCount; i++) {
            rules.push(makeRule(`unique-${i}`, 'water', 'fire', 'empty'));
          }
          rules.push(makeRule(duplicateId, 'fire', 'ice', 'water'));
          rules.push(makeRule(duplicateId, 'water', 'ice', 'fire'));

          const error = captureError(() => validateRules(rules, createRegistry()));
          expect(error.code).toBe(PhaserKitErrorCode.DUPLICATE_RULE_ID);
          expect(error.details?.ruleId).toBe(duplicateId);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('validateRules: neighborhoods (property)', () => {
  it('rejects every unsupported neighborhood value', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('adjacent8', 'diagonal4', 'adjacent6', 'self', ''),
        (neighborhood) => {
          const bad = {
            ...makeRule('bad', 'water', 'fire', 'empty'),
            neighborhood,
          } as unknown as InteractionRule;

          const error = captureError(() => validateRules([bad], createRegistry()));
          expect(error.code).toBe(PhaserKitErrorCode.INVALID_RULE_NEIGHBORHOOD);
          expect(error.details?.ruleId).toBe('bad');
          expect(error.details?.neighborhood).toBe(neighborhood);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('validateRules: invalid field context (property)', () => {
  it('names the field that references an unknown block', () => {
    fc.assert(
      fc.property(fc.constantFrom('trigger', 'target', 'result'), (field) => {
        const broken: InteractionRule = {
          ...makeRule('broken', 'water', 'fire', 'empty'),
          [field]: 'missing-block',
        };

        const error = captureError(() => validateRules([broken], createRegistry()));
        expect(error.code).toBe(PhaserKitErrorCode.UNKNOWN_RULE_BLOCK);
        expect(error.details?.[field]).toBe('missing-block');
      }),
      { numRuns: 100 }
    );
  });
});
