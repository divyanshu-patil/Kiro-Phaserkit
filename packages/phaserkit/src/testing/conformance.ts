// Conformance suite: proves that a block means the same thing to both adapters.
// The suite is pure and never throws for a bad block; failures are reported as
// checks so an agent can act on them.

import type { BlockDef, Effect } from '../core/schema.js';
import { BlockDefSchema } from '../core/schema.js';
import type { Registry } from '../core/registry.js';
import { getEffectVocabulary, checkEffectParameters } from '../effects/vocabulary.js';
import { PhaserKitError } from '../core/errors.js';
import { builtinRules, validateRules } from '../interactions/rules.js';
import {
  allFalse,
  compareSignatures,
  controlSignatures,
  expectedSignature,
  gridSignature,
  platformerSignature,
  SIGNATURE_KEYS,
  type Signature,
} from './signature.js';

export interface Check {
  name: string;
  passed: boolean;
  detail: string;
}

export interface ConformanceReport {
  id: string;
  passed: boolean;
  checks: Check[];
}

export const CHECK_NAMES = [
  'schema',
  'vocabulary',
  'params',
  'grid-signature',
  'platformer-signature',
  'signature-agreement',
  'override-reason',
  'interaction-rules',
] as const;

export type CheckName = (typeof CHECK_NAMES)[number];

function check(name: CheckName, passed: boolean, detail: string): Check {
  return { name, passed, detail };
}

function effectsOf(def: BlockDef): Effect[] {
  return Array.isArray(def.effects) ? def.effects : [];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function overrideReason(def: BlockDef, adapter: 'grid' | 'platformer'): string | undefined {
  const overrides = def.adapterOverrides;
  if (!overrides) return undefined;
  if (overrides[adapter] === undefined) return undefined;
  const reason = overrides.reason;
  return typeof reason === 'string' && reason.trim().length > 0
    ? reason
    : undefined;
}

function signatureDetail(signature: Signature): string {
  return SIGNATURE_KEYS.map((key) => `${key}=${signature[key]}`).join(', ');
}

function schemaCheck(def: BlockDef): Check {
  const parsed = BlockDefSchema.safeParse(def);
  if (parsed.success) {
    return check('schema', true, 'valid BlockDef');
  }

  const issue = parsed.error.issues[0];
  const path = issue?.path.join('.') || '(root)';
  return check('schema', false, `${path}: ${issue?.message ?? 'invalid definition'}`);
}

function vocabularyCheck(def: BlockDef): Check {
  const unknown = effectsOf(def).filter(
    (effect) => !getEffectVocabulary(effect?.kind as Effect['kind'])
  );

  if (unknown.length === 0) {
    return check('vocabulary', true, 'all effect kinds are in the v1 vocabulary');
  }

  return check(
    'vocabulary',
    false,
    `unknown effect kind(s): ${unknown
      .map((effect) => String((effect as { kind?: unknown })?.kind))
      .join(', ')}`
  );
}

function paramsCheck(def: BlockDef): Check {
  for (const effect of effectsOf(def)) {
    const issue = checkEffectParameters(
      effect as unknown as { kind: string; [key: string]: unknown }
    );
    if (issue) {
      return check('params', false, issue.message);
    }
  }

  return check('params', true, 'all effect parameters are in range');
}

interface SignatureResult {
  signature?: Signature;
  error?: string;
}

function deriveGrid(def: BlockDef, reg: Registry): SignatureResult {
  try {
    return { signature: gridSignature(def, reg) };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

function derivePlatformer(def: BlockDef): SignatureResult {
  try {
    return { signature: platformerSignature(def) };
  } catch (error) {
    return { error: errorMessage(error) };
  }
}

function controlsNeutral(reg: Registry): string | undefined {
  const controls = controlSignatures(reg);
  const problems: string[] = [];

  for (const [adapter, signatures] of Object.entries(controls)) {
    for (const [id, signature] of Object.entries(signatures)) {
      if (!allFalse(signature)) {
        problems.push(`${adapter}:${id} ${signatureDetail(signature)}`);
      }
    }
  }

  return problems.length > 0 ? problems.join('; ') : undefined;
}

function signatureCheck(
  name: 'grid-signature' | 'platformer-signature',
  adapter: 'grid' | 'platformer',
  def: BlockDef,
  result: SignatureResult,
  controlsError: string | undefined
): Check {
  if (controlsError) {
    return check(name, false, `control baseline is not neutral: ${controlsError}`);
  }

  if (!result.signature) {
    return check(name, false, result.error ?? 'signature unavailable');
  }

  const expected = expectedSignature(def);
  const differences = compareSignatures(expected, result.signature);
  const detail = `${signatureDetail(result.signature)} (expected ${signatureDetail(expected)})`;

  if (differences.length === 0) {
    return check(name, true, detail);
  }

  const reason = overrideReason(def, adapter);
  if (reason) {
    return check(
      name,
      true,
      `${detail}; allowed by adapter override: ${reason}`
    );
  }

  return check(
    name,
    false,
    `${detail}; declared effect(s) not observable: ${differences.join(', ')}`
  );
}

function agreementCheck(
  def: BlockDef,
  grid: SignatureResult,
  platformer: SignatureResult
): Check {
  if (!grid.signature || !platformer.signature) {
    return check(
      'signature-agreement',
      false,
      'cannot compare signatures because one adapter failed to derive one'
    );
  }

  const differences = compareSignatures(grid.signature, platformer.signature);
  if (differences.length === 0) {
    return check('signature-agreement', true, 'grid and platformer signatures match');
  }

  const reason = def.adapterOverrides?.reason;
  if (typeof reason === 'string' && reason.trim().length > 0) {
    return check(
      'signature-agreement',
      true,
      `adapters differ on ${differences.join(', ')}; allowed by override: ${reason}`
    );
  }

  return check(
    'signature-agreement',
    false,
    `grid ${signatureDetail(grid.signature)} vs platformer ${signatureDetail(
      platformer.signature
    )}; differs on ${differences.join(', ')}`
  );
}

function overrideReasonCheck(def: BlockDef): Check {
  const overrides = def.adapterOverrides;
  if (!overrides) {
    return check('override-reason', true, 'no adapter overrides declared');
  }

  const reason = overrides.reason;
  if (typeof reason === 'string' && reason.trim().length > 0) {
    return check('override-reason', true, `override reason: ${reason}`);
  }

  return check(
    'override-reason',
    false,
    'adapterOverrides is present but has no reason'
  );
}

function interactionRulesCheck(def: BlockDef, reg: Registry): Check {
  if (!def.element) {
    return check('interaction-rules', true, 'block has no element');
  }

  try {
    validateRules(builtinRules, reg);
  } catch (error) {
    const message =
      error instanceof PhaserKitError ? `${error.code}: ${error.message}` : errorMessage(error);
    return check('interaction-rules', false, message);
  }

  return check(
    'interaction-rules',
    true,
    'all interaction rules reference registered blocks and are acyclic'
  );
}

export function runConformance(def: BlockDef, reg: Registry): ConformanceReport {
  const id = typeof def?.id === 'string' ? def.id : 'unknown';
  const checks: Check[] = [];

  checks.push(schemaCheck(def));
  checks.push(vocabularyCheck(def));
  checks.push(paramsCheck(def));

  const controlsError = controlsNeutral(reg);
  const grid = deriveGrid(def, reg);
  const platformer = derivePlatformer(def);

  checks.push(signatureCheck('grid-signature', 'grid', def, grid, controlsError));
  checks.push(
    signatureCheck('platformer-signature', 'platformer', def, platformer, controlsError)
  );
  checks.push(agreementCheck(def, grid, platformer));
  checks.push(overrideReasonCheck(def));
  checks.push(interactionRulesCheck(def, reg));

  return {
    id,
    passed: checks.every((entry) => entry.passed),
    checks,
  };
}

export function runAll(reg: Registry): ConformanceReport[] {
  return reg
    .list()
    .slice()
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((def) => runConformance(def, reg));
}
