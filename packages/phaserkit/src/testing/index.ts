// Testing utilities entry point: headless simulation, behavior signatures and
// the conformance suite.

export {
  simulateKinematic,
  SIMULATION_DT,
  MAX_FALL_SPEED,
} from './kinematic.js';
export type { KinematicInput, KinematicResult } from './kinematic.js';

export {
  gridSignature,
  platformerSignature,
  expectedSignature,
  compareSignatures,
  allFalse,
  controlSignatures,
  SIGNATURE_KEYS,
} from './signature.js';
export type { Signature, SignatureKind } from './signature.js';

export { runConformance, runAll, CHECK_NAMES } from './conformance.js';
export type { Check, CheckName, ConformanceReport } from './conformance.js';

export { toMarkdownTable } from './report.js';

export { solveScene, solveWithSparks, stateKey } from './solver.js';
export type { SolveResult, SolveOptions } from './solver.js';
