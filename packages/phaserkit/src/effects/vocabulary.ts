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