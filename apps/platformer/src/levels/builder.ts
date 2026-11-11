// Authoring helper: paints deliberate layouts into the v2 row format. Output is plain level data;
// nothing here runs in the game.
import type { LevelV2 } from '../levelFormat.js';

type Props = Record<string, string | number | boolean>;
type Meta = LevelV2['meta'];

export class Stage {
  readonly t: string[][]; readonly o: string[][];
  private legend: LevelV2['objectLegend'] = {};
  private keys = new Map<string, string>();
  private enemies: LevelV2['enemies'] = [];
  private cps: { x: number; y: number }[] = [];
  private mov: LevelV2['moving'] = [];
  spawn = { x: 2, y: 0 }; goal = { x: 0, y: 0 };
  constructor(readonly w: number, readonly h: number) {
    this.t = Array.from({ length: h }, () => Array<string>(w).fill('.'));
    this.o = Array.from({ length: h }, () => Array<string>(w).fill('.'));
  }
  /** Fill terrain rectangle (inclusive) with `ch`. */
  rect(x0: number, y0: number, x1: number, y1: number, ch: string) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.t[y][x] = ch; return this; }
  /** Solid ground whose walkable surface is row `top`, filled to the bottom of the map. */
  ground(x0: number, x1: number, top: number, ch = '#') { return this.rect(x0, top, x1, this.h - 1, ch); }
  /** A floating one-way (default) or solid platform on row y. */
  plat(x0: number, x1: number, y: number, ch = '=') { return this.rect(x0, y, x1, y, ch); }
  /** Water body: surface row `top`, down to the bottom. */
  water(x0: number, x1: number, top: number) { return this.rect(x0, top, x1, this.h - 1, 'W'); }
  /** Place a terrain char row-wise at the given cells. */
  put(ch: string, ...cells: [number, number][]) { cells.forEach(([x, y]) => { this.t[y][x] = ch; }); return this; }
  /** Place an object-layer component; identical (component, props) share a legend char. */
  obj(c: string, x: number, y: number, props?: Props) {
    const k = c + JSON.stringify(props ?? {});
    let ch = this.keys.get(k);
    if (!ch) { ch = 'abcdefghijklmnopqrstuvwxyzABCDEFGHJKLMNOPQRSTUVWYZ0123456789'[this.keys.size]; this.keys.set(k, ch); this.legend[ch] = props ? { c, props } : { c }; }
    this.o[y][x] = ch; return this;
  }
  /** Souls are the shared `spark` collectible. */
  soul(x: number, y: number) { return this.obj('spark', x, y); }
  enemy(kind: LevelV2['enemies'][number]['kind'], x: number, y: number, props?: Props) { this.enemies.push(props ? { kind, x, y, props } : { kind, x, y }); return this; }
  checkpoint(x: number, y: number) { this.cps.push({ x, y }); return this; }
  mover(x: number, y: number, dx: number, dy: number, speed: number, w: number) { this.mov.push({ x, y, dx, dy, speed, w }); return this; }
  build(id: string, name: string, world: LevelV2['world'], meta: Meta, hint?: string): LevelV2 {
    return {
      version: 2, id, name, ...(hint ? { hint } : {}), world,
      tiles: this.t.map((r) => r.join('')), objects: this.o.map((r) => r.join('')), objectLegend: this.legend,
      enemies: this.enemies, checkpoints: this.cps, moving: this.mov, spawn: this.spawn, goal: this.goal, meta,
    };
  }
}

export const WORLDS = {
  gate: { id: 1, name: 'Moonlit Gate', theme: 'moonlit-graveyard' },
  crypt: { id: 2, name: 'Drowned Crypt', theme: 'flooded-crypt' },
  vault: { id: 3, name: 'Powder Vault', theme: 'powder-vault' },
  chapel: { id: 4, name: 'Storm Chapel', theme: 'storm-chapel' },
} as const;
