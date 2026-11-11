// Keyboard (arrows/WASD, Space/Z/W/Up to jump, Esc/P to pause) lives in Phaser for latency; React touch controls only
// send held-input commands over the bridge. Jump presses are latched until a simulation step consumes them.
import * as Phaser from 'phaser';
import type { MoveInput } from './physics.js';

export interface DashInput {
  /** Consume the latched jump press for one simulation step. */
  read(): MoveInput;
  touch(control: 'left' | 'right' | 'jump', pressed: boolean): void;
  onPause(cb: () => void): void;
  destroy(): void;
}

export function createInput(scene: Phaser.Scene): DashInput {
  const kb = scene.input.keyboard;
  const K = Phaser.Input.Keyboard.KeyCodes;
  const keys = (codes: number[]) => codes.map((c) => kb?.addKey(c, true, false));
  const left = keys([K.LEFT, K.A]), right = keys([K.RIGHT, K.D]), jump = keys([K.SPACE, K.Z, K.W, K.UP]), pause = keys([K.ESC, K.P]);
  const touchHeld = { left: false, right: false, jump: false };
  let jumpQueued = false;
  let pauseCb: (() => void) | undefined;
  const down = (ks: (Phaser.Input.Keyboard.Key | undefined)[]) => ks.some((k) => k?.isDown);
  const onJump = () => { jumpQueued = true; };
  const onPause = () => pauseCb?.();
  jump.forEach((k) => k?.on('down', onJump));
  pause.forEach((k) => k?.on('down', onPause));
  return {
    read() {
      const jumpHeld = down(jump) || touchHeld.jump;
      const m: MoveInput = { left: down(left) || touchHeld.left, right: down(right) || touchHeld.right, jumpPressed: jumpQueued, jumpHeld };
      jumpQueued = false;
      return m;
    },
    touch(control, pressed) { touchHeld[control] = pressed; if (control === 'jump' && pressed) jumpQueued = true; },
    onPause(cb) { pauseCb = cb; },
    destroy() {
      [...left, ...right, ...jump, ...pause].forEach((k) => { if (k) { k.removeAllListeners(); kb?.removeKey(k, true); } });
    },
  };
}
