// Deterministic turn resolution for component-based grid scenes.
// The engine knows only generic things (occupancy, solidity, pushing, phases);
// every mechanic is a behavior registered through the public contract.
import type { ComponentDef } from '../components/types.js';
import type { ComponentRegistry } from '../components/registry.js';
import {
  buildScene,
  DIRS, type BehaviorInstance, type Dir, type Entity, type GridBehavior, type GridBehaviorContext,
  type GridEvent, type GridObject, type GridPhase, type GridScene,
} from './scene.js';

const PHASES: GridPhase[] = ['motion', 'elements', 'forces', 'fields', 'mechanisms', 'resolve'];
const MAX_RERUN = 8;

const cloneVal = (v: unknown): unknown => (Array.isArray(v) ? v.map(cloneVal) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, cloneVal(x)])) : v);
/** Deep copy of a (JSON-shaped) scene; hand-rolled because the solver clones it millions of times. */
export const cloneScene = (s: GridScene): GridScene => ({
  ...s,
  terrain: s.terrain.map((r) => r.slice()),
  objects: s.objects.map((o) => ({ ...o, props: cloneVal(o.props) as GridObject['props'] })),
  player: { ...s.player }, goal: { ...s.goal },
  powered: s.powered.slice(), beams: s.beams.map((b) => ({ ...b })),
});

export interface TurnResult { scene: GridScene; events: GridEvent[] }

interface Inst { inst: BehaviorInstance; beh: GridBehavior; order: number; kind: string }

export function resolveTurn(input: GridScene, dir: Dir, registry: ComponentRegistry): TurnResult {
  if (input.status !== 'playing') return { scene: input, events: [] };
  const scene = cloneScene(input);
  scene.turn += 1;
  const events: GridEvent[] = [];
  const moved = new Map<string, Dir>();
  const engine = makeEngine(scene, registry, events, moved);

  engine.playerStep(dir);
  for (const phase of PHASES) engine.runPhase(phase);

  if (scene.status === 'playing' && scene.player.x === scene.goal.x && scene.player.y === scene.goal.y) {
    scene.status = 'won';
    events.push({ type: 'won', x: scene.goal.x, y: scene.goal.y });
  }
  return { scene, events };
}

/** Recompute derived state (powered channels, beams, door states) without a player move. */
export function refreshScene(input: GridScene, registry: ComponentRegistry): GridScene {
  const scene = cloneScene(input);
  const engine = makeEngine(scene, registry, [], new Map());
  engine.runPhase('fields');
  engine.runPhase('mechanisms');
  return scene;
}

function makeEngine(scene: GridScene, registry: ComponentRegistry, events: GridEvent[], moved: Map<string, Dir>) {
  const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < scene.w && y < scene.h;
  const terrainDef = (x: number, y: number) => (inBounds(x, y) ? registry.get(scene.terrain[y][x]) : undefined);
  const objectsAt = (x: number, y: number) => scene.objects.filter((o) => o.x === x && o.y === y);
  const objDef = (o: GridObject) => registry.require(o.c);
  const hasTag = (c: ComponentDef | undefined, tag: string) => !!c?.tags.includes(tag);
  const entityKey = (e: Entity) => (e.kind === 'player' ? 'p' : `o${e.obj.id}`);
  const pos = (e: Entity) => (e.kind === 'player' ? scene.player : e.obj);
  const isBlockingObj = (o: GridObject) => (objDef(o).collision.solidIn?.grid ?? objDef(o).collision.solid) && o.props.open !== true;

  const instanceFor = (def: ComponentDef, x: number, y: number, obj?: GridObject): BehaviorInstance => ({
    def, params: {},
    get x() { return obj ? obj.x : x; },
    get y() { return obj ? obj.y : y; },
    obj,
  });

  function behaviorsOf(def: ComponentDef) {
    return def.behaviors.map((ref) => ({ ref, beh: registry.behavior(ref.kind)?.grid })).filter((b): b is { ref: typeof b.ref; beh: GridBehavior } => !!b.beh);
  }
  const withParams = (inst: BehaviorInstance, kind: string): BehaviorInstance => ({
    get def() { return inst.def; }, params: registry.params(inst.def.id, kind),
    get x() { return inst.x; }, get y() { return inst.y; }, obj: inst.obj,
  });

  function occupantAt(x: number, y: number): Entity | undefined {
    if (scene.player.x === x && scene.player.y === y) return { kind: 'player' };
    const o = objectsAt(x, y).find((ob) => isBlockingObj(ob) || objDef(ob).collision.pushable);
    return o ? { kind: 'object', obj: o } : undefined;
  }
  const entitiesAt = (x: number, y: number): Entity[] => {
    const out: Entity[] = [];
    if (scene.player.x === x && scene.player.y === y) out.push({ kind: 'player' });
    for (const o of objectsAt(x, y)) out.push({ kind: 'object', obj: o });
    return out;
  };

  function canEnter(x: number, y: number, mover: Entity, dir: Dir): boolean {
    if (!inBounds(x, y)) return false;
    const mdef = mover.kind === 'object' ? objDef(mover.obj) : undefined;
    const t = terrainDef(x, y)!;
    const check = (def: ComponentDef, obj?: GridObject): boolean => {
      const inst = instanceFor(def, x, y, obj);
      let custom = false;
      for (const { ref, beh } of behaviorsOf(def)) {
        if (beh.blocksEntry) {
          custom = true;
          if (beh.blocksEntry({ scene, registry, mover, moverDef: mdef, self: withParams(inst, ref.kind), dir })) return true;
        }
      }
      if (custom) return false;
      return (def.collision.solidIn?.grid ?? def.collision.solid) && (!obj || obj.props.open !== true);
    };
    if (check(t)) return false;
    for (const o of objectsAt(x, y)) {
      if (mover.kind === 'object' && mover.obj === o) continue;
      if (check(objDef(o), o)) return false;
      if (objDef(o).collision.pushable) return false; // pushables occupy their cell
    }
    if (mover.kind === 'object' && scene.player.x === x && scene.player.y === y) return false;
    return true;
  }

  function enterHooks(e: Entity, dir: Dir) {
    const { x, y } = pos(e);
    const mdef = e.kind === 'object' ? objDef(e.obj) : undefined;
    const cells: [ComponentDef, GridObject | undefined][] = [[terrainDef(x, y)!, undefined], ...objectsAt(x, y).filter((o) => !(e.kind === 'object' && e.obj === o)).map((o) => [objDef(o), o] as [ComponentDef, GridObject])];
    for (const [def, obj] of cells) {
      for (const { ref, beh } of behaviorsOf(def)) {
        if (!beh.onEnter) continue;
        const ctx = makeCtx(withParams(instanceFor(def, x, y, obj), ref.kind), scene) as GridBehaviorContext & { mover: Entity; moverDef?: ComponentDef };
        ctx.mover = e; ctx.moverDef = mdef;
        beh.onEnter(ctx);
      }
    }
    void dir;
  }

  function tryMove(e: Entity, dir: Dir): boolean {
    const p = pos(e);
    const nx = p.x + DIRS[dir].dx, ny = p.y + DIRS[dir].dy;
    if (!canEnter(nx, ny, e, dir)) return false;
    const from = { x: p.x, y: p.y };
    p.x = nx; p.y = ny;
    moved.set(entityKey(e), dir);
    events.push({ type: e.kind === 'player' ? 'moved' : 'slid', x: nx, y: ny, from, dir, id: e.kind === 'object' ? e.obj.id : 0, comp: e.kind === 'object' ? e.obj.c : 'player' });
    if (e.kind === 'object' && !scene.objects.includes(e.obj)) return true;
    enterHooks(e, dir);
    return true;
  }

  function playerStep(dir: Dir) {
    const nx = scene.player.x + DIRS[dir].dx, ny = scene.player.y + DIRS[dir].dy;
    if (!inBounds(nx, ny)) { events.push({ type: 'blocked', x: scene.player.x, y: scene.player.y, dir }); return; }
    const occ = occupantAt(nx, ny);
    if (occ && occ.kind === 'object' && objDef(occ.obj).collision.pushable) {
      const bx = nx + DIRS[dir].dx, by = ny + DIRS[dir].dy;
      if (canEnter(bx, by, occ, dir)) {
        const from = { x: occ.obj.x, y: occ.obj.y };
        occ.obj.x = bx; occ.obj.y = by;
        moved.set(entityKey(occ), dir);
        events.push({ type: 'pushed', x: bx, y: by, from, dir, id: occ.obj.id, comp: occ.obj.c });
        enterHooks(occ, dir);
      } else { events.push({ type: 'blocked', x: scene.player.x, y: scene.player.y, dir, comp: occ.obj.c }); return; }
    }
    if (!tryMove({ kind: 'player' }, dir)) events.push({ type: 'blocked', x: scene.player.x, y: scene.player.y, dir });
  }

  function makeCtx(self: BehaviorInstance, before: GridScene): GridBehaviorContext {
    return {
      scene, before, self, registry, moved,
      emit: (type, data, at) => events.push({ type, x: at?.x ?? self.x, y: at?.y ?? self.y, ...(data ?? {}) }),
      inBounds, terrainAt: terrainDef, objectsAt, occupantAt, entitiesAt, def: objDef, hasTag, entityKey,
      neighborHasTag(x, y, tag, source = 'before') {
        const grid = source === 'before' ? before.terrain : scene.terrain;
        return (Object.values(DIRS)).some(({ dx, dy }) => {
          const nx = x + dx, ny = y + dy;
          return inBounds(nx, ny) && hasTag(registry.get(grid[ny][nx]), tag);
        });
      },
      tryMove,
      destroy(obj) { const i = scene.objects.indexOf(obj); if (i >= 0) scene.objects.splice(i, 1); },
      setTerrain(x, y, id) { if (inBounds(x, y)) scene.terrain[y][x] = id; },
      power(ch) { if (!scene.powered.includes(ch)) scene.powered.push(ch); },
      isPowered: (ch) => scene.powered.includes(ch),
      kill(cause) { if (scene.status === 'playing') { scene.status = 'dead'; scene.cause = cause; events.push({ type: 'died', x: scene.player.x, y: scene.player.y, cause }); } },
      rerun() { rerunFlag = true; },
    };
  }

  let rerunFlag = false;

  function collect(phase: GridPhase): Inst[] {
    const list: Inst[] = [];
    const add = (def: ComponentDef, x: number, y: number, obj?: GridObject) => {
      for (const { ref, beh } of behaviorsOf(def)) {
        if ((beh.phase ?? 'motion') === phase && beh.run) list.push({ inst: withParams(instanceFor(def, x, y, obj), ref.kind), beh, order: beh.order ?? 0, kind: ref.kind });
      }
    };
    for (let y = 0; y < scene.h; y++) for (let x = 0; x < scene.w; x++) add(terrainDef(x, y)!, x, y);
    for (const o of scene.objects) add(objDef(o), o.x, o.y, o);
    return list.sort((a, b) => a.order - b.order || a.inst.y - b.inst.y || a.inst.x - b.inst.x || (a.inst.obj?.id ?? 0) - (b.inst.obj?.id ?? 0));
  }

  function runPhase(phase: GridPhase) {
    if (phase === 'fields') { scene.powered = []; scene.beams = []; for (const o of scene.objects) delete o.props.hitBy; }
    for (let wave = 0; wave < MAX_RERUN; wave++) {
      rerunFlag = false;
      const list = collect(phase);
      if (!list.length) break; // nothing to run: skip the snapshot
      const before = cloneScene(scene);
      for (const { inst, beh } of list) {
        if (inst.obj && !scene.objects.includes(inst.obj)) continue;
        if (scene.status !== 'playing' && phase !== 'resolve') break;
        beh.run!(makeCtx(inst, before));
      }
      if (!rerunFlag) break;
    }
  }

  return { playerStep, runPhase };
}

/** Parse + validate a level and compute derived state (beams, powered channels, doors). */
export function createScene(level: unknown, registry: ComponentRegistry): GridScene {
  return refreshScene(buildScene(level, registry), registry);
}
