// Unit tests for effect schemas
import { describe, it, expect } from 'vitest';
import {
  SlideEffectSchema,
  LaunchEffectSchema,
  HazardEffectSchema,
  SwimEffectSchema,
  ConveyorEffectSchema,
  EffectSchema,
} from './schema.js';

describe('Effect schemas', () => {
  describe('SlideEffectSchema', () => {
    it('accepts valid slide effect', () => {
      const result = SlideEffectSchema.safeParse({ kind: 'slide', friction: 0.5 });
      expect(result.success).toBe(true);
    });

    it('accepts friction 0', () => {
      const result = SlideEffectSchema.safeParse({ kind: 'slide', friction: 0 });
      expect(result.success).toBe(true);
    });

    it('accepts friction 1', () => {
      const result = SlideEffectSchema.safeParse({ kind: 'slide', friction: 1 });
      expect(result.success).toBe(true);
    });

    it('rejects friction < 0', () => {
      const result = SlideEffectSchema.safeParse({ kind: 'slide', friction: -0.1 });
      expect(result.success).toBe(false);
    });

    it('rejects friction > 1', () => {
      const result = SlideEffectSchema.safeParse({ kind: 'slide', friction: 1.1 });
      expect(result.success).toBe(false);
    });
  });

  describe('LaunchEffectSchema', () => {
    it('accepts valid launch effect', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 4, direction: 'up' });
      expect(result.success).toBe(true);
    });

    it('accepts power 1', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 1, direction: 'up' });
      expect(result.success).toBe(true);
    });

    it('accepts power 8', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 8, direction: 'up' });
      expect(result.success).toBe(true);
    });

    it('rejects power < 1', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 0, direction: 'up' });
      expect(result.success).toBe(false);
    });

    it('rejects power > 8', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 9, direction: 'up' });
      expect(result.success).toBe(false);
    });

    it('rejects non-integer power', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 4.5, direction: 'up' });
      expect(result.success).toBe(false);
    });

    it('rejects wrong direction', () => {
      const result = LaunchEffectSchema.safeParse({ kind: 'launch', power: 4, direction: 'down' });
      expect(result.success).toBe(false);
    });
  });

  describe('HazardEffectSchema', () => {
    it('accepts hazard effect', () => {
      const result = HazardEffectSchema.safeParse({ kind: 'hazard' });
      expect(result.success).toBe(true);
    });
  });

  describe('SwimEffectSchema', () => {
    it('accepts valid swim effect', () => {
      const result = SwimEffectSchema.safeParse({ kind: 'swim', drag: 0.4, buoyancy: 0.6 });
      expect(result.success).toBe(true);
    });

    it('accepts drag 0 and buoyancy 0', () => {
      const result = SwimEffectSchema.safeParse({ kind: 'swim', drag: 0, buoyancy: 0 });
      expect(result.success).toBe(true);
    });

    it('rejects drag < 0', () => {
      const result = SwimEffectSchema.safeParse({ kind: 'swim', drag: -0.1, buoyancy: 0.5 });
      expect(result.success).toBe(false);
    });

    it('rejects buoyancy > 1', () => {
      const result = SwimEffectSchema.safeParse({ kind: 'swim', drag: 0.5, buoyancy: 1.1 });
      expect(result.success).toBe(false);
    });
  });

  describe('ConveyorEffectSchema', () => {
    it('accepts valid conveyor right', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'right', speed: 2 });
      expect(result.success).toBe(true);
    });

    it('accepts valid conveyor left', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'left', speed: 1 });
      expect(result.success).toBe(true);
    });

    it('accepts speed 4', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'right', speed: 4 });
      expect(result.success).toBe(true);
    });

    it('rejects speed < 1', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'right', speed: 0 });
      expect(result.success).toBe(false);
    });

    it('rejects speed > 4', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'right', speed: 5 });
      expect(result.success).toBe(false);
    });

    it('rejects non-integer speed', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'right', speed: 2.5 });
      expect(result.success).toBe(false);
    });

    it('rejects invalid direction', () => {
      const result = ConveyorEffectSchema.safeParse({ kind: 'conveyor', direction: 'up', speed: 2 });
      expect(result.success).toBe(false);
    });
  });

  describe('EffectSchema (discriminated union)', () => {
    it('accepts any valid effect', () => {
      const effects = [
        { kind: 'slide', friction: 0.5 },
        { kind: 'launch', power: 4, direction: 'up' },
        { kind: 'hazard' },
        { kind: 'swim', drag: 0.4, buoyancy: 0.6 },
        { kind: 'conveyor', direction: 'right', speed: 2 },
      ];
      for (const effect of effects) {
        const result = EffectSchema.safeParse(effect);
        expect(result.success, `Failed for ${effect.kind}`).toBe(true);
      }
    });
  });
});