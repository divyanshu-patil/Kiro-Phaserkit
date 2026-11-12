// Built-in platformer behaviors (pure decisions against PlatformerWorld). Registered through the
// same public contract as plugins; the Phaser runtime calls these hooks from Arcade callbacks.
import type { BehaviorDef, PlatformerBehavior } from '../components/types.js';
import type { PBody, PlatformerCtx } from './context.js';
import { LAUNCH_UNIT, CONVEYOR_UNIT } from './resolve.js';

const P = (b: PlatformerBehavior<PlatformerCtx>) => b as PlatformerBehavior;
const body = (o: unknown) => o as PBody;
const dist = (a: PBody, b: PBody) => Math.hypot(b.x - a.x, b.y - a.y);

export const platformerBehaviors: BehaviorDef[] = [
  { kind: 'reacts', platformer: P({
    onOverlap(ctx, other) {
      const o = body(other), { adjacentTag, into, remove, ignite } = ctx.params;
      if (!o.tags.includes(adjacentTag as string)) return;
      if (ignite && !ctx.self.props.ignited) { ctx.self.props.ignited = true; ctx.world.emit('ignited', { id: ctx.self.id, comp: ctx.self.comp }); }
      if (remove) { ctx.world.emit('burned', { id: ctx.self.id, comp: ctx.self.comp }); ctx.self.remove(); }
      else if (into) ctx.world.replace(ctx.self, into as string);
    } }) },
  { kind: 'slide', platformer: P({ onOverlap(ctx, other) { body(other).setSurface({ drag: (ctx.params.friction as number | undefined) ?? 0.05 }); } }) },
  { kind: 'conveyor', platformer: P({
    onOverlap(ctx, other) {
      const dir = ctx.self.props.dir === 'L' ? -1 : 1;
      body(other).setSurface({ belt: dir * ((ctx.self.props.speed as number | undefined) ?? 2) * CONVEYOR_UNIT });
    } }) },
  { kind: 'launch', platformer: P({
    onOverlap(ctx, other) {
      const o = body(other);
      if (o.moves === false || o.vy < -50) return; // terrain beside a spring is not launched
      const key = `_launch${o.id}`, sp = ctx.self.props; // cooldown lives on the spring so it is part of the spring's own state
      if (sp && ((sp[key] as number | undefined) ?? 0) > ctx.world.now) return; // one launch per 300 ms per body, not one per frame
      if (sp) sp[key] = ctx.world.now + 300;
      const power = (ctx.self.props?.power as number | undefined) ?? (ctx.params.power as number); // per-instance `power` prop overrides the default
      o.setVelocity(o.vx, -power * LAUNCH_UNIT);
      ctx.world.emit('launched', { id: ctx.self.id, comp: ctx.self.comp });
    } }) },
  { kind: 'teleports', platformer: P({
    onOverlap(ctx, other) {
      const o = body(other);
      if (o.moves === false) return; // terrain next to a portal is not a passenger
      const key = `_tp${o.id}`; // cooldown lives on the portal pair (restorable state), keyed by the body
      if (((ctx.self.props[key] as number | undefined) ?? 0) > ctx.world.now) return;
      const dest = ctx.world.bodies().find((b) => b !== ctx.self && b.comp === ctx.self.comp && b.props.channel === ctx.self.props.channel);
      if (!dest) return;
      o.props._tpUntil = ctx.self.props[key] = dest.props[key] = ctx.world.now + 500;
      o.teleport(dest.x, dest.y);
      ctx.world.emit('teleported', { id: o.id, comp: o.comp });
    } }) },
  { kind: 'magnetic', platformer: P({}) },
  { kind: 'fills', platformer: P({}) },
  { kind: 'liquid', platformer: P({
    onOverlap(ctx, other) { body(other).setSurface({ swim: { drag: ctx.params.drag as number, buoyancy: ctx.params.buoyancy as number } }); } }) },
  { kind: 'magnet', platformer: P({
    update(ctx) {
      const range = (ctx.params.range as number) * (ctx.world.unit ?? 32), sign = ctx.params.polarity === 'repel' ? -1 : 1;
      for (const b of ctx.world.bodies()) {
        if (!b.tags.includes('metal') || !b.alive) continue;
        const d = dist(ctx.self, b); if (d > range || d < 4) continue;
        const f = (1 - d / range) * 22 * sign;
        b.addVelocity(((ctx.self.x - b.x) / d) * f, ((ctx.self.y - b.y) / d) * f);
      }
    } }) },
  { kind: 'plate', platformer: P({
    update(ctx) {
      const pressed = ctx.world.overlapping(ctx.self).some((b) => b.tags.includes('weight') || b === ctx.world.player);
      if (pressed) ctx.world.power(String(ctx.self.props.channel ?? ''));
      if (pressed !== (ctx.self.props.pressed === true)) { ctx.self.props.pressed = pressed; ctx.world.emit(pressed ? 'plate_pressed' : 'plate_released', { channel: ctx.self.props.channel }); }
    } }) },
  { kind: 'gate', platformer: P({
    update(ctx) {
      const open = ctx.world.isPowered(String(ctx.self.props.channel ?? ''));
      if (open !== (ctx.self.props.open === true)) { ctx.self.props.open = open; ctx.self.setSolid(!open); ctx.world.emit(open ? 'door_opened' : 'door_closed', { channel: ctx.self.props.channel }); }
    } }) },
  { kind: 'hazard', platformer: P({
    onOverlap(ctx, other) {
      const o = body(other);
      if (o === ctx.world.player) ctx.world.damagePlayer(1, { x: o.x < ctx.self.x ? -260 : 260, y: -240 }, (ctx.params.cause as string) || ctx.self.comp);
    } }) },
  { kind: 'collectible', platformer: P({
    onOverlap(ctx, other) {
      if (body(other) !== ctx.world.player) return;
      ctx.world.emit('collected', { id: ctx.self.id, comp: ctx.self.comp });
      ctx.self.remove();
    } }) },
  { kind: 'explosive', platformer: P({
    update(ctx) {
      const s = ctx.self;
      if (!s.props.ignited) return;
      const fuse = (s.props.fuse as number | undefined) ?? 0; // optional per-instance fuse (ms) between ignition and blast, so the player can run
      if (fuse > 0) { s.props._litAt ??= ctx.world.now; if (ctx.world.now - (s.props._litAt as number) < fuse) return; }
      const r = (ctx.params.radius as number) * (ctx.world.unit ?? 32);
      ctx.world.emit('exploded', { id: s.id, x: s.x, y: s.y, radius: r });
      ctx.world.breakAt(s.x, s.y, r);
      for (const b of ctx.world.bodies()) {
        if (b === s || !b.alive) continue;
        const d = dist(s, b); if (d > r) continue;
        const k = 1 - d / r, ux = d ? (b.x - s.x) / d : 0, uy = d ? (b.y - s.y) / d : -1;
        b.addVelocity(ux * 520 * k, uy * 520 * k - 120 * k);
        if (b === ctx.world.player) ctx.world.damagePlayer(1, { x: ux * 300, y: -260 }, 'explosion');
        else if (b.tags.includes('enemy')) ctx.world.damageBody(b, 3, 'explosion');
        else if (b.tags.includes('breakable')) b.remove();
        else if (b.tags.includes('explosive')) b.props.ignited = true;
      }
      s.remove();
    } }) },
];
