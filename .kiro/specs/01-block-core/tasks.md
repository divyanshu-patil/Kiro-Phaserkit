# Implementation Plan: Block Core

- [ ] 1. Scaffold the monorepo
  - [ ] 1.1 Create npm workspaces (`packages/phaserkit`, `apps/*`, `playground`), tsconfig base with strict mode, Vitest config
    - Install dev dependencies: typescript, vitest, fast-check, zod, tsx
    - _Requirements: 5.1_
  - [ ] 1.2 Add `scripts/loc.mjs` budget check and wire `npm run loc`
    - _Requirements: 5.3_

- [ ] 2. Effect vocabulary and schemas
  - [ ] 2.1 Implement `effects/vocabulary.ts` (kinds + parameter ranges as data)
    - _Requirements: 2.1, 2.2, 2.3_
  - [ ] 2.2 Implement zod schemas for Effect, BlockDef, Level in `core/schema.ts`
    - _Requirements: 1.1, 1.3, 4.1_
  - [ ]* 2.3 Write property tests for Properties 2 and 3
    - _Requirements: 1.2, 1.3_

- [ ] 3. Registry and built-ins
  - [ ] 3.1 Implement `PhaserKitError` with stable codes in `core/errors.ts`
    - _Requirements: 1.2, 1.3, 1.4, 1.5_
  - [ ] 3.2 Implement `createRegistry`, `register`, `get`, `list`, `freeze`
    - _Requirements: 1.1, 1.4, 1.5, 3.3, 5.4_
  - [ ] 3.3 Add the nine built-in block data files and `blocks/index.ts`
    - _Requirements: 3.1, 3.2_
  - [ ]* 3.4 Write property test for Property 1 (registry round trip)
    - _Requirements: 1.1, 3.1_

- [ ] 4. Level parser
  - [ ] 4.1 Implement `defaultLegend`, `parseLevel`, `serializeLevel`
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [ ]* 4.2 Write property tests for Properties 4 and 5
    - _Requirements: 4.2, 4.5_

- [ ] 5. Public API
  - [ ] 5.1 Create `index.ts` exports and `package.json` `exports` map for `phaserkit`, `phaserkit/grid`, `phaserkit/platformer`, `phaserkit/testing`
    - _Requirements: 5.1_
  - [ ] 5.2 Add an ESLint rule or test that forbids importing `phaser` in `core/`, `effects/`, `interactions/`
    - _Requirements: 5.2_
