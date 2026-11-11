// Game-specific overlays on top of the shared kit: victory content (souls, time vs par), ending and the damage flash.
import { Button, Modal, Panel, VictoryCard } from '@phaserkit/react/ui';
import type { DashSnapshot } from '../game/bridge.js';
import { formatTime } from '../progress.js';

export interface VictoryProps { snap: DashSnapshot; seconds: number; souls: number; best: number | null; isLast: boolean; onNext(): void; onReplay(): void; onMenu(): void }
export function VictoryOverlay({ snap, seconds, souls, best, isLast, onNext, onReplay, onMenu }: VictoryProps) {
  const beat = seconds <= snap.parSeconds;
  return (
    <VictoryCard
      title="Level Complete" hasNext={!isLast} onNext={onNext} onReplay={onReplay} onMenu={onMenu}
      stars={Array.from({ length: snap.soulsTotal }, (_, i) => i < souls)}
      notes={['Souls gathered', 'Beat par time']}
      summary={<span data-testid="victory-summary">{souls}/{snap.soulsTotal} souls - {formatTime(seconds)} vs par {formatTime(snap.parSeconds)}{beat ? ' (beat!)' : ''}{best != null ? ` - best ${formatTime(best)}` : ''} - {snap.deaths} deaths</span>}
    />
  );
}

export function EndingScreen({ souls, seconds, onMenu }: { souls: number; seconds: number; onMenu(): void }) {
  return (
    <Modal testId="ending">
      <Panel title="Dawn" wide>
        <div className="ending-copy">
          <p>The Gravedigger falls and the last gate swings open. Light spills over the hill, and the graveyard sleeps again.</p>
          <p>Souls gathered: {souls}/24 - total best time {formatTime(seconds)}</p>
          <p style={{ fontSize: 12, opacity: 0.7 }}>Art: Kenney (CC0) and generated sprites. Sound and music: original, synthesized in code. Built with Phaser 4 and PhaserKit.</p>
        </div>
        <div className="pk-actions"><Button data-testid="ending-menu" onClick={onMenu}>Back to menu</Button></div>
      </Panel>
    </Modal>
  );
}

export const DamageFlash = ({ tick }: { tick: number }) => (tick > 0 ? <div className="flash" key={tick} data-testid="damage-flash" aria-hidden="true" /> : null);
