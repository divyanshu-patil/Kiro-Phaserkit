// Component catalog generated from a live registry. Nothing here is hand-written per component.
import { createDefaultComponentRegistry, type ComponentRegistry, type ComponentDef, type ParamSpec, type PropSpec } from 'phaserkit/components';
import { defaultSkin, textureFrames, type SkinEntry, type SkinTexture } from 'phaserkit/skin';

export interface CatalogBehavior {
  kind: string;
  /** Param specs declared by the behavior definition. */
  specs: ParamSpec[];
  /** Params with defaults applied for this component. */
  resolved: Record<string, unknown>;
  adapters: { grid: boolean; platformer: boolean };
}
export interface CatalogSprite { adapter: 'grid' | 'platformer'; texture: SkinTexture; frame: number; frames: { frameWidth: number; frameHeight: number } }
export interface CatalogEntry {
  id: string; name: string; category: ComponentDef['category']; kind: ComponentDef['kind'];
  tags: string[]; behaviors: CatalogBehavior[];
  properties: Array<{ name: string } & PropSpec>;
  events: string[];
  collision: ComponentDef['collision'];
  adapters: { grid: boolean; platformer: boolean; reason?: string };
  sprites: CatalogSprite[];
  assetId: string;
}

function spriteFor(adapter: 'grid' | 'platformer', def: ComponentDef): CatalogSprite | undefined {
  const table: Record<string, SkinEntry> = defaultSkin[adapter];
  const e = table[def.id] ?? table[def.visual.asset];
  return e ? { adapter, texture: e.texture, frame: e.frame, frames: textureFrames[e.texture] } : undefined;
}

export function buildCatalog(registry: ComponentRegistry = createDefaultComponentRegistry()): CatalogEntry[] {
  return registry.list().map((def) => ({
    id: def.id, name: def.name, category: def.category, kind: def.kind, tags: def.tags,
    behaviors: def.behaviors.map((ref) => {
      const b = registry.behavior(ref.kind);
      return {
        kind: ref.kind, specs: b?.params ?? [], resolved: registry.params(def.id, ref.kind),
        adapters: { grid: !!b?.grid, platformer: !!b?.platformer },
      };
    }),
    properties: Object.entries(def.properties ?? {}).map(([name, spec]) => ({ name, ...spec })),
    events: def.events ?? [],
    collision: def.collision,
    adapters: { grid: registry.supports(def.id, 'grid'), platformer: registry.supports(def.id, 'platformer'), reason: def.adapters?.reason },
    sprites: (['grid', 'platformer'] as const).flatMap((a) => spriteFor(a, def) ?? []),
    assetId: def.visual.asset,
  }));
}

/** Rows for the interaction table: every `reacts` behavior, read from the registry. */
export function reactionRows(registry: ComponentRegistry = createDefaultComponentRegistry()) {
  const rows: Array<{ component: string; adjacentTag: string; effect: string }> = [];
  for (const def of registry.list()) {
    for (const ref of def.behaviors.filter((b) => b.kind === 'reacts')) {
      const p = registry.params(def.id, 'reacts');
      const parts = [p.into ? `becomes ${String(p.into)}` : '', p.remove ? 'is removed' : '', p.ignite ? 'ignites' : ''].filter(Boolean);
      rows.push({ component: def.id, adjacentTag: String(p.adjacentTag ?? ref.params?.adjacentTag), effect: parts.join(', ') || 'no effect' });
    }
  }
  return rows;
}
