// In-world highlight for intros/tours: pulsing rings around real game objects. Phaser runtime only (no React).
import type * as Phaser from 'phaser';

export interface HighlightOptions { color?: number; pulses?: number; pulseMs?: number; padding?: number; depth?: number; reducedMotion?: boolean }
type Boundable = { getBounds(): Phaser.Geom.Rectangle; active?: boolean };

/** Draws a rounded ring around each object's world bounds (containers/scale respected), pulses it, then removes it.
 *  Returns a cancel function. Objects that are inactive are skipped. */
export function highlightSprites(scene: Phaser.Scene, targets: readonly Boundable[], opts: HighlightOptions = {}): () => void {
  const { color = 0xffe066, pulses = 3, pulseMs = 420, padding = 3, depth = 1000, reducedMotion = false } = opts;
  const rings: Phaser.GameObjects.Graphics[] = [];
  for (const t of targets) {
    if (t.active === false) continue;
    const b = t.getBounds(), w = b.width + padding * 2, h = b.height + padding * 2;
    const g = scene.add.graphics({ x: b.centerX, y: b.centerY }).setDepth(depth);
    g.lineStyle(2, color, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, Math.min(6, w / 4));
    g.lineStyle(4, color, 0.25).strokeRoundedRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, Math.min(8, w / 4));
    rings.push(g);
  }
  const total = pulses * pulseMs * 2;
  const tween = rings.length && !reducedMotion
    ? scene.tweens.add({ targets: rings, scale: { from: 1, to: 1.25 }, alpha: { from: 1, to: 0.35 }, duration: pulseMs, yoyo: true, repeat: pulses - 1, ease: 'Sine.easeInOut' })
    : undefined;
  const timer = scene.time.delayedCall(total, () => cancel());
  function cancel() { tween?.stop(); timer.remove(false); rings.splice(0).forEach((r) => r.destroy()); }
  return cancel;
}
