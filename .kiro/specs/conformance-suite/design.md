# Design: Conformance Suite

## Overview
Conformance treats each adapter as a black box: it runs small scenario simulations and reduces the result to a **behavior signature** (five booleans). Equal signatures across adapters mean "the block means the same thing in both games", without comparing pixels to grid cells.

## Architecture
```
testing/conformance.ts    runConformance, runAll
testing/signature.ts      gridSignature(def, reg), platformerSignature(def), expectedSignature
testing/kinematic.ts      simulateKinematic (Euler scenarios)
testing/report.ts         toMarkdownTable(reports)
testing/conformance-cli.ts CLI: check built-ins + rules, write docs, exit non-zero
testing/fixtures/         deliberately broken blocks
```

The scenario builders isolate one effect at a time: they register a probe copy
of the block (same data, synthetic id) containing only the effect under test.
This keeps a conveyor from being counted as `carries`, and a slide from being
counted as `transports`.

## Components and Interfaces
```ts
export interface Signature { carries: boolean; launches: boolean; lethal: boolean; drags: boolean; transports: boolean }
export interface Check { name: string; passed: boolean; detail: string }
export interface ConformanceReport { id: string; passed: boolean; checks: Check[] }

export function gridSignature(def: BlockDef, reg: Registry): Signature;
export function platformerSignature(def: BlockDef): Signature;
export function runConformance(def: BlockDef, reg: Registry): ConformanceReport;
export function runAll(reg: Registry): ConformanceReport[];
```

## Scenario definitions
- `carries` (slide): grid: actor enters the block in a 6-cell corridor; carries if final displacement > 1 cell. Platformer: actor with `vx` and zero input; carries if speed after N steps exceeds control.
- `launches` (launch): grid: displacement north > 0 after landing; platformer: `vy < 0` after contact.
- `lethal` (hazard): grid: `died` event; platformer: `kill` delta.
- `drags` (swim): grid: `entered_swim` event and passable; platformer: gravity scale < 1.
- `transports` (conveyor): grid: displacement without input; platformer: `accelX ≠ 0` with the right sign.

## Error Handling
A thrown error in a scenario is caught and reported as a failed check with the message in `detail`. The suite never throws for bad blocks, since it is meant to evaluate them.

## Check semantics
- `schema` validates the whole object with `BlockDefSchema`.
- `vocabulary` only checks effect kinds, so an unknown kind is reported on the intended check.
- `params` uses the shared `checkEffectParameters` helper (also used by the registry), so ranges live in one place.
- `grid-signature` / `platformer-signature` derive a signature, compare the control blocks (`empty`, `wall`) for an all-false baseline, and require every declared effect to be observable. A mismatch is allowed only when `adapterOverrides` names that adapter and supplies a non-empty `reason`.
- `signature-agreement` compares the two signatures and fails on any boolean difference unless a non-empty override reason exists. This is the deliberate escape hatch for adapter-specific interpretations.
- `override-reason` is checked independently of the schema so the failure remains actionable when overrides are the cause.
- `interaction-rules` validates the built-in rule set against the registry (`UNKNOWN_RULE_BLOCK`, `NOOP_RULE`, `DUPLICATE_RULE_ID`, `RULE_CYCLE`).

## CLI
`npm run test:conformance` runs `testing/conformance-cli.ts` with `tsx`. It checks
all built-ins, validates the interaction rules, rewrites `docs/conformance.md`,
prints failed checks, and sets a non-zero exit code when anything fails.

## Testing Strategy
Unit tests per fixture (each must fail the intended check) and one test per built-in block (must pass). PBT over generated block definitions.

## Correctness Properties
### Property 1: Deterministic reports
_For any_ block definition, `runConformance` called twice SHALL return deeply equal reports.
**Validates: Requirements 1.2**

### Property 2: Controls are neutral
_For any_ run, the signatures of `empty` and `wall` SHALL be all-false in both adapters.
**Validates: Requirement 3.1**

### Property 3: Built-ins agree
_For any_ built-in block, grid and platformer signatures SHALL be equal.
**Validates: Requirement 2.4**

### Property 4: Unknown effects always fail
_For any_ definition containing an effect kind outside the vocabulary, the report SHALL have `passed: false` with the `vocabulary` check failing.
**Validates: Requirements 2.1**

### Property 5: Report round trip
_For any_ report, `JSON.parse(JSON.stringify(report))` SHALL equal the report.
**Validates: Requirement 1.2**

### Property 6: Aggregate consistency
_For any_ report, `passed` SHALL equal the conjunction of all `checks[].passed`.
**Validates: Requirement 1.1**
