// Zod schemas for Effect, BlockDef, and Level.
// This is pure TypeScript with no Phaser dependency.

import { z } from 'zod';
import { effectVocabulary, getEffectVocabulary } from '../effects/vocabulary.js';

// Effect schemas
export const SlideEffectSchema = z.object({
  kind: z.literal('slide'),
  friction: z.number().min(0).max(1),
});

export const LaunchEffectSchema = z.object({
  kind: z.literal('launch'),
  power: z.number().int().min(1).max(8),
  direction: z.literal('up'),
});

export const HazardEffectSchema = z.object({
  kind: z.literal('hazard'),
});

export const SwimEffectSchema = z.object({
  kind: z.literal('swim'),
  drag: z.number().min(0).max(1),
  buoyancy: z.number().min(0).max(1),
});

export const ConveyorEffectSchema = z.object({
  kind: z.literal('conveyor'),
  direction: z.enum(['left', 'right']),
  speed: z.number().int().min(1).max(4),
});

export const EffectSchema: z.ZodType<
  | z.infer<typeof SlideEffectSchema>
  | z.infer<typeof LaunchEffectSchema>
  | z.infer<typeof HazardEffectSchema>
  | z.infer<typeof SwimEffectSchema>
  | z.infer<typeof ConveyorEffectSchema>
> = z.discriminatedUnion('kind', [
  SlideEffectSchema,
  LaunchEffectSchema,
  HazardEffectSchema,
  SwimEffectSchema,
  ConveyorEffectSchema,
]);

export type Effect = z.infer<typeof EffectSchema>;

// BlockDef schema
const BlockIdSchema = z.string().regex(/^[a-z][a-z0-9-]*$/);

const ElementSchema = z.enum(['fire', 'water', 'ice']).optional();

const AdapterOverrideSchema = z.object({
  grid: z.unknown().optional(),
  platformer: z.unknown().optional(),
  reason: z.string().min(1),
});

export const BlockDefSchema = z.object({
  id: BlockIdSchema,
  tags: z.array(z.string()),
  solid: z.boolean(),
  element: ElementSchema,
  effects: z.array(EffectSchema),
  adapterOverrides: AdapterOverrideSchema.optional(),
});

export type BlockDef = z.infer<typeof BlockDefSchema>;

// Level schema
export const SpawnSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

export const LevelSchema = z.object({
  version: z.literal(1),
  name: z.string(),
  mode: z.enum(['grid', 'platformer']),
  tiles: z.array(z.string()), // Array of row strings, each char is a tile
  legend: z.record(z.string().length(1), BlockIdSchema).optional(),
  spawn: SpawnSchema,
  goal: SpawnSchema,
  hint: z.string().optional(),
  solution: z.string().optional(),
});

export type Level = z.infer<typeof LevelSchema>;

// Helper to get effect vocabulary for external use
export { effectVocabulary, getEffectVocabulary };
export type { EffectKind } from '../effects/vocabulary.js';