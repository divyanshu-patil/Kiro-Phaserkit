import * as React from 'react';
import { PhaserGame, useGameCommand, useGameEvent, useGameSnapshot } from '@phaserkit/react';
import { createEscapeBridge, type EscapeBridge } from './game/bridge.js';
import { createEscapeGameConfig } from './game/config.js';
import { campaign } from './levels.js';
import { isUnlocked, loadProgress, recordWin, saveProgress, type Progress } from './progress.js';
import { Credits, Ending, LevelSelect, Settings, Title } from './ui/Screens.js';
import { Failure, Hud, PauseMenu, TouchControls, Victory } from './ui/Play.js';
import { Button, IntroCard, ObjectGuide, ScreenTransition, ThemeSwitcher, useKitTheme, useScreenTransition, useSeenIntros } from '@phaserkit/react/ui';
import { planIntros, type IntroDef } from 'phaserkit/intros';
import { ESCAPE_INTROS } from './skin.js';
import { Send, UiSounds } from './ui/kit.js';

type Screen = 'title' | 'select' | 'credits' | 'play' | 'ending';
const LAST = campaign.levels.length - 1;

export interface AppProps {
  configOverrides?: Partial<Phaser.Types.Core.GameConfig>;
  /** Iris transition length in ms (0 disables it; tests use 0). */
  transitionMs?: number;
}

export function App({ configOverrides, transitionMs = 280 }: AppProps = {}) {
  const [bridge] = React.useState<EscapeBridge>(() => createEscapeBridge());
  const config = React.useMemo(() => createEscapeGameConfig(configOverrides), [configOverrides]);
  const snap = useGameSnapshot(bridge);
  const send = useGameCommand(bridge);
  const [screen, setScreen] = React.useState<Screen>('title');
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [progress, setProgress] = React.useState<Progress>(() => loadProgress());
  const { state: iris, go } = useScreenTransition(transitionMs);
  const [theme, setTheme] = useKitTheme('halloween');
  // The scene buffers commands until it is ready, so the saved theme is applied at boot and on every change.
  React.useEffect(() => { send({ type: 'set-theme', theme }); }, [theme, send]);
  const themes = <ThemeSwitcher value={theme} onChange={setTheme} compact />;

  // Level tour (spec 13): first time a level introduces objects, pause, show their cards, resume and highlight them.
  const [seen, markSeen] = useSeenIntros('elemental-escape:intros-seen');
  const [tour, setTour] = React.useState<{ list: IntroDef[]; step: number } | null>(null);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const toured = React.useRef(-1);
  const playingLevel = screen === 'play' && snap?.mode === 'play' && snap.status === 'playing' ? snap.levelIndex : -1;
  React.useEffect(() => {
    if (playingLevel < 0 || toured.current === playingLevel) return;
    toured.current = playingLevel;
    const list = planIntros(campaign.levels[playingLevel]?.level.meta?.introduces ?? [], seen, ESCAPE_INTROS);
    if (list.length) { send({ type: 'pause' }); setTour({ list, step: 0 }); }
  }, [playingLevel, seen, send]);
  const endTour = () => {
    if (!tour) return;
    const ids = tour.list.map((i) => i.id);
    markSeen(ids); setTour(null); send({ type: 'resume' }); send({ type: 'highlight', ids });
  };
  const guide = <Button tone="secondary" onClick={() => setGuideOpen(true)}>Object Guide</Button>;

  React.useEffect(() => { saveProgress(progress); }, [progress]);
  useGameEvent(bridge, 'won', React.useCallback((e: { levelIndex: number; moves: number; sparks: number; sparksTotal: number; stars: number }) => {
    setProgress((p) => recordWin(p, e.levelIndex, { stars: e.stars, moves: e.moves, sparks: e.sparks, of: e.sparksTotal }));
  }, []));

  const toMenu = (next: Screen) => go(() => { toured.current = -1; setScreen(next); setSettingsOpen(false); send({ type: 'menu' }); });
  const start = (index: number) => go(() => { setScreen('play'); setSettingsOpen(false); send({ type: 'load-level', index }); });
  const firstOpen = () => { for (let i = 0; i <= LAST; i++) if (isUnlocked(progress, i) && !progress.best[i]) return i; return progress.last; };

  // Escape closes settings, or resumes from pause. (The scene itself opens the pause menu in play.)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (tour || guideOpen) return; // their own dialogs handle Escape
      if (settingsOpen) setSettingsOpen(false);
      else if (snap?.paused) send({ type: 'resume' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen, snap?.paused, send, tour, guideOpen]);

  const playing = screen === 'play' && snap?.mode === 'play';
  const overlay = playing && !settingsOpen && !tour && !guideOpen && snap
    ? snap.paused ? 'pause' : snap.status === 'won' ? 'victory' : snap.status === 'dead' ? 'failure' : null
    : null;

  return (
    <Send.Provider value={send}><UiSounds>
      <div className="app" data-screen={screen} data-world={snap?.worldIndex ?? 0}>
        {playing && snap && <Hud s={snap} />}
        <main className="stage">
          <PhaserGame config={config} bridge={bridge} className="game-host" style={{ width: '100%', height: '100%' }} fallback={(err) => <div className="boot-error" data-testid="game-boot-error">Could not start the game: {err?.message}</div>} />
          <div className="vignette" aria-hidden="true" />
          {screen === 'title' && <Title progress={progress} onContinue={() => start(firstOpen())} onPlay={() => start(0)} onSelect={() => toMenu('select')} onSettings={() => setSettingsOpen(true)} onCredits={() => toMenu('credits')}>{guide}{themes}</Title>}
          {screen === 'select' && <LevelSelect progress={progress} onPick={start} onBack={() => toMenu('title')} />}
          {screen === 'credits' && <Credits onBack={() => toMenu('title')} />}
          {screen === 'ending' && <Ending progress={progress} onMenu={() => toMenu('title')} />}
          {overlay === 'pause' && <PauseMenu onResume={() => send({ type: 'resume' })} onSettings={() => setSettingsOpen(true)} onRestart={() => { send({ type: 'resume' }); send({ type: 'restart' }); }} onQuit={() => toMenu('title')}>{guide}{themes}</PauseMenu>}
          {overlay === 'victory' && snap && (
            <Victory s={snap} hasNext={snap.levelIndex < LAST}
              onNext={() => (snap.levelIndex < LAST ? start(snap.levelIndex + 1) : go(() => { setScreen('ending'); send({ type: 'menu' }); setProgress((p) => ({ ...p, endingSeen: true })); }))}
              onReplay={() => send({ type: 'restart' })} onMenu={() => toMenu('select')} />
          )}
          {overlay === 'failure' && snap && <Failure cause={snap.cause} canUndo={snap.canUndo} onUndo={() => send({ type: 'undo' })} onRestart={() => send({ type: 'restart' })} />}
          {tour && tour.list[tour.step] && (
            <IntroCard intro={tour.list[tour.step]!} step={tour.step + 1} total={tour.list.length} theme={theme}
              onNext={() => (tour.step + 1 < tour.list.length ? setTour({ ...tour, step: tour.step + 1 }) : endTour())} onSkip={endTour} />
          )}
          {guideOpen && <ObjectGuide intros={[...seen].flatMap((id) => ESCAPE_INTROS[id] ?? [])} theme={theme} onClose={() => setGuideOpen(false)} />}
          {settingsOpen && <Settings audio={snap?.audio} onClose={() => setSettingsOpen(false)}>{themes}</Settings>}
        </main>
        {playing && <TouchControls disabled={snap?.status !== 'playing' || snap?.paused === true} />}
        <ScreenTransition state={iris} />
      </div>
    </UiSounds></Send.Provider>
  );
}
