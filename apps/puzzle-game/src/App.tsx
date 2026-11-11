import * as React from 'react';
import { createRegistry, builtinRules } from 'phaserkit';
import {
  PhaserGame,
  useGameSnapshot,
  useGameCommand,
  useGameEvent,
  type PhaserGameHandle,
  type ReactIntegrationError,
} from '@phaserkit/react';
import {
  createCryptBridge,
  type CryptBridge,
  type CryptCommand,
  type CryptEvent,
  type CryptSnapshot,
} from './game/bridge.js';
import { createCryptGameConfig } from './game/config.js';
import { validateAllLevels } from './levels.js';
import { Hud } from './ui/Hud.js';
import { Overlays } from './ui/Overlays.js';
import { TouchControls } from './ui/TouchControls.js';
import { Menu } from './ui/Menu.js';
import { useKeyboardCommands } from './ui/useKeyboardCommands.js';

export interface AppProps {
  configOverrides?: Partial<Phaser.Types.Core.GameConfig>;
}

export function App({ configOverrides }: AppProps = {}) {
  const [registry] = React.useState(() => createRegistry());
  const [bridge] = React.useState<CryptBridge>(() => createCryptBridge());
  const [isMenuOpen, setIsMenuOpen] = React.useState(false);
  const [bootError, setBootError] = React.useState<ReactIntegrationError | null>(null);

  const gameRef = React.useRef<PhaserGameHandle<CryptSnapshot, CryptEvent, CryptCommand>>(null);

  // Validate levels once at mount
  const validation = React.useMemo(() => validateAllLevels(registry), [registry]);

  const snapshot = useGameSnapshot(bridge);
  const send = useGameCommand(bridge);

  // Listen to meaningful events for debugging / accessibility
  useGameEvent(bridge, (event) => {
    if (event.type === 'died') {
      console.log(`[CryptSlide] Ghost perished: ${event.cause}`);
    } else if (event.type === 'won') {
      console.log(`[CryptSlide] Level won in ${event.moves} moves!`);
    }
  });

  // Attach keyboard controls (Arrow keys / WASD, Z for undo, R for restart)
  useKeyboardCommands({
    sendCommand: send,
    enabled: !isMenuOpen && !bootError && snapshot?.status === 'playing',
  });

  // Static game configuration factory memoized for PhaserGame lifecycle
  const gameConfig = React.useMemo(() => {
    if (validation.error || validation.levels.length === 0) {
      return null;
    }
    return createCryptGameConfig(
      {
        bridge,
        levels: validation.levels,
        registry,
        rules: builtinRules,
        initialLevelIndex: 0,
      },
      configOverrides
    );
  }, [bridge, validation.levels, validation.error, registry, configOverrides]);

  // Level validation failure screen (Req 2.4)
  if (validation.error || validation.levels.length === 0) {
    return (
      <div
        data-testid="level-validation-error"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100vh',
          background: '#0f172a',
          color: '#f87171',
          padding: '2rem',
          textAlign: 'center',
        }}
      >
        <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Level Validation Error</h1>
        <p style={{ color: '#cbd5e1', maxWidth: '500px', marginBottom: '1.5rem' }}>
          Crypt Slide could not validate the puzzle levels:
        </p>
        <pre
          style={{
            background: '#1e293b',
            color: '#fca5a5',
            padding: '1rem',
            borderRadius: '0.5rem',
            maxWidth: '600px',
            overflowX: 'auto',
          }}
        >
          {validation.error || 'No levels found'}
        </pre>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        background: '#0f111a',
        overflow: 'hidden',
      }}
    >
      <Hud snapshot={snapshot} onOpenMenu={() => setIsMenuOpen(true)} />

      <main
        style={{
          flex: 1,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {gameConfig && (
          <PhaserGame
            ref={gameRef}
            config={gameConfig}
            bridge={bridge}
            className="crypt-game-container"
            style={{ width: '100%', height: '100%' }}
            onError={(err) => setBootError(err)}
            fallback={(err) => (
              <div
                data-testid="game-boot-error"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  height: '100%',
                  color: '#f87171',
                  padding: '1rem',
                }}
              >
                <h3>Failed to load Phaser game</h3>
                <p>{err?.message}</p>
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    background: '#334155',
                    color: '#f8fafc',
                    border: 'none',
                    borderRadius: '0.375rem',
                    padding: '0.5rem 1rem',
                    cursor: 'pointer',
                  }}
                >
                  Reload App
                </button>
              </div>
            )}
          />
        )}

        <Overlays
          snapshot={snapshot}
          onRestart={() => send({ type: 'restart' })}
          onNextLevel={() => send({ type: 'next-level' })}
        />

        <Menu
          levels={validation.levels}
          currentLevelIndex={snapshot?.levelIndex ?? 0}
          isOpen={isMenuOpen}
          onSelectLevel={(idx) => send({ type: 'load-level', index: idx })}
          onClose={() => setIsMenuOpen(false)}
        />
      </main>

      <TouchControls
        onMove={(dir) => send({ type: 'move', dir })}
        onUndo={() => send({ type: 'undo' })}
        onRestart={() => send({ type: 'restart' })}
        canUndo={Boolean(snapshot?.canUndo)}
        disabled={snapshot?.status !== 'playing'}
      />
    </div>
  );
}
