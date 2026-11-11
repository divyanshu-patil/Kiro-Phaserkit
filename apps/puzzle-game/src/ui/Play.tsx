import * as React from 'react';
import { Button, Modal, Panel, StatBar, StatChip, TouchPad, VictoryCard, useAutoFocus, PauseMenu as KitPause } from '@phaserkit/react/ui';
import { causeMessage } from '../skin.js';
import type { EscapeSnapshot } from '../game/bridge.js';
import { IconPause, IconRestart, IconUndo, Send, Spark } from './kit.js';

export function Hud({ s }: { s: EscapeSnapshot }) {
  const send = React.useContext(Send);
  return (
    <StatBar
      testId="hud" titleTestId="hud-level-name" eyebrow={s.worldName} title={`${s.levelIndex + 1}. ${s.levelName}`}
      stats={<>
        <StatChip label="moves" value={s.moves} of={s.par} testId="hud-moves" />
        <StatChip label="" icon={<Spark />} value={s.sparks} of={s.sparksTotal} testId="hud-sparks" />
      </>}
      actions={<>
        <Button tone="secondary" className="pk-icon-btn" data-testid="btn-undo" aria-label="Undo (Z)" disabled={!s.canUndo} onClick={() => send({ type: 'undo' })}><IconUndo /></Button>
        <Button tone="secondary" className="pk-icon-btn" data-testid="btn-restart" aria-label="Restart (R)" onClick={() => send({ type: 'restart' })}><IconRestart /></Button>
        <Button tone="secondary" className="pk-icon-btn" data-testid="btn-pause" aria-label="Pause (Esc)" onClick={() => send({ type: 'pause' })}><IconPause /></Button>
      </>}
    />
  );
}

export const TouchControls = ({ disabled }: { disabled: boolean }) => {
  const send = React.useContext(Send);
  return <TouchPad disabled={disabled} onMove={(dir) => send({ type: 'move', dir })} />;
};

export const PauseMenu = KitPause;

export function Victory({ s, hasNext, onNext, onReplay, onMenu }: { s: EscapeSnapshot; hasNext: boolean; onNext: () => void; onReplay: () => void; onMenu: () => void }) {
  return (
    <VictoryCard
      title="Room Cleared!" stars={[s.stars >= 1, s.stars >= 2, s.stars >= 3]} hasNext={hasNext} onNext={onNext} onReplay={onReplay} onMenu={onMenu}
      checks={[{ label: 'Escaped the room', done: s.starFlags[0] }, { label: 'Every spark collected', done: s.starFlags[1] }, { label: s.par !== undefined ? `Within par (${s.par} moves)` : 'Within par', done: s.starFlags[2] }]}
      summary={<><b data-testid="victory-moves">{s.moves}</b> moves{s.par !== undefined && <> vs par <b>{s.par}</b></>} &middot; <Spark size={13} /> <b>{s.sparks}</b> / {s.sparksTotal}</>}
    />
  );
}

export function Failure({ cause, canUndo, onUndo, onRestart }: { cause?: string; canUndo: boolean; onUndo: () => void; onRestart: () => void }) {
  const ref = useAutoFocus<HTMLButtonElement>();
  return (
    <Modal testId="overlay-failure">
      <Panel title="Ember is down">
        <p className="cause" data-testid="failure-cause">{causeMessage(cause)}</p>
        <div className="pk-actions">
          <Button ref={ref} disabled={!canUndo} onClick={onUndo}>Undo (Z)</Button>
          <Button tone="secondary" onClick={onRestart}>Restart (R)</Button>
        </div>
      </Panel>
    </Modal>
  );
}
