# Design: Conformance Suite

## Overview
Conformance treats each adapter as a black box: it runs small scenario simulations and reduces the result to a **behavior signature** (five booleans). Equal signatures across adapters mean "the block means the same thing in both games", without comparing pixels to grid cells.

## Architecture
```
testing/conformance.ts    runConformance, runAll
testing/signature.ts      gridSignature(def), platformerSignature(def)
testing/scenarios.ts      scenario builders per effect kind
testing/fixtures/         deliberately broken blocks
testing/report.ts         toMarkdownTable(reports)
```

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
