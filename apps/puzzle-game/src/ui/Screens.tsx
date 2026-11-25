import * as React from 'react';
import type { AudioPrefs } from 'phaserkit/audio';
import { campaign } from '../levels.js';
import { isUnlocked, totalStars, type Progress } from '../progress.js';
import { Send } from './kit.js';
import { Button, LevelCard, Panel, SettingsPanel, Star, TitleScreen, WorldTabs, useAutoFocus } from '@phaserkit/react/ui';
import { Spark } from './kit.js';

export function Title({ progress, onContinue, onPlay, onSelect, onSettings, onCredits, children }: {
  progress: Progress; onContinue: () => void; onPlay: () => void; onSelect: () => void; onSettings: () => void; onCredits: () => void; children?: React.ReactNode;
}) {
  const first = useAutoFocus<HTMLButtonElement>();
  const started = Object.keys(progress.best).length > 0;
  return (
    <TitleScreen
      tagline="Ember must leave the collapsing vault, one room at a time."
      hint="Arrows / WASD move · Z undo · R restart · Esc pause"
      logo={<>
        <svg className="logo-flame" viewBox="0 0 32 40" width="54" height="68" aria-hidden="true"><path d="M16 1c3 8 11 12 11 23a11 11 0 01-22 0c0-5 3-8 5-11 1 4 3 5 4 5-1-6-1-11 2-17z" /></svg>
        <span className="logo-top">Elemental</span><span className="logo-bottom">Escape</span>
      </>}
    >
      {started ? <Button ref={first} onClick={onContinue}>Continue</Button> : <Button ref={first} onClick={onPlay}>Play</Button>}
      {started && <Button tone="secondary" onClick={onPlay}>New Run</Button>}
      <Button tone="secondary" onClick={onSelect}>Level Select</Button>
      <Button tone="secondary" onClick={onSettings}>Settings</Button>
      <Button tone="secondary" onClick={onCredits}>Credits</Button>
      {children}
    </TitleScreen>
  );
}

export function LevelSelect({ progress, onPick, onBack }: { progress: Progress; onPick: (index: number) => void; onBack: () => void }) {
  const [tab, setTab] = React.useState(0);
  const world = campaign.worlds[tab];
  return (
    <div className="pk-screen select" data-testid="screen-select" data-world={tab}>
      <header className="screen-head">
        <Button tone="secondary" onClick={onBack} aria-label="Back to title">Back</Button>
        <h2>Choose a Room</h2>
        <span className="total-stars"><Star on size={18} /> {totalStars(progress)} / {campaign.levels.length * 3}</span>
      </header>
      <WorldTabs tabs={campaign.worlds.map((w) => ({ id: w.id, label: w.name }))} selected={tab} onSelect={setTab} />
      <ol className="levels" aria-label={`${world.name} levels`}>
        {world.levels.map((l, i) => {
          const pos = campaign.levels.indexOf(l), rec = progress.best[pos], open = isUnlocked(progress, pos);
          return (
            <li key={l.id}>
              <LevelCard number={pos + 1} name={l.level.name} stars={rec?.stars ?? 0} locked={!open} autoFocus={i === 0} onClick={() => onPick(pos)}
                detail={rec && <><Spark size={11} /> {rec.sparks}/{rec.of}</>} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Settings({ audio, onClose, children }: { audio?: AudioPrefs; onClose: () => void; children?: React.ReactNode }) {
  const send = React.useContext(Send);
  return <SettingsPanel audio={audio ?? { master: 0.8, music: 0.5, sfx: 0.8, muted: false }} onClose={onClose} onChange={(prefs) => send({ type: 'set-audio', prefs })}>{children}</SettingsPanel>;
}

export function Credits({ onBack }: { onBack: () => void }) {
  const ref = useAutoFocus<HTMLButtonElement>();
  return (
    <div className="pk-screen credits" data-testid="screen-credits">
      <Panel title="Credits" wide>
        <ul className="credit-list">
          <li><b>Game</b> Elemental Escape, built with PhaserKit on Phaser 4 and React.</li>
          <li><b>Art</b> Tiny Dungeon by Kenney (CC0). Fire, water, ice, lasers and UI frames are generated in this repo (CC0).</li>
          <li><b>Sound</b> Kenney New Platformer SFX (CC0). Every other effect and all music is synthesised in code (CC0).</li>
          <li><b>Levels</b> Hand designed and proven solvable by a solver.</li>
        </ul>
        <div className="pk-actions"><Button ref={ref} onClick={onBack}>Back</Button></div>
      </Panel>
    </div>
  );
}

export function Ending({ progress, onMenu }: { progress: Progress; onMenu: () => void }) {
  const ref = useAutoFocus<HTMLButtonElement>();
  const max = campaign.levels.length * 3;
  return (
    <div className="pk-screen ending" data-testid="screen-ending">
      <Panel title="You escaped!" wide>
        <p className="ending-text">The last door grinds open and daylight spills across the stones. Ember steps out of the vault, singed, grinning, and very much alive.</p>
        <p className="ending-stars"><Star on size={26} /> {totalStars(progress)} / {max} stars</p>
        <div className="pk-actions"><Button ref={ref} onClick={onMenu}>Back to Title</Button></div>
      </Panel>
    </div>
  );
}
