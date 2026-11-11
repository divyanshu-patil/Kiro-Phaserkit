// In-game HUD: the shared StatBar with Graveyard Dash content (hearts, souls, timer) plus boss bar and level hint.
import { Button, StatBar, StatChip } from '@phaserkit/react/ui';
import type { DashSnapshot } from '../game/bridge.js';
import { formatTime } from '../progress.js';

const Heart = ({ full }: { full: boolean }) => (
  <svg width="20" height="18" viewBox="0 0 10 9" shapeRendering="crispEdges" aria-hidden="true" style={{ opacity: full ? 1 : 0.35 }}>
    <path fill="#3a1020" d="M1 0h3v1h2V0h3v1h1v3H9v1H8v1H7v1H6v1H5v1H4V8H3V7H2V6H1V5H0V1h1z" />
    <path fill={full ? '#ff5470' : '#5a3a48'} d="M1 1h2v1h1V1h2v1h1V1h1v3H8v1H7v1H6v1H5v1H4V7H3V6H2V5H1z" />
  </svg>
);
const Soul = ({ on }: { on: boolean }) => (
  <span aria-hidden="true" style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', marginRight: 3, border: '2px solid ' + (on ? '#ffd98a' : '#5b5b86'), background: on ? 'radial-gradient(circle at 35% 35%, #fff, #ffd98a 40%, #ffb347)' : '#3a3a5c', boxShadow: on ? '0 0 10px #ffb347' : 'none' }} />
);

export function Hud({ snap, onPause }: { snap: DashSnapshot; onPause(): void }) {
  return (
    <div className="hud-wrap">
      <StatBar
        testId="hud" eyebrow={snap.worldName} title={`${snap.levelIndex + 1}. ${snap.levelName}`}
        stats={<>
          <span data-testid="hud-hearts" aria-label={`${snap.hearts} of ${snap.maxHearts} hearts`} style={{ display: 'inline-flex', gap: 3 }}>{Array.from({ length: snap.maxHearts }, (_, i) => <Heart key={i} full={i < snap.hearts} />)}</span>
          <StatChip label="souls" icon={<>{Array.from({ length: snap.soulsTotal }, (_, i) => <Soul key={i} on={i < snap.souls} />)}</>} value={snap.souls} of={snap.soulsTotal} testId="hud-souls" />
          <StatChip label="time" value={formatTime(snap.elapsedSeconds)} testId="hud-seconds" />
        </>}
        actions={<Button tone="secondary" silent className="pk-icon-btn" data-testid="hud-pause-btn" aria-label="Pause" onClick={onPause}>II</Button>}
      />
      {snap.boss && snap.boss.hp > 0 && (
        <div className="boss-bar" data-testid="boss-bar" aria-label={`Gravedigger ${snap.boss.hp} of ${snap.boss.max}`}>
          Gravedigger {Array.from({ length: snap.boss.max }, (_, i) => <span key={i} className={`boss-pip${i < snap.boss!.hp ? ' on' : ''}`} />)}
        </div>
      )}
      {snap.hint && snap.status === 'playing' && snap.elapsedSeconds < 8 && <div className="hint" key={snap.levelId} data-testid="hint">{snap.hint}</div>}
    </div>
  );
}
