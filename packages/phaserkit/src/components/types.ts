// Public component contract (pure). One ComponentDef is shared by every adapter;
// adapter-specific behavior lives in handlers registered per behavior kind.
import type { GridBehavior } from '../grid/scene.js';

export type AdapterName = 'grid' | 'platformer';
export type ComponentCategory =
  | 'object' | 'surface' | 'element' | 'hazard' | 'mechanism' | 'field' | 'collectible';

export interface AnimDef { frames: number[]; fps: number; loop?: boolean }

export interface VisualDef {
  /** Logical asset id, resolved by a skin (default kit skin or a game skin). */
  asset: string;
  frame?: number;
  animations?: Record<string, AnimDef>;
  tint?: number;
}

export interface CollisionDef {
  solid: boolean;
  /** Per-adapter override of `solid` (e.g. ice is a solid surface in the platformer but walkable in the grid). */
  solidIn?: Partial<Record<AdapterName, boolean>>;
  pushable?: boolean;
  mass?: number;
  bounce?: number;
  friction?: number;
  shape?: 'cell' | 'box' | 'circle';
}

export interface BehaviorRef { kind: string; params?: Record<string, unknown> }

export interface PropSpec {
  type: 'number' | 'string' | 'boolean';
  default?: number | string | boolean;
  values?: string[];
  min?: number;
  max?: number;
  description?: string;
}

export interface ComponentDef {
  id: string;
  name: string;
  category: ComponentCategory;
  /** grid: terrain cell vs. entity. platformer: static tile vs. physics body. */
  kind: 'tile' | 'object';
  tags: string[];
  visual: VisualDef;
  collision: CollisionDef;
  behaviors: BehaviorRef[];
  properties?: Record<string, PropSpec>;
  events?: string[];
  /** Declare an adapter as unsupported (with a reason) instead of providing handlers. */
  adapters?: Partial<Record<AdapterName, 'none'>> & { reason?: string };
}

export interface ParamSpec {
  name: string;
  type: 'number' | 'string' | 'boolean' | 'string[]';
  required?: boolean;
  default?: unknown;
  min?: number;
  max?: number;
  values?: string[];
}

/** Runtime-only. Context type is owned by the adapter that calls it. */
export interface PlatformerBehavior<Ctx = unknown> {
  create?(ctx: Ctx): void;
  update?(ctx: Ctx, deltaMs: number): void;
  onOverlap?(ctx: Ctx, other: unknown): void;
  onCollide?(ctx: Ctx, other: unknown): void;
  onEvent?(ctx: Ctx, event: { type: string; data?: unknown }): void;
  destroy?(ctx: Ctx): void;
}

export interface BehaviorDef {
  kind: string;
  params?: ParamSpec[];
  grid?: GridBehavior;
  platformer?: PlatformerBehavior;
}

export interface ComponentPlugin {
  name?: string;
  behaviors?: BehaviorDef[];
  components?: ComponentDef[];
}
