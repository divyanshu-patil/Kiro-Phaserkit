import type { CryptSnapshot } from '../game/bridge.js';

export interface OverlaysProps {
  snapshot?: CryptSnapshot;
  onRestart: () => void;
  onNextLevel: () => void;
}

export function Overlays({ snapshot, onRestart, onNextLevel }: OverlaysProps) {
  if (!snapshot) return null;

  if (snapshot.status === 'dead') {
    return (
      <div
        data-testid="overlay-dead"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10,
          backdropFilter: 'blur(3px)',
        }}
      >
        <div
          style={{
            background: '#1e293b',
            border: '1px solid #dc2626',
            borderRadius: '0.75rem',
            padding: '2rem',
            maxWidth: '400px',
            textAlign: 'center',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>💀</div>
          <h2 style={{ margin: '0 0 0.5rem 0', color: '#f87171' }}>The Ghost Perished!</h2>
          <p style={{ margin: '0 0 1.5rem 0', color: '#cbd5e1', fontSize: '0.95rem' }}>
            Cause:{' '}
            <strong data-testid="death-cause" style={{ color: '#fca5a5' }}>
              {snapshot.deathCause || 'Unknown Hazard'}
            </strong>
          </p>
          <button
            data-testid="btn-restart"
            onClick={onRestart}
            autoFocus
            style={{
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: '0.5rem',
              padding: '0.75rem 1.5rem',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '1rem',
              boxShadow: '0 4px 6px -1px rgba(220, 38, 38, 0.4)',
            }}
          >
            Restart Level (R)
          </button>
        </div>
      </div>
    );
  }

  if (snapshot.status === 'won') {
    return (
      <div
        data-testid="overlay-won"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.85)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 10,
          backdropFilter: 'blur(3px)',
        }}
      >
        <div
          style={{
            background: '#1e293b',
            border: '1px solid #10b981',
            borderRadius: '0.75rem',
            padding: '2rem',
            maxWidth: '400px',
            textAlign: 'center',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🎉</div>
          <h2 style={{ margin: '0 0 0.5rem 0', color: '#34d399' }}>Crypt Escaped!</h2>
          <p style={{ margin: '0 0 1.5rem 0', color: '#cbd5e1', fontSize: '0.95rem' }}>
            Solved in{' '}
            <strong data-testid="won-moves" style={{ color: '#6ee7b7' }}>
              {snapshot.moves}
            </strong>{' '}
            moves!
          </p>
          <button
            data-testid="btn-next-level"
            onClick={onNextLevel}
            autoFocus
            style={{
              background: '#059669',
              color: '#ffffff',
              border: 'none',
              borderRadius: '0.5rem',
              padding: '0.75rem 1.5rem',
              fontWeight: 600,
              cursor: 'pointer',
              fontSize: '1rem',
              boxShadow: '0 4px 6px -1px rgba(5, 150, 105, 0.4)',
            }}
          >
            Next Level ➔
          </button>
        </div>
      </div>
    );
  }

  return null;
}
