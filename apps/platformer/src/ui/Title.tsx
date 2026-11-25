// Title screen: animated night-graveyard scenery (CSS/SVG) behind the shared TitleScreen shell.
import type * as React from 'react';
import { Button, TitleScreen } from '@phaserkit/react/ui';
import { formatTime, totalSouls, type Progress } from '../progress.js';

const Hills = () => (
  <svg className="hills" viewBox="0 0 1000 300" preserveAspectRatio="none" aria-hidden="true">
    <g className="far" fill="#1b1a52"><path d="M0 210 Q120 120 250 200 T500 190 T760 170 T1000 200 V300 H0Z" /></g>
    <g className="near" fill="#0b0b26">
      <path d="M0 250 Q140 200 300 245 T620 235 T1000 240 V300 H0Z" />
      {[60, 150, 330, 470, 700, 850, 930].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 2 ? 236 : 242})`}>
          {i % 3 === 0 ? <path d="M-3 0V-30M-11 -22H11" stroke="#0b0b26" strokeWidth="5" fill="none" /> : <path d="M-9 4V-14Q0 -26 9 -14V4Z" />}
        </g>
      ))}
      <path d="M560 238V190l14-12 14 12v48z" />
    </g>
  </svg>
);

export const Scenery = () => <div className="scenery" aria-hidden="true"><div className="stars" /><div className="moon" /><div className="bat" /><div className="bat" /><Hills /><div className="fog" /><div className="fog b" /><div className="lantern" /></div>;

export interface TitleProps { progress: Progress; canContinue: boolean; onPlay(): void; onContinue(): void; onSelect(): void; onSettings(): void; children?: React.ReactNode }

export function Title({ progress, canContinue, onPlay, onContinue, onSelect, onSettings, children }: TitleProps) {
  const cleared = Object.values(progress.levels).filter((l) => l.completed).length;
  const best = progress.levels['run']?.bestSeconds;
  return (
    <>
      <Scenery />
      <TitleScreen
        logo={<><span>Graveyard</span><span>Dash</span></>}
        tagline="Wisp must cross the haunted graveyard before dawn."
        hint={`${cleared > 0 ? `${cleared}/8 cleared, ${totalSouls(progress)}/24 souls${best != null ? `, best Run ${formatTime(best)}` : ''}. ` : ''}Arrows/WASD move, Space/Z jump, Esc pause`}
      >
        {canContinue ? <Button data-testid="continue-btn" onClick={onContinue}>Continue</Button> : <Button data-testid="play-btn" onClick={onPlay}>Play</Button>}
        {canContinue && <Button tone="secondary" data-testid="play-btn" onClick={onPlay}>New Run</Button>}
        <Button tone="secondary" data-testid="select-btn" onClick={onSelect}>Level Select</Button>
        <Button tone="secondary" data-testid="settings-btn" onClick={onSettings}>Settings</Button>
        {children}
      </TitleScreen>
    </>
  );
}
