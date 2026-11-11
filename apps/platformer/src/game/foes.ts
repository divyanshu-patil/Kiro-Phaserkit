// Enemy actors: pure AI (enemies.ts) driving real Arcade sprites. Registered with the kit runtime via `addActor`
// so shared components (explosions, charged fields) reach them through the same events as any other body.
import * as Phaser from 'phaser';
import type { Fx, PlatformerRuntime } from 'phaserkit/platformer';
import { createEnemy, stepEnemy, type EnemyKind, type EnemyResult, type EnemyState, type HitKind, TELEGRAPH_MS } from './enemies.js';
import { ENEMY_SKIN, PROPS, type ActorSkin } from '../skin.js';
import { TILE, type LevelV2 } from '../levelFormat.js';

type Sprite = Phaser.Physics.Arcade.Sprite;
type Body = Phaser.Physics.Arcade.Body;

export interface Foe {
  kind: EnemyKind; st: EnemyState; sprite: Sprite; body: Body; skin: ActorSkin; handle: { id: number; remove(): void };
  hits: HitKind[]; res?: EnemyResult; dying: boolean; icon?: Phaser.GameObjects.GameObject; flash: number;
}
export interface FoeDeps {
  scene: Phaser.Scene; rt: PlatformerRuntime; fx: Fx; level: LevelV2;
  signal(type: string): void;
  /** True if the px point is standing ground (for ledge detection). */
  solidAt(x: number, y: number): boolean;
  /** Register colliders for a walking enemy. */
  addColliders(sprite: Sprite): void;
  throwBarrel(x: number, y: number, vx: number, vy: number): void;
  onDefeated(kind: EnemyKind): void;
  onBossHp(hp: number): void;
  shake(ms: number, intensity: number): void;
}

const ANIM_TINT: Record<string, number> = {
  telegraph: 0xff9a5a, windup: 0xffa860, glow: 0xffffff, charge: 0xff6a6a, swoop: 0xff7a7a, chase: 0xe6ecff, stunned: 0x8fb4ff, frozen: 0x9fd0ff, hurt: 0xffffff,
};
const BARREL_FLIGHT = { vy0: -360, drop: 24, g: 1600 };

export interface Foes {
  readonly list: readonly Foe[];
  step(dtMs: number, player: { x: number; y: number; facing: -1 | 1 }): void;
  /** Contact with the player body this step. `vy` is the player's vertical speed. */
  contact(pb: Body, vy: number, cb: { stomp(f: Foe): void; touch(f: Foe): void }): void;
  frame(timeMs: number): void;
  destroy(): void;
}

export function createFoes(d: FoeDeps): Foes {
  const foes: Foe[] = [];
  const byId = new Map<number, Foe>();

  for (const e of d.level.enemies) {
    const skin = ENEMY_SKIN[e.kind]!, [bw, bh] = skin.body;
    const cx = e.x * TILE + TILE / 2, cy = skin.flies ? e.y * TILE + TILE / 2 : (e.y + 1) * TILE - bh / 2 - 0.5;
    const sprite = d.scene.physics.add.sprite(cx, cy, skin.texture, skin.frame).setScale(skin.scale).setDepth(9);
    if (skin.tint) sprite.setTint(skin.tint);
    const body = sprite.body as Body, sc = skin.scale;
    body.setSize(bw / sc, bh / sc).setOffset((sprite.width - bw / sc) / 2, (sprite.height - bh / sc) / 2);
    if (skin.flies) body.setAllowGravity(false); else d.addColliders(sprite);
    const handle = d.rt.addActor(sprite, { comp: 'enemy', tags: ['enemy', e.kind] });
    const f: Foe = { kind: e.kind, st: createEnemy(e.kind, cx, cy), sprite, body, skin, handle, hits: [], dying: false, flash: 0 };
    foes.push(f); byId.set(handle.id, f);
  }

  const offs = [
    d.rt.on('body_damaged', (ev) => { const f = byId.get(ev.id as number); if (f && ev.cause === 'explosion') f.hits.push('explosion'); }),
    d.rt.on('stunned', (ev) => { const f = byId.get(ev.id as number); if (f) f.hits.push('crystal'); }),
  ];

  function defeat(f: Foe) {
    f.dying = true; f.handle.remove(); f.body.enable = false; f.icon?.destroy(); f.icon = undefined;
    d.signal('defeated'); d.onDefeated(f.kind);
    const big = f.kind === 'gravedigger';
    d.fx.burst(big ? 'explosion' : 'hit', f.sprite.x, f.sprite.y, { scale: big ? 1.2 : 1 });
    if (big) d.shake(500, 0.02);
    d.scene.tweens.add({ targets: f.sprite, angle: 180, alpha: 0, y: f.sprite.y - 14, duration: big ? 900 : 380, ease: 'Quad.easeOut', onComplete: () => f.sprite.destroy() });
  }

  function react(f: Foe, r: EnemyResult) {
    for (const ev of r.events) {
      switch (ev.type) {
        case 'telegraph': d.signal('enemy_telegraph'); showIcon(f); break;
        case 'attack': {
          d.signal('enemy_attack'); clearIcon(f);
          const barrels = ev.data?.barrels as { vx: number; vy: number }[] | undefined;
          if (barrels) {
            const B = BARREL_FLIGHT, tFlight = (-B.vy0 + Math.sqrt(B.vy0 * B.vy0 + 2 * B.g * B.drop)) / B.g;
            d.signal('thrown');
            for (const b of barrels) d.throwBarrel(f.sprite.x, f.sprite.y - 18, (b.vx * 0.9) / tFlight, B.vy0); // vx from the AI assumed a 0.9 s flight
          }
          break;
        }
        case 'stunned': d.signal('enemy_stunned'); clearIcon(f); break;
        case 'hurt': d.signal('boss_hit'); f.flash = 500; d.shake(300, 0.012); d.fx.burst('explosion', f.sprite.x, f.sprite.y - 6, { scale: 0.8 }); d.onBossHp(ev.data?.hp as number); clearIcon(f); break;
        case 'defeated': defeat(f); break;
      }
    }
  }

  function showIcon(f: Foe) {
    clearIcon(f);
    f.icon = f.kind === 'gravedigger'
      ? d.scene.add.image(f.sprite.x, f.sprite.y - 38, PROPS.barrel.texture, PROPS.barrel.frame).setDepth(20)
      : d.scene.add.text(f.sprite.x, f.sprite.y - 18, '!', { fontFamily: 'monospace', fontSize: '12px', color: '#ff7a5a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(20);
    d.scene.time.delayedCall(TELEGRAPH_MS + 400, () => clearIcon(f));
  }
  function clearIcon(f: Foe) { f.icon?.destroy(); f.icon = undefined; }

  return {
    list: foes,
    step(dtMs, p) {
      for (const f of foes) {
        if (f.dying) continue;
        const b = f.body, st = f.st;
        st.x = b.center.x; st.y = b.center.y;
        let blocked = b.blocked.left || b.blocked.right;
        if (!f.skin.flies && b.blocked.down) {
          const ahead = st.x + st.facing * (b.halfWidth + 3);
          if (!d.solidAt(ahead, b.bottom + 4)) blocked = true;
        }
        const r = stepEnemy(st, { player: p, dtMs, hits: f.hits, blocked });
        f.hits = [];
        f.st = r.enemy; f.res = r;
        if (f.skin.flies) b.setVelocity(r.vel.x, r.vel.y); else b.setVelocityX(r.vel.x);
        if (f.kind === 'ghost' && r.enemy.state === 'frozen') b.setVelocity(0, r.vel.y);
        react(f, r);
      }
    },
    contact(pb, vy, cb) {
      for (const f of foes) {
        const r = f.res;
        if (f.dying || !r || !f.st.alive) continue;
        const eb = f.body;
        if (pb.right <= eb.left || pb.left >= eb.right || pb.bottom <= eb.top || pb.top >= eb.bottom) continue;
        if (r.stompable && vy > 20 && pb.bottom - eb.top < Math.max(10, vy * 0.04 + 6)) { f.hits.push('stomp'); cb.stomp(f); }
        else if (r.damaging) cb.touch(f);
      }
    },
    frame(time) {
      for (const f of foes) {
        if (f.dying) continue;
        const r = f.res, s = f.sprite, sc = f.skin.scale;
        if (!r) continue;
        s.setFlipX(f.st.facing > 0);
        const tint = f.flash > 0 ? 0xffffff : (ANIM_TINT[r.anim] ?? f.skin.tint ?? 0xffffff);
        s.setTint(tint);
        if (f.flash > 0) f.flash -= 16;
        if (f.skin.anim && s.anims.currentAnim?.key !== f.skin.anim && d.scene.anims.exists(f.skin.anim)) s.play(f.skin.anim);
        const walking = r.anim === 'walk' || r.anim === 'charge';
        const bob = walking ? Math.sin(time / 70) * 0.06 : r.anim === 'windup' || r.anim === 'telegraph' ? -0.14 : 0;
        s.setScale(sc * (1 - bob * 0.5), sc * (1 + bob));
        if (f.kind === 'ghost') s.setAlpha(r.anim === 'frozen' ? 0.95 : r.anim === 'stunned' ? 0.55 : 0.6 + 0.15 * Math.sin(time / 300));
        if (f.icon) (f.icon as Phaser.GameObjects.Image).setPosition(s.x, s.y - (f.kind === 'gravedigger' ? 38 : 18));
      }
    },
    destroy() {
      offs.forEach((o) => o());
      for (const f of foes) { f.icon?.destroy(); if (f.sprite.active) { d.scene.tweens.killTweensOf(f.sprite); f.sprite.destroy(); } }
      foes.length = 0; byId.clear();
    },
  };
}
