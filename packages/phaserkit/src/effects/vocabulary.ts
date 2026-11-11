// Effect vocabulary: kinds and parameter ranges as data.
// This is pure TypeScript with no Phaser dependency.

export type EffectKind = 'slide' | 'launch' | 'hazard' | 'swim' | 'conveyor';

export interface EffectParamRange {
  name: string;
  type: 'number' | 'string';
  min?: number;
  max?: number;
  integer?: boolean;
  values?: string[];
}

export interface EffectVocabularyEntry {
  kind: EffectKind;
  params: EffectParamRange[];
}

export const effectVocabulary: EffectVocabularyEntry[] = [
  {
    kind: 'slide',
    params: [
      { name: 'friction', type: 'number', min: 0, max: 1 },
    ],
  },
  {
    kind: 'launch',
    params: [
      { name: 'power', type: 'number', min: 1, max: 8, integer: true },
      { name: 'direction', type: 'string', values: ['up'] },
    ],
  },
  {
    kind: 'hazard',
    params: [],
  },
  {
    kind: 'swim',
    params: [
      { name: 'drag', type: 'number', min: 0, max: 1 },
      { name: 'buoyancy', type: 'number', min: 0, max: 1 },
    ],
  },
  {
    kind: 'conveyor',
    params: [
      { name: 'direction', type: 'string', values: ['left', 'right'] },
      { name: 'speed', type: 'number', min: 1, max: 4, integer: true },
    ],
  },
];

export const effectKinds: EffectKind[] = effectVocabulary.map((e) => e.kind);

export function getEffectVocabulary(kind: EffectKind): EffectVocabularyEntry | undefined {
  return effectVocabulary.find((e) => e.kind === kind);
}

export type EffectParamIssueCode = 'UNKNOWN_EFFECT' | 'INVALID_EFFECT_PARAM';

export interface EffectParamIssue {
  code: EffectParamIssueCode;
  message: string;
  paramName?: string;
}

// Single source of truth for effect-kind and parameter validation. The registry
// uses it to reject bad blocks and the conformance suite uses it to explain a
// failed `params` check with the same rules.
export function checkEffectParameters(effect: {
  kind: string;
  [key: string]: unknown;
}): EffectParamIssue | undefined {
  const vocab = effectVocabulary.find((entry) => entry.kind === effect.kind);
  if (!vocab) {
    return {
      code: 'UNKNOWN_EFFECT',
      message: `Unknown effect kind: ${effect.kind}`,
    };
  }

  for (const param of vocab.params) {
    const value = effect[param.name];

    if (value === undefined) {
      return {
        code: 'INVALID_EFFECT_PARAM',
        message: `Missing parameter ${param.name} for effect ${effect.kind}`,
        paramName: param.name,
      };
    }

    if (param.type === 'number') {
      if (typeof value !== 'number' || Number.isNaN(value)) {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} must be a number for effect ${effect.kind}`,
          paramName: param.name,
        };
      }
      if (param.min !== undefined && value < param.min) {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} out of range for effect ${effect.kind}: ${value} < ${param.min}`,
          paramName: param.name,
        };
      }
      if (param.max !== undefined && value > param.max) {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} out of range for effect ${effect.kind}: ${value} > ${param.max}`,
          paramName: param.name,
        };
      }
      if (param.integer && !Number.isInteger(value)) {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} must be integer for effect ${effect.kind}`,
          paramName: param.name,
        };
      }
    }

    if (param.type === 'string') {
      if (typeof value !== 'string') {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} must be a string for effect ${effect.kind}`,
          paramName: param.name,
        };
      }
      if (param.values && !param.values.includes(value)) {
        return {
          code: 'INVALID_EFFECT_PARAM',
          message: `Parameter ${param.name} must be one of ${param.values.join(', ')} for effect ${effect.kind}`,
          paramName: param.name,
        };
      }
    }
  }

  return undefined;
}