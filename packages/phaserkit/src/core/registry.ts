// Registry for block definitions.
// This is pure TypeScript with no Phaser dependency.

import { BlockDefSchema, type BlockDef } from './schema.js';
import { PhaserKitError, PhaserKitErrorCode } from './errors.js';
import { checkEffectParameters } from '../effects/vocabulary.js';
import { builtins } from '../blocks/index.js';

interface RegistryData {
  blocks: Map<string, BlockDef>;
  frozen: boolean;
}

export interface Registry {
  register(def: BlockDef, opts?: { overwrite?: boolean }): void;
  get(id: string): BlockDef | undefined;
  list(): BlockDef[];
  freeze(): void;
}

function validateBlockDef(def: BlockDef): void {
  // Validate effect kinds and parameters against the shared vocabulary.
  for (const effect of def.effects) {
    const issue = checkEffectParameters(effect as unknown as {
      kind: string;
      [key: string]: unknown;
    });

    if (issue) {
      const code =
        issue.code === 'UNKNOWN_EFFECT'
          ? PhaserKitErrorCode.UNKNOWN_EFFECT
          : PhaserKitErrorCode.INVALID_EFFECT_PARAM;

      throw new PhaserKitError(code, issue.message, {
        blockId: def.id,
        effectKind: effect.kind,
        paramName: issue.paramName,
      });
    }
  }

  // Validate adapterOverrides has reason if present
  if (def.adapterOverrides && !def.adapterOverrides.reason) {
    throw new PhaserKitError(
      PhaserKitErrorCode.OVERRIDE_WITHOUT_REASON,
      `Block ${def.id} has adapterOverrides but no reason`,
      { blockId: def.id }
    );
  }
}

export function createRegistry(opts?: { builtins?: boolean }): Registry {
  const data: RegistryData = {
    blocks: new Map(),
    frozen: false,
  };

  if (opts?.builtins !== false) {
    // Register built-in blocks synchronously
    for (const block of builtins) {
      data.blocks.set(block.id, block);
    }
  }

  const registry: Registry = {
    register(def: BlockDef, opts?: { overwrite?: boolean }): void {
      if (data.frozen) {
        throw new PhaserKitError(
          PhaserKitErrorCode.REGISTRY_FROZEN,
          'Cannot register blocks after registry is frozen'
        );
      }

      // Validate against schema first
      const parsed = BlockDefSchema.safeParse(def);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new PhaserKitError(
          PhaserKitErrorCode.UNKNOWN_EFFECT, // Reusing code since it's a schema validation issue
          `Invalid block definition: ${issue?.message || 'unknown error'}`,
          { blockId: def.id }
        );
      }

      // Check for duplicates
      if (data.blocks.has(def.id) && !opts?.overwrite) {
        throw new PhaserKitError(
          PhaserKitErrorCode.DUPLICATE_BLOCK,
          `Block ${def.id} is already registered`,
          { blockId: def.id }
        );
      }

      // Validate effect parameters
      validateBlockDef(def);

      // Register
      data.blocks.set(def.id, def);
    },

    get(id: string): BlockDef | undefined {
      return data.blocks.get(id);
    },

    list(): BlockDef[] {
      return Array.from(data.blocks.values());
    },

    freeze(): void {
      data.frozen = true;
    },
  };

  return registry;
}