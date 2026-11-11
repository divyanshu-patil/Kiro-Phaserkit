// Built-in grid behaviors. They use the same public BehaviorDef contract as plugins.
import type { BehaviorDef } from '../components/types.js';
import { DIRS, OPPOSITE, type Dir, type GridBehaviorContext, type GridObject } from './scene.js';

const dirOf = (v: unknown, fallback: Dir): Dir => (v === 'U' || v === 'D' || v === 'L' || v === 'R' ? v : fallback);
const hasBehavior = (ctx: GridBehaviorContext, o: GridObject, kind: string) => ctx.def(o).behaviors.some((b) => b.kind === kind);
const isMetal = (ctx: GridBehaviorContext, o: GridObject) => ctx.def(o).tags.includes('metal');

export const gridBehaviors: BehaviorDef[] = [
  { // generic neighbor reaction: transform terrain, burn/ignite objects
    kind: 'reacts',
    params: [
      { name: 'adjacentTag', type: 'string', required: true },
      { name: 'into', type: 'string' },
      { name: 'remove', type: 'boolean', default: false },
      { name: 'ignite', type: 'boolean', default: false },
    ],
    grid: {
      phase: 'elements',
      run(ctx) {
        const { x, y, obj, params } = ctx.self;
        if (!ctx.neighborHasTag(x, y, params.adjacentTag as string)) return;
        if (obj) {
          if (params.ignite) obj.props.ignited = true;
          if (params.remove) { ctx.destroy(obj); ctx.emit('burned', { comp: obj.c }); }
        }
        if (params.into) {
          const from = ctx.scene.terrain[y][x];
          if (from !== params.into) { ctx.setTerrain(x, y, params.into as string); ctx.emit('transformed', { from, to: params.into }); }
        }
      },
    },
  },
  { // surface that keeps movers sliding
    kind: 'slide',
    params: [{ name: 'friction', type: 'number', min: 0, max: 1, default: 0.05 }],
    grid: {
      phase: 'motion', order: 10,
      run(ctx) {
        const { x, y } = ctx.self;
        for (const e of ctx.entitiesAt(x, y)) {
          const dir = ctx.moved.get(ctx.entityKey(e));
          if (!dir) continue;
          for (let i = 0; i < 24; i++) {
            const p = e.kind === 'player' ? ctx.scene.player : e.obj;
            if (!ctx.terrainAt(p.x, p.y)?.behaviors.some((b) => b.kind === 'slide')) break;
            if (!ctx.tryMove(e, dir)) break;
          }
        }
      },
    },
  },
  { // belt: moves occupants one cell per turn
    kind: 'conveyor',
    grid: {
      phase: 'motion', order: 20,
      run(ctx) {
        const { x, y, obj } = ctx.self; if (!obj) return;
        const dir = dirOf(obj.props.dir, 'R');
        for (const e of ctx.entitiesAt(x, y)) if (!(e.kind === 'object' && e.obj === obj) && !(e.kind === 'object' && !ctx.def(e.obj).collision.pushable)) { if (ctx.tryMove(e, dir)) ctx.emit('conveyed', { dir }); }
      },
    },
  },
  { // launches movers that just arrived
    kind: 'launch',
    params: [{ name: 'power', type: 'number', min: 1, max: 8, default: 3 }],
    grid: {
      phase: 'motion', order: 15,
      run(ctx) {
        const { x, y, obj, params } = ctx.self; if (!obj) return;
        const dir = dirOf(obj.props.dir, 'U');
        for (const e of ctx.entitiesAt(x, y)) {
          if (e.kind === 'object' && (e.obj === obj || !ctx.def(e.obj).collision.pushable)) continue;
          if (!ctx.moved.has(ctx.entityKey(e))) continue;
          let n = 0;
          while (n < (params.power as number) && ctx.tryMove(e, dir)) n++;
          if (n) ctx.emit('launched', { dir, distance: n });
        }
      },
    },
  },
  { // pairs by channel
    kind: 'teleports',
    grid: {
      phase: 'motion', order: 30,
      run(ctx) {
        const { x, y, obj } = ctx.self; if (!obj) return;
        const dest = ctx.scene.objects.find((o) => o !== obj && o.c === obj.c && o.props.channel === obj.props.channel);
        if (!dest) return;
        for (const e of ctx.entitiesAt(x, y)) {
          if (e.kind === 'object' && (e.obj === obj || !ctx.def(e.obj).collision.pushable)) continue;
          const key = ctx.entityKey(e);
          if (!ctx.moved.has(key)) continue;
          if (ctx.entitiesAt(dest.x, dest.y).some((o) => !(o.kind === 'object' && o.obj === dest)) ) continue;
          const p = e.kind === 'player' ? ctx.scene.player : e.obj;
          const from = { x: p.x, y: p.y };
          p.x = dest.x; p.y = dest.y;
          ctx.moved.delete(key);
          ctx.emit('teleported', { from }, { x: dest.x, y: dest.y });
        }
      },
    },
  },
  { // marker: this object can be pulled by magnetic fields
    kind: 'magnetic', grid: {},
  },
  { // marker: this object can fill a deep liquid cell
    kind: 'fills', grid: {},
  },
  { // deep liquid: blocks entry except for fillers, which sink and turn the cell into `into`
    kind: 'liquid',
    params: [
      { name: 'fillInto', type: 'string', default: 'floor' },
      { name: 'drag', type: 'number', min: 0, max: 1, default: 0.4 },
      { name: 'buoyancy', type: 'number', min: 0, max: 1, default: 0.6 },
    ],
    grid: {
      blocksEntry: ({ moverDef }) => !moverDef?.behaviors.some((b) => b.kind === 'fills'),
      onEnter(ctx) {
        if (ctx.mover.kind !== 'object') return;
        const { x, y, params } = ctx.self;
        ctx.destroy(ctx.mover.obj);
        ctx.setTerrain(x, y, params.fillInto as string);
        ctx.emit('filled', { comp: ctx.mover.obj.c }, { x, y });
      },
    },
  },
  { // field source: pulls/pushes metal objects in line of sight
    kind: 'magnet',
    params: [
      { name: 'range', type: 'number', min: 1, max: 8, default: 3 },
      { name: 'polarity', type: 'string', values: ['attract', 'repel'], default: 'attract' },
    ],
    grid: {
      phase: 'forces', order: 0,
      run(ctx) {
        const { x, y, params, obj } = ctx.self;
        const polarity = (obj?.props.polarity as string | undefined) ?? params.polarity; // per-instance property wins
        for (const dir of Object.keys(DIRS) as Dir[]) {
          for (let d = 1; d <= (params.range as number); d++) {
            const cx = x + DIRS[dir].dx * d, cy = y + DIRS[dir].dy * d;
            if (!ctx.inBounds(cx, cy)) break;
            const occ = ctx.occupantAt(cx, cy);
            if (!occ) { if (ctx.terrainAt(cx, cy)?.collision.solid) break; continue; }
            if (occ.kind === 'object' && hasBehavior(ctx, occ.obj, 'magnetic') && isMetal(ctx, occ.obj) && occ.obj.props._mag !== ctx.scene.turn) {
              const move = polarity === 'attract' ? OPPOSITE[dir] : dir;
              if (ctx.tryMove(occ, move)) { occ.obj.props._mag = ctx.scene.turn; ctx.emit('magnetized', { dir: move }); }
            }
            break;
          }
        }
      },
    },
  },
  { // beam source
    kind: 'emits-beam',
    grid: {
      phase: 'fields', order: 10,
      run(ctx) {
        const { obj } = ctx.self; if (!obj) return;
        let dir = dirOf(obj.props.dir, 'R');
        let x = obj.x, y = obj.y;
        for (let i = 0; i < ctx.scene.w * ctx.scene.h * 4; i++) {
          x += DIRS[dir].dx; y += DIRS[dir].dy;
          if (!ctx.inBounds(x, y)) return;
          const t = ctx.terrainAt(x, y)!;
          if (t.collision.solidIn?.grid ?? t.collision.solid) return;
          ctx.scene.beams.push({ x, y, dir });
          let stop = false;
          for (const o of ctx.objectsAt(x, y)) {
            const def = ctx.def(o);
            if (hasBehavior(ctx, o, 'reflects')) { dir = o.props.orient === '\\' ? ({ R: 'D', D: 'R', L: 'U', U: 'L' } as const)[dir] : ({ R: 'U', U: 'R', L: 'D', D: 'L' } as const)[dir]; continue; }
            o.props.hitBy = [...((o.props.hitBy as string[] | undefined) ?? []), 'laser'];
            if (hasBehavior(ctx, o, 'receives')) { ctx.power(String(o.props.channel ?? '')); stop = true; }
            else if ((def.collision.solidIn?.grid ?? def.collision.solid) && o.props.open !== true) stop = true;
            else if (def.collision.pushable) stop = true;
          }
          if (stop) return;
        }
      },
    },
  },
  { kind: 'reflects', grid: {} },
  { kind: 'receives', grid: {} },
  { // weight switch
    kind: 'plate',
    grid: {
      phase: 'mechanisms', order: 0,
      run(ctx) {
        const { x, y, obj } = ctx.self; if (!obj) return;
        const pressed = ctx.entitiesAt(x, y).some((e) => !(e.kind === 'object' && (e.obj === obj || !ctx.def(e.obj).collision.pushable)));
        if (pressed) ctx.power(String(obj.props.channel ?? ''));
        if (pressed !== (obj.props.pressed === true)) { obj.props.pressed = pressed; ctx.emit(pressed ? 'plate_pressed' : 'plate_released', { channel: obj.props.channel }); }
      },
    },
  },
  { // gate that follows its channel
    kind: 'gate',
    grid: {
      phase: 'mechanisms', order: 10,
      run(ctx) {
        const { x, y, obj } = ctx.self; if (!obj) return;
        const occupied = ctx.entitiesAt(x, y).some((e) => !(e.kind === 'object' && e.obj === obj));
        const open = ctx.isPowered(String(obj.props.channel ?? '')) || occupied;
        if (open !== (obj.props.open === true)) { obj.props.open = open; ctx.emit(open ? 'door_opened' : 'door_closed', { channel: obj.props.channel }); }
      },
    },
  },
  { // lethal cell
    kind: 'hazard',
    params: [{ name: 'cause', type: 'string' }],
    grid: {
      phase: 'resolve', order: 0,
      run(ctx) {
        const { x, y, def, params } = ctx.self;
        if (ctx.scene.player.x === x && ctx.scene.player.y === y) ctx.kill((params.cause as string) || def.id);
      },
    },
  },
  { // pickup
    kind: 'collectible',
    grid: {
      phase: 'resolve', order: 1,
      run(ctx) {
        const { x, y, obj } = ctx.self; if (!obj) return;
        if (ctx.scene.player.x === x && ctx.scene.player.y === y) { ctx.destroy(obj); ctx.scene.sparks += 1; ctx.emit('collected'); }
      },
    },
  },
  { // blast: breaks 'breakable', chains to other explosives, kills the player in range
    kind: 'explosive',
    params: [
      { name: 'radius', type: 'number', min: 1, max: 4, default: 1 },
      { name: 'ignitedBy', type: 'string[]', default: ['laser'] },
    ],
    grid: {
      phase: 'resolve', order: 5,
      run(ctx) {
        const { obj, params, x, y } = ctx.self; if (!obj) return;
        const hit = ((obj.props.hitBy as string[] | undefined) ?? []).some((h) => (params.ignitedBy as string[]).includes(h));
        if (!obj.props.ignited && !hit) return;
        const r = params.radius as number;
        ctx.destroy(obj);
        ctx.emit('exploded', { radius: r });
        for (let cy = y - r; cy <= y + r; cy++) for (let cx = x - r; cx <= x + r; cx++) {
          if (!ctx.inBounds(cx, cy)) continue;
          if (ctx.hasTag(ctx.terrainAt(cx, cy), 'breakable')) { ctx.setTerrain(cx, cy, 'floor'); ctx.emit('shattered', {}, { x: cx, y: cy }); }
          for (const o of [...ctx.objectsAt(cx, cy)]) {
            if (ctx.hasTag(ctx.def(o), 'breakable')) { ctx.destroy(o); ctx.emit('shattered', { comp: o.c }, { x: cx, y: cy }); }
            else if (hasBehavior(ctx, o, 'explosive') && !o.props.ignited) { o.props.ignited = true; ctx.rerun(); }
          }
          if (ctx.scene.player.x === cx && ctx.scene.player.y === cy) ctx.kill('explosion');
        }
      },
    },
  },
];
