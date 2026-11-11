// Behavior-parameter overrides and the code generated from the playground state.
import { createComponentRegistry, type BehaviorRef, type ComponentDef, type ComponentRegistry, type ParamSpec } from 'phaserkit/components';
import type { Layout } from './layout.js';
import { toGridLevel, toPlatformerArgs } from './layout.js';

export type ParamOverrides = Record<string, Record<string, Record<string, unknown>>>; // component -> behavior kind -> params

/** Params a behavior handler declares but does NOT read in the given adapter (checked against packages/phaserkit/src/{grid,platformer}/behaviors.ts). */
export const unusedParams: Record<'grid' | 'platformer', Record<string, string[]>> = {
  grid: { liquid: ['drag', 'buoyancy'] },
  platformer: { explosive: ['ignitedBy'], liquid: ['fillInto'] },
};

export interface InspectableParam { behavior: string; spec: ParamSpec; value: unknown }

/** Behavior params the inspector may edit: the behavior must have a handler for the adapter, and the handler must read the param. */
export function inspectableParams(registry: ComponentRegistry, comp: string, adapter: 'grid' | 'platformer', overrides: ParamOverrides = {}): InspectableParam[] {
  const def = registry.get(comp);
  if (!def) return [];
  const out: InspectableParam[] = [];
  for (const ref of def.behaviors) {
    const b = registry.behavior(ref.kind);
    if (!b?.[adapter]) continue;
    const resolved = { ...registry.params(comp, ref.kind), ...(overrides[comp]?.[ref.kind] ?? {}) };
    for (const spec of b.params ?? []) {
      if (unusedParams[adapter][ref.kind]?.includes(spec.name)) continue;
      out.push({ behavior: ref.kind, spec, value: resolved[spec.name] });
    }
  }
  return out;
}

/** Per-component behavior edits: add behavior refs, remove behavior kinds. */
export type BehaviorEdits = Record<string, { add?: BehaviorRef[]; remove?: string[] }>;

export interface Configured { registry: ComponentRegistry; errors: string[] }

const configure = (def: ComponentDef, o: Record<string, Record<string, unknown>> | undefined, e: BehaviorEdits[string] | undefined): ComponentDef => ({
  ...def,
  behaviors: [
    ...def.behaviors.filter((b) => !e?.remove?.includes(b.kind)).map((b) => (o?.[b.kind] ? { ...b, params: { ...b.params, ...o[b.kind] } } : b)),
    ...(e?.add ?? []),
  ],
});

/** Rebuild a registry with parameter/behavior overrides applied. Public registry API only (defineBehavior + registerComponent).
 *  A configuration the registry rejects (unknown behavior, no handler for an adapter, bad param) falls back to the original definition and is reported. */
export function createConfiguredRegistry(base: ComponentRegistry, overrides: ParamOverrides, edits: BehaviorEdits = {}): Configured {
  const registry = createComponentRegistry();
  const errors: string[] = [];
  base.behaviors().forEach((b) => registry.defineBehavior(b));
  for (const def of base.list()) {
    try { registry.registerComponent(configure(def, overrides[def.id], edits[def.id])); } catch (e) {
      errors.push(`${def.id}: ${(e as Error).message}`);
      registry.registerComponent(def);
    }
  }
  return { registry, errors };
}

export interface CodegenState { layout: Layout; overrides: ParamOverrides; edits?: BehaviorEdits; crystal: boolean; turbo?: boolean; adapter: 'grid' | 'platformer' }

const J = (v: unknown, indent = 2) => JSON.stringify(v, null, indent);

export function generateRegistryCode(s: Pick<CodegenState, 'overrides' | 'crystal' | 'edits' | 'turbo'>): string {
  const edits = s.edits ?? {};
  const keys = [...new Set([...Object.keys(s.overrides), ...Object.keys(edits)])].filter((c) => Object.keys(s.overrides[c] ?? {}).length || edits[c]?.add?.length || edits[c]?.remove?.length);
  const lines = [
    `import { createComponentRegistry, createDefaultComponentRegistry${s.crystal ? ', chargedCrystalPlugin' : ''} } from 'phaserkit/components';`,
    ...(s.turbo ? [`import { turboBehavior } from './custom-behavior'; // see snippets/custom-behavior.ts`] : []),
    '',
    `const base = createDefaultComponentRegistry({ crystal: false });`,
  ];
  if (s.crystal) lines.push('base.use(chargedCrystalPlugin); // custom component: behaviors + component, no core changes');
  if (s.turbo) lines.push('base.defineBehavior(turboBehavior); // custom behavior, available to any component');
  if (!keys.length) { lines.push('const registry = base;'); return lines.join('\n'); }
  lines.push(
    '// Overrides: rebuild the registry with the configured component definitions.',
    `const overrides: Record<string, Record<string, Record<string, unknown>>> = ${J(Object.fromEntries(keys.map((k) => [k, s.overrides[k] ?? {}])), 2)};`,
    `const edits: Record<string, { add?: BehaviorRef[]; remove?: string[] }> = ${J(Object.fromEntries(keys.filter((k) => edits[k]).map((k) => [k, edits[k]])), 2)};`,
    'const registry = createComponentRegistry();',
    'base.behaviors().forEach((b) => registry.defineBehavior(b));',
    'for (const def of base.list()) {',
    '  const o = overrides[def.id], e = edits[def.id];',
    '  registry.registerComponent({',
    '    ...def,',
    '    behaviors: [',
    '      ...def.behaviors.filter((b) => !e?.remove?.includes(b.kind)).map((b) => (o?.[b.kind] ? { ...b, params: { ...b.params, ...o[b.kind] } } : b)),',
    '      ...(e?.add ?? []),',
    '    ],',
    '  });',
    '}',
  );
  lines[0] = lines[0].replace("import { createComponentRegistry,", "import { createComponentRegistry, type BehaviorRef,");
  return lines.join('\n');
}

export function generateScene(s: CodegenState, registry: ComponentRegistry): string {
  if (s.adapter === 'platformer') {
    const a = toPlatformerArgs(s.layout, registry);
    return [
      `import { createPlatformerRuntime } from 'phaserkit/platformer';`,
      `import { preloadDefaultAssets, registerDefaultAnimations } from 'phaserkit/skin';`,
      '',
      '// in your own Phaser scene: preload() { preloadDefaultAssets(this); }',
      'registerDefaultAnimations(this);',
      'const rt = createPlatformerRuntime(this, { registry, tileSize: 32, autoUpdate: true });',
      `rt.addTiles(${J(a.rows, 2)}, ${J(a.legend, 2)});`,
      `rt.addMany(${J(a.objects.map((o) => ({ comp: o.comp, x: o.x, y: o.y, ...(Object.keys(o.props).length ? { props: o.props } : {}) })), 2)});`,
    ].join('\n');
  }
  return [
    `import { createScene, resolveTurn } from 'phaserkit';`,
    `import { createGridView } from 'phaserkit/grid-view';`,
    '',
    `const level = ${J(toGridLevel(s.layout, registry), 2)};`,
    'let state = createScene(level, registry);',
    'const view = createGridView(this, state, { registry, cell: 32 });',
    '// one turn: resolve, then animate the ordered events',
    `const turn = resolveTurn(state, 'R', registry);`,
    'await view.play(turn.events, turn.scene);',
    'state = turn.scene;',
  ].join('\n');
}

/** Instance properties a component declares but whose handler ignores in an adapter (checked against the handlers' source). */
export const unusedProps: Record<'grid' | 'platformer', Record<string, string[]>> = {
  grid: {},
  platformer: { spring: ['dir'], 'magnet-block': ['polarity'] },
};
