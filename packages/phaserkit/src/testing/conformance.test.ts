// Tests for the conformance suite: built-ins, deliberately broken fixtures, and
// the six correctness properties from the design.

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry } from '../core/registry.js';
import type { BlockDef, Effect } from '../core/schema.js';
import { builtinRules, validateRules } from '../interactions/rules.js';
import {
  runAll,
  runConformance,
  CHECK_NAMES,
  type ConformanceReport,
} from './conformance.js';
import {
  allFalse,
  compareSignatures,
  gridSignature,
  platformerSignature,
} from './signature.js';
import { toMarkdownTable } from './report.js';
import {
  fakeSlideBlock,
  outOfRangeParamBlock,
  overrideWithoutReasonBlock,
  signatureMismatchBlock,
  unknownEffectBlock,
} from './fixtures/broken-blocks.js';

function checkFor(report: ConformanceReport, name: string) {
  const result = report.checks.find((entry) => entry.name === name);
  if (!result) throw new Error(`missing check ${name}`);
  return result;
}

describe('conformance: built-in blocks', () => {
  const registry = createRegistry();

  it('checks every built-in block with all eight checks', () => {
    const reports = runAll(registry);

    expect(reports.map((report) => report.id).sort()).toEqual(
      registry.list().map((def) => def.id).sort()
    );

    for (const report of reports) {
      expect(report.checks.map((entry) => entry.name)).toEqual([...CHECK_NAMES]);
      expect(report.passed, report.id).toBe(true);
      expect(report.checks.every((entry) => entry.passed), report.id).toBe(true);
    }
  });

  it('validates the built-in interaction rules against the registry', () => {
    expect(() => validateRules(builtinRules, registry)).not.toThrow();
  });

  it('reports are deterministic and JSON-serializable', () => {
    const first = runAll(registry);
    const second = runAll(registry);

    expect(first).toEqual(second);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);
  });

  it('renders a markdown table with one row per block', () => {
    const reports = runAll(registry);
    const markdown = toMarkdownTable(reports);

    for (const report of reports) {
      expect(markdown).toContain(`\`${report.id}\``);
    }
    expect(markdown).toContain('Conformance report');
    expect(markdown).toContain(`Blocks: ${reports.length}`);
  });
});

describe('conformance: deliberately broken fixtures', () => {
  const registry = createRegistry();

  it('fails vocabulary for an unknown effect kind', () => {
    const report = runConformance(unknownEffectBlock, registry);

    expect(report.passed).toBe(false);
    expect(checkFor(report, 'vocabulary').passed).toBe(false);
    expect(checkFor(report, 'vocabulary').detail).toContain('teleport');
  });

  it('fails params for an out-of-range effect parameter', () => {
    const report = runConformance(outOfRangeParamBlock, registry);

    expect(report.passed).toBe(false);
    expect(checkFor(report, 'params').passed).toBe(false);
    expect(checkFor(report, 'params').detail).toContain('friction');
  });

  it('fails the platformer signature when slide friction equals the control', () => {
    const report = runConformance(fakeSlideBlock, registry);

    expect(report.passed).toBe(false);
    expect(checkFor(report, 'grid-signature').passed).toBe(true);
    expect(checkFor(report, 'platformer-signature').passed).toBe(false);
    expect(checkFor(report, 'signature-agreement').passed).toBe(false);
  });

  it('fails override-reason when overrides have no reason', () => {
    const report = runConformance(overrideWithoutReasonBlock, registry);

    expect(report.passed).toBe(false);
    expect(checkFor(report, 'override-reason').passed).toBe(false);
  });

  it('fails signature-agreement when adapters disagree without a reason', () => {
    const report = runConformance(signatureMismatchBlock, registry);

    expect(report.passed).toBe(false);
    expect(checkFor(report, 'signature-agreement').passed).toBe(false);
    expect(checkFor(report, 'signature-agreement').detail).toContain('drags');
  });

  it('allows an adapter difference when a reason is present', () => {
    const allowed: BlockDef = {
      ...signatureMismatchBlock,
      id: 'allowed-mismatch',
      adapterOverrides: {
        platformer: { note: 'intentionally inert in the platformer demo' },
        reason: 'used as a visual-only water marker in the story scene',
      },
    };

    const report = runConformance(allowed, registry);

    expect(checkFor(report, 'signature-agreement').passed).toBe(true);
    expect(checkFor(report, 'override-reason').passed).toBe(true);
  });
});

describe('conformance: control baselines', () => {
  const registry = createRegistry();

  it('empty and wall have all-false signatures in both adapters', () => {
    for (const id of ['empty', 'wall']) {
      const def = registry.get(id);
      expect(def).toBeDefined();
      if (!def) continue;

      expect(allFalse(gridSignature(def, registry))).toBe(true);
      expect(allFalse(platformerSignature(def))).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Property-based tests
// ---------------------------------------------------------------------------

const effectArb: fc.Arbitrary<Effect> = fc.oneof(
  fc.record({
    kind: fc.constant('slide' as const),
    friction: fc.double({ min: 0, max: 1, noNaN: true }),
  }),
  fc.record({
    kind: fc.constant('launch' as const),
    power: fc.integer({ min: 1, max: 8 }),
    direction: fc.constant('up' as const),
  }),
  fc.record({ kind: fc.constant('hazard' as const) }),
  fc.record({
    kind: fc.constant('swim' as const),
    drag: fc.double({ min: 0, max: 1, noNaN: true }),
    buoyancy: fc.double({ min: 0, max: 1, noNaN: true }),
  }),
  fc.record({
    kind: fc.constant('conveyor' as const),
    direction: fc.constantFrom('left' as const, 'right' as const),
    speed: fc.integer({ min: 1, max: 4 }),
  })
);

const blockArb: fc.Arbitrary<BlockDef> = fc
  .tuple(
    fc.nat({ max: 100000 }),
    fc.array(effectArb, { maxLength: 3 }),
    fc.boolean(),
    fc.constantFrom(undefined, 'fire' as const, 'water' as const, 'ice' as const)
  )
  .map(([index, effects, solid, element]) => ({
    id: `probe-${index}`,
    tags: [],
    solid,
    element,
    effects,
  }));

const registry = createRegistry();

describe('Feature: conformance-suite, Property 1: deterministic reports', () => {
  it('returns deeply equal reports for equal definitions', () => {
    fc.assert(
      fc.property(blockArb, (def) => {
        const first = runConformance(def, registry);
        const second = runConformance(def, registry);

        expect(first).toEqual(second);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: conformance-suite, Property 2: controls are neutral', () => {
  it('keeps empty and wall all-false in both adapters', () => {
    fc.assert(
      fc.property(fc.nat(), () => {
        for (const id of ['empty', 'wall']) {
          const def = registry.get(id);
          expect(def).toBeDefined();
          if (!def) continue;

          expect(allFalse(gridSignature(def, registry))).toBe(true);
          expect(allFalse(platformerSignature(def))).toBe(true);
        }
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: conformance-suite, Property 3: built-ins agree', () => {
  it('derives equal signatures for every built-in block', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...registry.list().map((def) => def.id)),
        (id) => {
          const def = registry.get(id);
          expect(def).toBeDefined();
          if (!def) return;

          expect(
            compareSignatures(
              gridSignature(def, registry),
              platformerSignature(def)
            )
          ).toEqual([]);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: conformance-suite, Property 4: unknown effects always fail', () => {
  const unknownKinds = ['teleport', 'ghost', 'freeze', 'grow', 'shrink'];

  it('fails the vocabulary check for any unknown effect kind', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...unknownKinds),
        fc.nat({ max: 100000 }),
        (kind, index) => {
          const def = {
            id: `probe-${index}`,
            tags: [],
            solid: false,
            effects: [{ kind }],
          } as unknown as BlockDef;

          const report = runConformance(def, registry);

          expect(report.passed).toBe(false);
          expect(checkFor(report, 'vocabulary').passed).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});

describe('Feature: conformance-suite, Property 5: report round trip', () => {
  it('survives JSON serialization unchanged', () => {
    fc.assert(
      fc.property(blockArb, (def) => {
        const report = runConformance(def, registry);

        expect(JSON.parse(JSON.stringify(report))).toEqual(report);
      }),
      { numRuns: 100 }
    );
  });
});

describe('Feature: conformance-suite, Property 6: aggregate consistency', () => {
  it('sets passed to the conjunction of every check', () => {
    fc.assert(
      fc.property(blockArb, (def) => {
        const report = runConformance(def, registry);

        expect(report.passed).toBe(
          report.checks.length === CHECK_NAMES.length &&
            report.checks.every((entry) => entry.passed)
        );
      }),
      { numRuns: 100 }
    );
  });
});
