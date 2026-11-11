// PhaserKitError with stable error codes.
// This is pure TypeScript with no Phaser dependency.

export const PhaserKitErrorCode = {
  UNKNOWN_EFFECT: 'UNKNOWN_EFFECT',
  INVALID_EFFECT_PARAM: 'INVALID_EFFECT_PARAM',
  DUPLICATE_BLOCK: 'DUPLICATE_BLOCK',
  OVERRIDE_WITHOUT_REASON: 'OVERRIDE_WITHOUT_REASON',
  UNKNOWN_TILE: 'UNKNOWN_TILE',
  RAGGED_ROWS: 'RAGGED_ROWS',
  OUT_OF_BOUNDS: 'OUT_OF_BOUNDS',
  SPAWN_IN_SOLID: 'SPAWN_IN_SOLID',
  REGISTRY_FROZEN: 'REGISTRY_FROZEN',
  UNKNOWN_RULE_BLOCK: 'UNKNOWN_RULE_BLOCK',
  NOOP_RULE: 'NOOP_RULE',
  RULE_CYCLE: 'RULE_CYCLE',
  DUPLICATE_RULE_ID: 'DUPLICATE_RULE_ID',
  INVALID_RULE_NEIGHBORHOOD: 'INVALID_RULE_NEIGHBORHOOD',
  INVALID_GRID_SHAPE: 'INVALID_GRID_SHAPE',
  EMPTY_HISTORY: 'EMPTY_HISTORY',
  ADAPTER_MISSING_EFFECT: 'ADAPTER_MISSING_EFFECT',
  UNKNOWN_BEHAVIOR: 'UNKNOWN_BEHAVIOR',
  INVALID_BEHAVIOR_PARAM: 'INVALID_BEHAVIOR_PARAM',
  DUPLICATE_COMPONENT: 'DUPLICATE_COMPONENT',
  ADAPTER_COVERAGE_MISSING: 'ADAPTER_COVERAGE_MISSING',
  UNKNOWN_COMPONENT: 'UNKNOWN_COMPONENT',
  INVALID_LEVEL: 'INVALID_LEVEL',
} as const;

export type PhaserKitErrorCode = (typeof PhaserKitErrorCode)[keyof typeof PhaserKitErrorCode];

export interface PhaserKitErrorDetails {
  blockId?: string;
  componentId?: string;
  behaviorKind?: string;
  effectKind?: string;
  paramName?: string;
  tileChar?: string;
  row?: number;
  col?: number;
  x?: number;
  y?: number;
  ruleId?: string;
  trigger?: string;
  neighborhood?: string;
  target?: string;
  result?: string;
  from?: string;
  to?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const captureStackTrace: ((target: object, constructor: Function) => void) | undefined;

export class PhaserKitError extends Error {
  readonly code: PhaserKitErrorCode;
  readonly details?: PhaserKitErrorDetails;

  constructor(code: PhaserKitErrorCode, message: string, details?: PhaserKitErrorDetails) {
    super(message);
    this.name = 'PhaserKitError';
    this.code = code;
    this.details = details;
    // Maintains proper stack trace for where error was thrown (V8 engines)
    if (typeof captureStackTrace !== 'undefined') {
      captureStackTrace(this, PhaserKitError);
    }
  }
}