import * as React from 'react';
import * as Phaser from 'phaser';
import {
  PhaserGame,
  useGameSnapshot,
  useGameCommand,
  useGameEvent,
  type PhaserGameHandle,
} from '@phaserkit/react';
import { DemoScene } from './DemoScene.js';
import {
  createExampleBridge,
  type ExampleCommand,
  type ExampleEvent,
  type ExampleSnapshot,
} from './bridge.js';

export function App() {
  const [bridge] = React.useState(() => createExampleBridge());
  const [mounted, setMounted] = React.useState(true);
  const [containerHeight, setContainerHeight] = React.useState(400);
  const [events, setEvents] = React.useState<string[]>([]);
  const gameRef = React.useRef<PhaserGameHandle<ExampleSnapshot, ExampleEvent, ExampleCommand>>(null);

  const snapshot = useGameSnapshot(bridge);
  const send = useGameCommand(bridge);

  useGameEvent(bridge, (event) => {
    setEvents((prev) => [
      `[${new Date().toLocaleTimeString()}] ${JSON.stringify(event)}`,
      ...prev.slice(0, 9),
    ]);
  });

  const gameConfig = React.useMemo<Phaser.Types.Core.GameConfig>(() => ({
    type: Phaser.AUTO,
    backgroundColor: '#2d3748',
    scene: [DemoScene],
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  }), []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '1rem', boxSizing: 'border-box' }}>
      <header style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0, fontSize: '1.25rem' }}>PhaserKit React Integration Example</h1>
        <div>
          <button
            data-testid="mount-btn"
            onClick={() => setMounted((m) => !m)}
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: mounted ? '#e53e3e' : '#38a169',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
            {mounted ? 'Unmount Game' : 'Mount Game'}
          </button>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '1rem', flex: 1, minHeight: 0 }}>
        {/* Game Area */}
        <div style={{ flex: 2, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <div style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <label htmlFor="height-slider" style={{ fontSize: '0.875rem' }}>
              Container Height: {containerHeight}px
            </label>
            <input
              id="height-slider"
              data-testid="height-slider"
              type="range"
              min={250}
              max={650}
              value={containerHeight}
              onChange={(e) => setContainerHeight(Number(e.target.value))}
              style={{ flex: 1 }}
            />
          </div>

          <div
            style={{
              height: containerHeight,
              border: '2px solid #4a5568',
              borderRadius: '8px',
              overflow: 'hidden',
              backgroundColor: '#1a202c',
              position: 'relative',
            }}
          >
            {mounted ? (
              <PhaserGame
                ref={gameRef}
                config={gameConfig}
                bridge={bridge}
                minWidth={300}
                minHeight={200}
                onReady={(handle) => {
                  const scene = handle.getScene<DemoScene>('DemoScene');
                  console.log('Phaser game ready, scene active:', Boolean(scene));
                }}
              />
            ) : (
              <div
                data-testid="unmounted-msg"
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#a0aec0' }}
              >
                Game is unmounted. Canvas and resources destroyed.
              </div>
            )}
          </div>
        </div>

        {/* Control & Observation Panel */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem', minWidth: 260 }}>
          {/* Snapshot State */}
          <div style={{ background: '#2d3748', padding: '1rem', borderRadius: '6px' }}>
            <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Snapshot State (from Bridge)</h2>
            <div style={{ fontSize: '0.875rem' }}>
              <p><strong>Status:</strong> <span data-testid="status-val">{snapshot?.status ?? 'loading'}</span></p>
              <p><strong>Box Color:</strong> <span data-testid="color-val" style={{ color: snapshot?.color }}>{snapshot?.color}</span></p>
              <p><strong>Pulse Count:</strong> <span data-testid="pulse-val">{snapshot?.pulseCount ?? 0}</span></p>
            </div>
          </div>

          {/* Controls */}
          <div style={{ background: '#2d3748', padding: '1rem', borderRadius: '6px' }}>
            <h2 style={{ fontSize: '1rem', marginTop: 0 }}>React Controls (send commands)</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  data-testid="btn-green"
                  onClick={() => send({ type: 'set_color', color: '#48bb78' })}
                  disabled={!mounted}
                  style={{ flex: 1, padding: '0.5rem', background: '#48bb78', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Green
                </button>
                <button
                  data-testid="btn-orange"
                  onClick={() => send({ type: 'set_color', color: '#ed8936' })}
                  disabled={!mounted}
                  style={{ flex: 1, padding: '0.5rem', background: '#ed8936', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Orange
                </button>
                <button
                  data-testid="btn-purple"
                  onClick={() => send({ type: 'set_color', color: '#9f7aea' })}
                  disabled={!mounted}
                  style={{ flex: 1, padding: '0.5rem', background: '#9f7aea', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Purple
                </button>
              </div>
              <button
                data-testid="btn-pulse"
                onClick={() => send({ type: 'pulse' })}
                disabled={!mounted}
                style={{ padding: '0.5rem', background: '#3182ce', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
              >
                Trigger Pulse Animation
              </button>
              <button
                onClick={() => send({ type: 'reset' })}
                disabled={!mounted}
                style={{ padding: '0.5rem', background: '#718096', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
              >
                Reset
              </button>
            </div>
          </div>

          {/* Event Log */}
          <div style={{ background: '#2d3748', padding: '1rem', borderRadius: '6px', flex: 1, overflow: 'auto' }}>
            <h2 style={{ fontSize: '1rem', marginTop: 0 }}>Live Events (useGameEvent)</h2>
            <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.75rem', fontFamily: 'monospace' }}>
              {events.length === 0 ? <li>No events yet</li> : events.map((ev, i) => <li key={i}>{ev}</li>)}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
