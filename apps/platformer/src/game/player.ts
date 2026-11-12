// Player controller for Graveyard Dash: an Arcade sprite whose velocity is driven by physics.ts `stepPlayer`
// (coyote, buffer, variable jump, ice/water/conveyor), plus knockback, i-frames and juice (squash/stretch, blink).
import * as Phaser from 'phaser';
import type { PSurface } from 'phaserkit/platformer';
import { PHYSICS, initialPlayer, stepPlayer, type MoveInput, type PlayerState } from './physics.js';
import { PLAYER_SKIN } from '../skin.js';

type Sprite = Phaser.Physics.Arcade.Sprite;
export type PlayerEvent = 'jumped' | 'landed' | 'stepped' | 'splashed';
const HIT_STUN_MS = 260;
const GROUND_PUSH = 60; // px/s kept pressing into the floor so Arcade keeps reporting blocked.down

export interface Player {
  readonly sprite: Sprite;
  readonly body: Phaser.Physics.Arcade.Body;
  state: PlayerState;
  iFramesMs: number;
  hitStunMs: number;
  dead: boolean;
  frozen: boolean;
  /** One fixed simulation step. Returns events for audio/fx. */
  /** `walls`: solid terrain touching the body's left/right side (never push into it: penetration makes Arcade eat jumps and snag on seams). */
  step(input: MoveInput, dtMs: number, surface: PSurface, walls?: { left: boolean; right: boolean }): PlayerEvent[];
  hurt(knockX: number, knockY: number): void;
  bounce(v: number): void;
  place(x: number, y: number): void;
  setDead(dead: boolean): void;
  /** Per-render-frame visuals (animation, squash, blink). */
  animate(timeMs: number, dtMs: number): void;
  destroy(): void;
}

export function createPlayer(scene: Phaser.Scene, x: number, y: number): Player {
  const S = PLAYER_SKIN, sc = S.scale;
  const sprite = scene.physics.add.sprite(x, y, S.texture, S.frame).setOrigin(0.5, 1).setScale(sc).setDepth(10).setTint(S.tint);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  const fw = sprite.width, fh = sprite.height;
  const bw = PHYSICS.body.w / sc, bh = PHYSICS.body.h / sc;
  body.setSize(bw, bh).setOffset((fw - bw) / 2, fh - bh).setAllowGravity(false).setMaxVelocity(500, 900);
  body.setCollideWorldBounds(true);
  sprite.setPosition(x, y).setVisible(false); // physics proxy: the hitbox never squashes; `view` carries all visuals
  const view = scene.add.sprite(x, y, S.texture, S.frame).setOrigin(0.5, 1).setScale(sc).setDepth(10).setTint(S.tint);

  let squash = 0, wasGround = false, fallSpeed = 0, stepClock = 0, wasSwim = false, blink = 0;
  const p: Player = {
    sprite, body, state: initialPlayer(), iFramesMs: 0, hitStunMs: 0, dead: false, frozen: false,
    step(input, dtMs, surf, walls) {
      const ev: PlayerEvent[] = [];
      if (p.dead || p.frozen) { body.setVelocity(0, 0); return ev; }
      p.iFramesMs = Math.max(0, p.iFramesMs - dtMs);
      const grounded = body.blocked.down || body.touching.down;
      const swim = !!surf.swim && !grounded;
      if (swim !== wasSwim) { wasSwim = swim; ev.push('splashed'); }
      const conveyor = surf.belt ? (surf.belt / 500) * 40 : 0; // belt is accel (speed * CONVEYOR_UNIT); 40 px/s per speed point
      const s: PlayerState = { ...p.state, vx: body.velocity.x, vy: body.velocity.y, onGround: grounded && body.velocity.y > -80 };
      let n: PlayerState;
      if (p.hitStunMs > 0) {
        p.hitStunMs -= dtMs;
        n = { ...s, vy: Math.min(s.vy + PHYSICS.gravity * dtMs / 1000, PHYSICS.maxFall) };
        if (s.onGround) { n.vx *= 0.9; n.vy = 0; }
      } else {
        n = stepPlayer(s, input, dtMs, { ice: surf.drag !== undefined && surf.drag < 0.5, water: swim, conveyorVx: s.onGround ? conveyor : 0 });
      }
      if (walls && ((n.vx > 0 && walls.right) || (n.vx < 0 && walls.left))) n.vx = 0;
      if (s.onGround && conveyor) sprite.x += conveyor * dtMs / 1000;
      if (n.jumping && !s.jumping && n.vy < -400 && p.hitStunMs <= 0) ev.push('jumped');
      if (grounded && !wasGround && fallSpeed > 160) { ev.push('landed'); squash = Math.min(0.35, fallSpeed / 1800); }
      fallSpeed = grounded ? 0 : Math.max(fallSpeed, body.velocity.y);
      if (grounded && Math.abs(n.vx) > 50 && !swim) { stepClock += dtMs; if (stepClock > 250) { stepClock = 0; ev.push('stepped'); } } else stepClock = 0;
      wasGround = grounded;
      p.state = n;
      body.setVelocity(n.vx, n.onGround ? GROUND_PUSH : n.vy);
      return ev;
    },
    hurt(kx, ky) { p.hitStunMs = HIT_STUN_MS; p.iFramesMs = PHYSICS.iFramesMs; p.state = { ...p.state, jumping: false }; body.setVelocity(kx, ky); },
    bounce(v) { p.state = { ...p.state, jumping: true, onGround: false }; body.setVelocityY(v); wasGround = false; fallSpeed = 0; },
    place(px, py) { sprite.setPosition(px, py); body.reset(px, py); p.state = initialPlayer(); p.hitStunMs = 0; fallSpeed = 0; wasGround = false; },
    setDead(d) { p.dead = d; view.setVisible(!d); body.enable = !d; },
    animate(time, dt) {
      if (p.dead) return;
      view.setPosition(sprite.x, sprite.y);
      const st = p.state, moving = Math.abs(body.velocity.x) > 30;
      view.setFlipX(st.facing < 0);
      const airborne = !(body.blocked.down || body.touching.down);
      const key = airborne || !moving ? S.anims.idle : S.anims.run;
      if (!airborne && view.anims.currentAnim?.key !== key && scene.anims.exists(key)) view.play(key, true);
      if (airborne) { view.anims.stop(); view.setFrame(S.frame); }
      squash = Math.max(0, squash - dt / 400);
      const stretch = airborne ? Math.min(0.18, Math.abs(body.velocity.y) / 3500) : 0;
      view.setScale(sc * (1 + squash - stretch * 0.5), sc * (1 - squash + stretch));
      if (p.iFramesMs > 0) { blink += dt; view.setAlpha(Math.floor(blink / 70) % 2 ? 0.35 : 1); } else { blink = 0; view.setAlpha(1); }
      if (p.hitStunMs > 0) view.setTint(0xff8a8a); else view.setTint(S.tint);
      void time;
    },
    destroy() { view.destroy(); sprite.destroy(); },
  };
  return p;
}
