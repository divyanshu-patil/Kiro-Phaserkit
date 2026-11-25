// React shell for Graveyard Dash. Owns screens, progress persistence and the audio controller; owns NO gameplay state.
// The Phaser game is mounted only while playing and talks to React through the typed bridge (snapshots at boundaries).
import * as React from 'react';
import { PhaserGame, useGameSnapshot } from '@phaserkit/react';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { createDashGameConfig } from './game/config.js';
import { createDashAudio, type DashAudio } from './game/audio.js';
import { createDashBridge, INITIAL_SNAPSHOT, type DashBridge, type DashSnapshot } from './game/bridge.js';
import { loadLevels } from './levels.js';
import { MENU_MUSIC } from './skin.js';
import { continueIndex, hasProgress, loadProgress, recordLevel, saveProgress, totalSouls, type Progress } from './progress.js';
import { PauseMenu, ScreenTransition, SettingsPanel, ThemeSwitcher, UiSoundContext, useKitTheme, useScreenTransition } from '@phaserkit/react/ui';
import '@phaserkit/react/ui.css';
import { Hud } from './ui/Hud.js';
import { LevelSelect } from './ui/LevelSelect.js';
import { DamageFlash, EndingScreen, VictoryOverlay } from './ui/Overlays.js';
import { Scenery, Title } from './ui/Title.js';
import { TouchControls } from './ui/TouchControls.js';
import './ui/styles.css';

type Screen = 'title' | 'select' | 'play' | 'ending';
interface Result { index: number; seconds: number; souls: number }

export interface AppProps {
  readonly bridge?: DashBridge;
  readonly headless?: boolean;
  /** Start straight in this level (tests, `?level=N` links). */
  readonly startLevel?: number;
}

const urlLevel = () => { try { const v = new URLSearchParams(globalThis.location?.search).get('level'); return v ? Math.max(0, Number(v) - 1) : undefined; } catch { return undefined; } };

export function App({ bridge: externalBridge, headless = false, startLevel }: AppProps) {
  const first = startLevel ?? urlLevel();
  const [screen, setScreen] = React.useState<Screen>(first != null ? 'play' : 'title');
  const [levelIndex, setLevelIndex] = React.useState(first ?? 0);
  const [progress, setProgress] = React.useState<Progress>(loadProgress);
  const [result, setResult] = React.useState<Result | null>(null);
  const [settings, setSettings] = React.useState(false);
  const [flash, setFlash] = React.useState(0);
  const { state: iris, go } = useScreenTransition(300);
  const [runKey, setRunKey] = React.useState(0);
  const [runtimeError, setRuntimeError] = React.useState<string | null>(null);
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  const startIndex = React.useRef(levelIndex);
  const [theme, setTheme] = useKitTheme();
  const themeRef = React.useRef(theme);
  themeRef.current = theme;

  const validation = React.useMemo(() => {
    try { return { levels: loadLevels(new Set(createDefaultComponentRegistry().list().map((c) => c.id))), error: null }; }
    catch (err) { return { levels: [], error: err instanceof Error ? err.message : String(err) }; }
  }, []);
  const levels = validation.levels;

  const bridge = React.useMemo(() => externalBridge ?? createDashBridge(), [externalBridge]);
  const snap: DashSnapshot = useGameSnapshot(bridge) ?? INITIAL_SNAPSHOT;
  // A running game reskins instantly; a game created later boots with `themeRef.current`.
  React.useEffect(() => { if (screen === 'play') bridge.send({ type: 'set-theme', theme }); }, [theme, bridge, screen]);
  const themes = <ThemeSwitcher value={theme} onChange={setTheme} compact />;

  // One audio controller for menus and the scene. Disposal is deferred a tick so a Strict Mode remount can cancel it.
  const audioRef = React.useRef<DashAudio | null>(null);
  audioRef.current ??= createDashAudio();
  const dash = audioRef.current;
  const [prefs, setPrefs] = React.useState(() => dash.audio.prefs());
  const uiSound = React.useCallback((n: 'hover' | 'click') => { dash.audio.event(n === 'hover' ? 'ui_hover' : 'ui_click'); }, [dash]);
  const disposeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(() => {
    clearTimeout(disposeTimer.current);
    const unlock = () => { void dash.player.resume(); };
    window.addEventListener('pointerdown', unlock); window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock);
      timers.current.forEach(clearTimeout);
      disposeTimer.current = setTimeout(() => { dash.dispose(); if (audioRef.current === dash) audioRef.current = null; }, 0);
    };
  }, [dash]);
  React.useEffect(() => { if (screen !== 'play') dash.audio.playMusic(MENU_MUSIC, 700); }, [screen, dash]);

  // Boundary events from the game.
  React.useEffect(() => bridge.subscribeEvent((e) => {
    if (e.type === 'damaged' || e.type === 'died') setFlash((n) => n + 1);
    else if (e.type === 'error') setRuntimeError(e.message);
    else if (e.type === 'level_complete') {
      setResult({ index: e.levelIndex, seconds: e.seconds, souls: e.souls });
      setProgress((p) => { const lv = levels[e.levelIndex]; if (!lv) return p; const next = recordLevel(p, e.levelIndex, lv.id, e, levels.length); saveProgress(next); return next; });
    }
  }), [bridge, levels]);

  // Pause when the tab is hidden.
  React.useEffect(() => {
    if (screen !== 'play') return undefined;
    const onHide = () => { if (document.hidden) bridge.send({ type: 'pause' }); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [screen, bridge]);
  React.useEffect(() => { if (snap.status === 'playing') setSettings(false); }, [snap.status]);

  const enter = (index: number) => go(() => {
    startIndex.current = index; setLevelIndex(index); setResult(null); setRuntimeError(null);
    bridge.publish({ ...INITIAL_SNAPSHOT, levelIndex: index });
    setRunKey((k) => k + 1); setScreen('play');
  });
  const switchLevel = (index: number) => go(() => { setLevelIndex(index); setResult(null); bridge.send({ type: 'start-level', index }); });

  if (validation.error || runtimeError) {
    return (
      <div className="dash" data-testid="app-validation-error" style={{ display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <div className="panel"><h2 className="h2" style={{ color: '#e0405a' }}>Something went wrong</h2><p className="muted" style={{ maxWidth: 480 }}>{validation.error ?? runtimeError}</p></div>
      </div>
    );
  }

  const lv = levels[levelIndex];
  const last = levelIndex >= levels.length - 1;
  const best = lv ? progress.levels[lv.id]?.bestSeconds ?? null : null;
  const allBest = Object.values(progress.levels).reduce((n, l) => n + (l.bestSeconds ?? 0), 0);

  return (
    <UiSoundContext.Provider value={uiSound}>
    <div className="dash" data-testid="graveyard-dash-app">
      {screen === 'play' && (
        <div className="stage">
          <PhaserGame
            key={runKey}
            config={() => createDashGameConfig({ bridge, levels, audio: dash.audio, initialLevelIndex: startIndex.current, headless, theme: themeRef.current })}
            bridge={bridge}
            style={{ width: '100%', height: '100%' }}
          />
          {snap.status === 'loading' && <div className="loading" data-testid="loading">LOADING</div>}
          {snap.status !== 'loading' && <Hud snap={snap} onPause={() => bridge.send({ type: 'pause' })} />}
          <TouchControls bridge={bridge} />
          <DamageFlash tick={flash} />
          {snap.status === 'paused' && (
            <PauseMenu
              onResume={() => bridge.send({ type: 'resume' })}
              onRestart={() => go(() => bridge.send({ type: 'start-level', index: levelIndex }))}
              onSettings={() => setSettings(true)}
              onQuit={() => go(() => setScreen('title'))}
            >{themes}</PauseMenu>
          )}
          {snap.status === 'won' && result && (
            <VictoryOverlay
              snap={snap} seconds={result.seconds} souls={result.souls} best={best} isLast={last}
              onNext={() => { if (last) go(() => setScreen('ending')); else switchLevel(levelIndex + 1); }}
              onReplay={() => switchLevel(levelIndex)}
              onMenu={() => go(() => setScreen('select'))}
            />
          )}
        </div>
      )}
      {screen === 'title' && (
        <Title progress={progress} canContinue={hasProgress(progress)}
          onPlay={() => enter(0)} onContinue={() => enter(continueIndex(progress))} onSelect={() => go(() => setScreen('select'))} onSettings={() => setSettings(true)}>{themes}</Title>
      )}
      {screen === 'select' && <LevelSelect levels={levels} progress={progress} onPick={enter} onBack={() => go(() => setScreen('title'))} />}
      {screen === 'ending' && <><Scenery /><EndingScreen souls={totalSouls(progress)} seconds={allBest} onMenu={() => go(() => setScreen('title'))} /></>}
      {settings && <SettingsPanel audio={prefs} onChange={(p) => { dash.audio.setPrefs(p); setPrefs(dash.audio.prefs()); }} onClose={() => setSettings(false)}>{themes}</SettingsPanel>}
      <ScreenTransition state={iris} />
    </div>
    </UiSoundContext.Provider>
  );
}
