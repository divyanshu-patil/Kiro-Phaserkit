// Held-input touch controls (< 768px / coarse pointers). The shared TouchPad is click-based (grid game); a real-time platformer
// needs press-and-hold, so these reuse the kit Button and only send held-input commands over the bridge.
import * as React from 'react';
import { Button } from '@phaserkit/react/ui';
import type { DashBridge } from '../game/bridge.js';

type Control = 'left' | 'right' | 'jump';
function Pad({ bridge, control, label, testId, name }: { bridge: DashBridge; control: Control; label: string; testId: string; name: string }) {
  const held = React.useRef(false);
  const set = (pressed: boolean) => (e: React.PointerEvent) => {
    e.preventDefault();
    if (pressed) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    if (held.current === pressed) return;
    held.current = pressed; bridge.send({ type: 'touch', control, pressed });
  };
  React.useEffect(() => () => { if (held.current) bridge.send({ type: 'touch', control, pressed: false }); }, [bridge, control]);
  return <Button tone="secondary" silent className="tbtn" data-testid={testId} aria-label={name} onPointerDown={set(true)} onPointerUp={set(false)} onPointerCancel={set(false)} onPointerLeave={set(false)} onContextMenu={(e) => e.preventDefault()}>{label}</Button>;
}

export function TouchControls({ bridge }: { bridge: DashBridge }) {
  return (
    <div className="touch" data-testid="touch-controls">
      <div><Pad bridge={bridge} control="left" label="<" name="Move left" testId="touch-left" /><Pad bridge={bridge} control="right" label=">" name="Move right" testId="touch-right" /></div>
      <div><Pad bridge={bridge} control="jump" label="^" name="Jump" testId="touch-jump" /></div>
    </div>
  );
}
