// Phaser-free context handed to platformer behaviors. The Phaser runtime implements it
// (bodies wrap Arcade bodies); tests implement it with plain objects.
export interface PSurface { drag?: number; belt?: number; swim?: { drag: number; buoyancy: number } }

export interface PBody {
  readonly id: number;
  readonly comp: string;
  readonly tags: readonly string[];
  x: number; y: number; vx: number; vy: number;
  readonly props: Record<string, unknown>;
  alive: boolean;
  /** False for static terrain/zones (they must never be teleported or launched). Absent = movable. */
  readonly moves?: boolean;
  setVelocity(vx: number, vy: number): void;
  addVelocity(dx: number, dy: number): void;
  setSurface(s: PSurface): void;
  setSolid(solid: boolean): void;
  teleport(x: number, y: number): void;
  remove(): void;
}

export interface PlatformerWorld {
  readonly now: number;
  /** Pixels per cell for behavior params expressed in cells (radius, range). Defaults to 32 when absent. */
  readonly unit?: number;
  readonly player: PBody | undefined;
  bodies(): readonly PBody[];
  overlapping(b: PBody): readonly PBody[];
  emit(type: string, data?: Record<string, unknown>): void;
  damagePlayer(amount: number, knock: { x: number; y: number }, cause: string): void;
  damageBody(b: PBody, amount: number, cause: string): void;
  stun(b: PBody, ms: number): void;
  breakAt(x: number, y: number, radiusPx: number): void;
  power(channel: string): void;
  isPowered(channel: string): boolean;
  replace(b: PBody, componentId: string): void;
}

export interface PlatformerCtx { self: PBody; params: Record<string, unknown>; world: PlatformerWorld }
