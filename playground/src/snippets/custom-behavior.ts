// A tiny behavior registered at runtime with registry.defineBehavior(), then attached to an existing component.
// Both adapters get a handler; the playground registers this live and you can watch it act.
import type { BehaviorDef } from 'phaserkit/components';
import type { PBody, PlatformerCtx } from 'phaserkit/platformer';

export const turboBehavior: BehaviorDef = {
  kind: 'turbo',
  params: [{ name: 'boost', type: 'number', min: 1, max: 10, default: 4 }],
  grid: {
    phase: 'motion', order: 40,
    run(ctx) {
      const { x, y, obj, params } = ctx.self;
      if (!obj) return;
      const dir = obj.props.dir === 'L' ? 'L' : 'R';
      for (const e of ctx.entitiesAt(x, y)) {
        if (e.kind === 'object' && e.obj === obj) continue;
        for (let i = 0; i < (params.boost as number) && ctx.tryMove(e, dir); i++);
      }
    },
  },
  platformer: {
    onOverlap(raw, other) {
      const ctx = raw as PlatformerCtx;
      const body = other as PBody;
      const sign = ctx.self.props.dir === 'L' ? -1 : 1;
      body.setVelocity(Math.max(-420, Math.min(420, body.vx + sign * (ctx.params.boost as number) * 20)), body.vy);
    },
  },
};
