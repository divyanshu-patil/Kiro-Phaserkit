// The default registry: behaviors (both adapters) + shared catalog, all through the public contract.
import { createComponentRegistry, type ComponentRegistry } from './registry.js';
import { gridBehaviors } from '../grid/behaviors.js';
import { platformerBehaviors } from '../platformer/behaviors.js';
import { sharedComponents } from './catalog/shared.js';
import { chargedCrystalPlugin } from './catalog/charged-crystal.js';

export function createDefaultComponentRegistry(opts: { crystal?: boolean } = {}): ComponentRegistry {
  const reg = createComponentRegistry();
  reg.use({ name: 'kit-grid', behaviors: gridBehaviors });
  reg.use({ name: 'kit-platformer', behaviors: platformerBehaviors });
  reg.use({ name: 'kit-shared', components: sharedComponents });
  if (opts.crystal !== false) reg.use(chargedCrystalPlugin);
  return reg;
}
