// A brand-new component with ONE behavior and a handler per adapter. Public contract only; nothing in core changes.
import type { ComponentPlugin } from 'phaserkit/components';
import type { PBody, PlatformerCtx } from 'phaserkit/platformer';

export const boostPad: ComponentPlugin = {
  name: 'boost-pad',
  behaviors: [{
    kind: 'boost',
    params: [{ name: 'power', type: 'number', min: 1, max: 8, default: 3 }],
    // Grid: deterministic. Movers that arrived this turn are pushed `power` cells further along `dir`.
    grid: {
      phase: 'motion', order: 25,
      run(ctx) {
        const { x, y, obj, params } = ctx.self;
        if (!obj) return;
        const dir = obj.props.dir === 'L' ? 'L' : 'R';
        for (const e of ctx.entitiesAt(x, y)) {
          if (e.kind === 'object' && e.obj === obj) continue;
          if (!ctx.moved.has(ctx.entityKey(e))) continue;
          for (let i = 0; i < (params.power as number) && ctx.tryMove(e, dir); i++);
        }
      },
    },
    // Platformer: continuous. Anything overlapping gets accelerated, capped so it never runs away.
    platformer: {
      onOverlap(raw, other) {
        const ctx = raw as PlatformerCtx;
        const body = other as PBody;
        const sign = ctx.self.props.dir === 'L' ? -1 : 1;
        body.setVelocity(Math.max(-320, Math.min(320, body.vx + sign * (ctx.params.power as number) * 12)), body.vy);
      },
    },
  }],
  components: [{
    id: 'boost-pad', name: 'Boost Pad', category: 'mechanism', kind: 'object', tags: ['boost'],
    visual: { asset: 'conveyor', animations: { run: { frames: [36, 37, 38, 39], fps: 14, loop: true } } },
    collision: { solid: false },
    behaviors: [{ kind: 'boost', params: { power: 3 } }],
    properties: { dir: { type: 'string', values: ['L', 'R'], default: 'R' } },
  }],
};
