// Game-specific bits only: the shared brass UI lives in @phaserkit/react/ui. Icons here are this game's.
import * as React from 'react';
import { UiSoundContext } from '@phaserkit/react/ui';
import type { EscapeCommand } from '../game/bridge.js';

export const Send = React.createContext<(c: EscapeCommand) => void>(() => undefined);

/** Routes the kit's hover/click sounds to the scene's audio. */
export function UiSounds({ children }: { children: React.ReactNode }) {
  const send = React.useContext(Send);
  const play = React.useCallback((n: 'hover' | 'click') => send({ type: 'sfx', name: n === 'hover' ? 'ui_hover' : 'ui_click' }), [send]);
  return <UiSoundContext.Provider value={play}>{children}</UiSoundContext.Provider>;
}

export const Spark = ({ size = 16 }: { size?: number }) => (
  <svg className="spark-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" /></svg>
);
const I = (d: string) => function Icon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>; };
export const IconUndo = I('M9 7L4 12l5 5M4 12h10a6 6 0 010 12');
export const IconRestart = I('M20 11a8 8 0 10-2.3 6.3M20 4v7h-7');
export const IconPause = I('M8 5v14M16 5v14');
