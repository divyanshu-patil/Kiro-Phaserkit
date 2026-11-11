// Component + behavior registry (pure). Built-ins use the same public API as plugins.
import { PhaserKitError, PhaserKitErrorCode } from '../core/errors.js';
import type {
  AdapterName, BehaviorDef, ComponentDef, ComponentPlugin, ParamSpec,
} from './types.js';

export interface ComponentRegistry {
  defineBehavior(def: BehaviorDef): void;
  registerComponent(def: ComponentDef): void;
  use(plugin: ComponentPlugin): void;
  get(id: string): ComponentDef | undefined;
  require(id: string): ComponentDef;
  behavior(kind: string): BehaviorDef | undefined;
  list(): ComponentDef[];
  behaviors(): BehaviorDef[];
  /** Adapters that can interpret this component (declared 'none' excluded). */
  supports(id: string, adapter: AdapterName): boolean;
  /** Resolved params (defaults applied) for a behavior ref on a component. */
  params(id: string, kind: string): Record<string, unknown>;
}

const ID = /^[a-z][a-z0-9-]*$/;

function checkParams(componentId: string, kind: string, specs: ParamSpec[], given: Record<string, unknown>) {
  const bad = (name: string, msg: string) => new PhaserKitError(
    PhaserKitErrorCode.INVALID_BEHAVIOR_PARAM, `${componentId}.${kind}.${name}: ${msg}`,
    { componentId, behaviorKind: kind, paramName: name });
  const known = new Set(specs.map((s) => s.name));
  for (const k of Object.keys(given)) if (!known.has(k)) throw bad(k, 'unknown parameter');
  for (const s of specs) {
    const v = given[s.name];
    if (v === undefined) { if (s.required && s.default === undefined) throw bad(s.name, 'required'); continue; }
    if (s.type === 'number') {
      if (typeof v !== 'number' || Number.isNaN(v)) throw bad(s.name, 'must be a number');
      if (s.min !== undefined && v < s.min) throw bad(s.name, `must be >= ${s.min}`);
      if (s.max !== undefined && v > s.max) throw bad(s.name, `must be <= ${s.max}`);
    } else if (s.type === 'boolean') {
      if (typeof v !== 'boolean') throw bad(s.name, 'must be a boolean');
    } else if (s.type === 'string[]') {
      if (!Array.isArray(v) || v.some((x) => typeof x !== 'string')) throw bad(s.name, 'must be string[]');
    } else {
      if (typeof v !== 'string') throw bad(s.name, 'must be a string');
      if (s.values && !s.values.includes(v)) throw bad(s.name, `must be one of ${s.values.join(', ')}`);
    }
  }
}

export function createComponentRegistry(): ComponentRegistry {
  const comps = new Map<string, ComponentDef>();
  const behaviors = new Map<string, BehaviorDef>();

  const reg: ComponentRegistry = {
    defineBehavior(def) {
      if (!ID.test(def.kind)) throw new PhaserKitError(PhaserKitErrorCode.UNKNOWN_BEHAVIOR, `Invalid behavior kind '${def.kind}'`, { behaviorKind: def.kind });
      // Adapter handlers merge per kind, so the grid and platformer halves can be registered separately.
      const prev = behaviors.get(def.kind);
      behaviors.set(def.kind, { ...prev, ...def, params: def.params ?? prev?.params });
    },
    registerComponent(def) {
      if (!ID.test(def.id)) throw new PhaserKitError(PhaserKitErrorCode.UNKNOWN_COMPONENT, `Invalid component id '${def.id}'`, { componentId: def.id });
      if (comps.has(def.id)) throw new PhaserKitError(PhaserKitErrorCode.DUPLICATE_COMPONENT, `Component '${def.id}' already registered`, { componentId: def.id });
      for (const ref of def.behaviors) {
        const b = behaviors.get(ref.kind);
        if (!b) throw new PhaserKitError(PhaserKitErrorCode.UNKNOWN_BEHAVIOR, `Component '${def.id}' uses unknown behavior '${ref.kind}'`, { componentId: def.id, behaviorKind: ref.kind });
        checkParams(def.id, ref.kind, b.params ?? [], ref.params ?? {});
      }
      for (const adapter of ['grid', 'platformer'] as const) {
        if (def.adapters?.[adapter] === 'none') {
          if (!def.adapters.reason) throw new PhaserKitError(PhaserKitErrorCode.ADAPTER_COVERAGE_MISSING, `Component '${def.id}' declares ${adapter}:'none' without a reason`, { componentId: def.id });
          continue;
        }
        // Coverage: at least one behavior must interpret this adapter when behaviors exist.
        if (def.behaviors.length && !def.behaviors.some((r) => behaviors.get(r.kind)?.[adapter])) {
          throw new PhaserKitError(PhaserKitErrorCode.ADAPTER_COVERAGE_MISSING,
            `Component '${def.id}' has no ${adapter} handler; register one or declare adapters.${adapter}='none' with a reason`, { componentId: def.id });
        }
      }
      comps.set(def.id, def);
    },
    use(plugin) {
      // Behaviors first so the plugin's own components can reference them.
      plugin.behaviors?.forEach((b) => reg.defineBehavior(b));
      plugin.components?.forEach((c) => reg.registerComponent(c));
    },
    get: (id) => comps.get(id),
    require(id) {
      const c = comps.get(id);
      if (!c) throw new PhaserKitError(PhaserKitErrorCode.UNKNOWN_COMPONENT, `Unknown component '${id}'`, { componentId: id });
      return c;
    },
    behavior: (kind) => behaviors.get(kind),
    list: () => [...comps.values()],
    behaviors: () => [...behaviors.values()],
    supports(id, adapter) {
      const c = comps.get(id);
      return !!c && c.adapters?.[adapter] !== 'none';
    },
    params(id, kind) {
      const c = reg.require(id);
      const ref = c.behaviors.find((b) => b.kind === kind);
      const out: Record<string, unknown> = {};
      for (const s of behaviors.get(kind)?.params ?? []) if (s.default !== undefined) out[s.name] = s.default;
      return { ...out, ...(ref?.params ?? {}) };
    },
  };
  return reg;
}
