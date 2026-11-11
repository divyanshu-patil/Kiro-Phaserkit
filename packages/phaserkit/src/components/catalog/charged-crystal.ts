// CUSTOM COMPONENT: Charged Crystal. Defined and registered with the public plugin API only.
// One definition; the grid handler is turn-based and deterministic, the platformer handler
// creates a continuous force field. Neither touches core.
import type { BehaviorDef, ComponentDef, ComponentPlugin } from '../types.js';
import type { GridBehaviorContext } from '../../grid/scene.js';
import { DIRS, type Dir } from '../../grid/scene.js';
import type { PBody, PlatformerCtx } from '../../platformer/context.js';

export const chargedCrystal: ComponentDef = {
  id: 'charged-crystal', name: 'Charged Crystal', category: 'field', kind: 'object',
  tags: ['crystal', 'charged'],
  visual: { asset: 'crystal', animations: { idle: { frames: [0, 1, 2, 1], fps: 5, loop: true } } },
  collision: { solid: true },
  behaviors: [{ kind: 'charge-field', params: { radius: 2, polarity: 'power' } }, { kind: 'charge-force', params: { radius: 2, polarity: 'power' } }],
  properties: { polarity: { type: 'string', values: ['attract', 'repel', 'power'], default: 'power' }, radius: { type: 'number', default: 2, min: 1, max: 6 } },
  events: ['charged'],
};

const hasKind = (ctx: GridBehaviorContext, o: { c: string }, kind: string) => ctx.registry.require(o.c).behaviors.some((b) => b.kind === kind);

const PARAMS: BehaviorDef['params'] = [
  { name: 'radius', type: 'number', min: 1, max: 6, default: 2 },
  { name: 'polarity', type: 'string', values: ['attract', 'repel', 'power'], default: 'power' },
];
const cfg = (ctx: GridBehaviorContext) => ({
  r: (ctx.self.obj?.props.radius as number | undefined) ?? (ctx.self.params.radius as number),
  pol: (ctx.self.obj?.props.polarity as string | undefined) ?? (ctx.self.params.polarity as string),
});

// Derived state (no movement): energise plates/receivers in range.
const chargeField: BehaviorDef = {
  kind: 'charge-field', params: PARAMS,
  grid: {
    phase: 'fields', order: 5,
    run(ctx) {
      const { x, y, obj } = ctx.self; if (!obj) return;
      const { r, pol } = cfg(ctx);
      if (pol !== 'power') return;
      for (const o of ctx.scene.objects) {
        if (o === obj || Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) > r) continue;
        if (hasKind(ctx, o, 'plate') || hasKind(ctx, o, 'receives')) { ctx.power(String(o.props.channel ?? '')); ctx.emit('charged', {}, { x: o.x, y: o.y }); }
      }
    },
  },
  platformer: {
    update(raw) {
      const ctx = raw as PlatformerCtx;
      const r = ((ctx.self.props.radius as number | undefined) ?? (ctx.params.radius as number)) * (ctx.world.unit ?? 32);
      const pol = (ctx.self.props.polarity as string | undefined) ?? (ctx.params.polarity as string);
      for (const b of ctx.world.bodies() as readonly PBody[]) {
        if (b === ctx.self || !b.alive) continue;
        const d = Math.hypot(b.x - ctx.self.x, b.y - ctx.self.y); if (d > r || d < 2) continue;
        if (b.tags.includes('enemy')) { ctx.world.stun(b, 1200); continue; }
        if (pol === 'power') { if (b.comp === 'pressure-plate') ctx.world.power(String(b.props.channel ?? '')); continue; }
        if (!b.tags.includes('metal')) continue;
        const f = (1 - d / r) * 26 * (pol === 'repel' ? -1 : 1);
        b.addVelocity(((ctx.self.x - b.x) / d) * f, ((ctx.self.y - b.y) / d) * f);
      }
    },
  },
};

// Movement: attract/repel metal objects one cell per turn (grid only; the platformer half above does it continuously).
const chargeForce: BehaviorDef = {
  kind: 'charge-force', params: PARAMS, platformer: {},
  grid: {
    phase: 'forces', order: 5,
    run(ctx) {
      const { x, y, obj } = ctx.self; if (!obj) return;
      const { r, pol } = cfg(ctx);
      if (pol === 'power') return;
      for (const o of [...ctx.scene.objects]) {
        if (o === obj || Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) > r) continue;
        if (!hasKind(ctx, o, 'magnetic') || !ctx.def(o).tags.includes('metal') || o.props._mag === ctx.scene.turn) continue;
        const ax = o.x - x, ay = o.y - y;
        const away: Dir = Math.abs(ax) >= Math.abs(ay) ? (ax >= 0 ? 'R' : 'L') : (ay >= 0 ? 'D' : 'U');
        const toward = (Object.keys(DIRS) as Dir[]).find((d) => DIRS[d].dx === -DIRS[away].dx && DIRS[d].dy === -DIRS[away].dy)!;
        if (ctx.tryMove({ kind: 'object', obj: o }, pol === 'attract' ? toward : away)) { o.props._mag = ctx.scene.turn; ctx.emit('charged', {}, { x: o.x, y: o.y }); }
      }
    },
  },
};

export const chargedCrystalPlugin: ComponentPlugin = { name: 'charged-crystal', behaviors: [chargeField, chargeForce], components: [chargedCrystal] };
