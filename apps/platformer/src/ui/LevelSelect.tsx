// World / level select built from the shared kit: world tabs, level cards (souls shown as the card's stars), locks, best time.
import * as React from 'react';
import { Button, LevelCard, WorldTabs } from '@phaserkit/react/ui';
import { formatTime, isUnlocked, type Progress } from '../progress.js';
import type { LevelV2 } from '../levelFormat.js';

export interface LevelSelectProps { levels: readonly LevelV2[]; progress: Progress; onPick(index: number): void; onBack(): void }

export function LevelSelect({ levels, progress, onPick, onBack }: LevelSelectProps) {
  const worlds = React.useMemo(() => {
    const m = new Map<number, { name: string; items: { lv: LevelV2; index: number }[] }>();
    levels.forEach((lv, index) => { const w = m.get(lv.world.id) ?? { name: lv.world.name, items: [] }; w.items.push({ lv, index }); m.set(lv.world.id, w); });
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [levels]);
  const [tab, setTab] = React.useState(0);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onBack(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  const w = worlds[tab]?.[1];
  return (
    <div className="pk-screen select-screen" data-testid="level-select">
      <header className="screen-head">
        <Button tone="secondary" onClick={onBack} data-testid="select-back" aria-label="Back to title">Back</Button>
        <h2>Choose a Grave</h2>
      </header>
      <WorldTabs tabs={worlds.map(([id, x]) => ({ id: String(id), label: `${id}. ${x.name}` }))} selected={tab} onSelect={setTab} />
      <ol className="levels" aria-label={`${w?.name} levels`}>
        {w?.items.map(({ lv, index }, i) => {
          const rec = progress.levels[lv.id];
          return (
            <li key={lv.id} data-testid={`level-${index}`}>
              <LevelCard number={index + 1} name={lv.name} stars={rec?.souls ?? 0} locked={!isUnlocked(progress, index)} autoFocus={i === 0}
                detail={`${rec?.bestSeconds != null ? `Best ${formatTime(rec.bestSeconds)} / ` : ''}Par ${formatTime(lv.meta.parSeconds)}`} onClick={() => onPick(index)} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
