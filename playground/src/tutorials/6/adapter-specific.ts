// Adapter-specific meaning without duplicating the definition.
import { createDefaultComponentRegistry, type ComponentDef, type ComponentRegistry } from 'phaserkit/components';

// 1) One definition, two collision meanings: solid ice in the platformer, walkable (sliding) in the grid.
export const slickFloor: ComponentDef = {
  id: 'slick-floor', name: 'Slick Floor', category: 'surface', kind: 'tile', tags: ['ice'],
  visual: { asset: 'ice' },
  collision: { solid: true, solidIn: { grid: false }, friction: 0.05 },
  behaviors: [{ kind: 'slide', params: { friction: 0.02 } }],
};

// 2) A component that only makes sense in one adapter must say so, with a reason. Registration throws otherwise.
export const beamLamp: ComponentDef = {
  id: 'beam-lamp', name: 'Beam Lamp', category: 'field', kind: 'object', tags: ['laser'],
  visual: { asset: 'emitter' },
  collision: { solid: true },
  behaviors: [{ kind: 'emits-beam' }],
  adapters: { platformer: 'none', reason: 'beam tracing is a discrete grid mechanic' },
};

export function supportReport(): Array<{ id: string; grid: boolean; platformer: boolean; solidInGrid: boolean; solidInPlatformer: boolean }> {
  const registry: ComponentRegistry = createDefaultComponentRegistry();
  registry.registerComponent(slickFloor);
  registry.registerComponent(beamLamp);
  return [slickFloor.id, beamLamp.id].map((id) => {
    const def = registry.require(id);
    return {
      id,
      grid: registry.supports(id, 'grid'),
      platformer: registry.supports(id, 'platformer'),
      solidInGrid: def.collision.solidIn?.grid ?? def.collision.solid,
      solidInPlatformer: def.collision.solidIn?.platformer ?? def.collision.solid,
    };
  });
}
