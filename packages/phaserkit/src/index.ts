// Public API entry point for phaserkit
// This is pure TypeScript with no Phaser dependency.

export { createRegistry } from './core/registry.js';
export type { Registry } from './core/registry.js';

export { parseLevel, serializeLevel, defaultLegend } from './core/level.js';
export type { Level } from './core/schema.js';

export { effectVocabulary, getEffectVocabulary } from './core/schema.js';
export type { EffectKind } from './effects/vocabulary.js';

import { PhaserKitError, PhaserKitErrorCode, type PhaserKitErrorDetails } from './core/errors.js';
export { PhaserKitError, PhaserKitErrorCode };
export type { PhaserKitErrorDetails };

export { BlockDefSchema, EffectSchema, LevelSchema } from './core/schema.js';
export type { BlockDef, Effect } from './core/schema.js';

export { builtins } from './blocks/index.js';