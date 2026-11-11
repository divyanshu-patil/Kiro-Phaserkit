import type { CryptSnapshot } from '../game/bridge.js';

export interface HudProps {
  snapshot?: CryptSnapshot;
  onOpenMenu: () => void;
}

export function Hud({ snapshot, onOpenMenu }: HudProps) {
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.75rem 1rem',
        background: '#1e293b',
        borderBottom: '1px solid #334155',
        flexWrap: 'wrap',
        gap: '0.5rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button
          data-testid="btn-menu"
          onClick={onOpenMenu}
          style={{
            background: '#334155',
            color: '#f8fafc',
            border: 'none',
            borderRadius: '0.375rem',
            padding: '0.5rem 0.75rem',
            cursor: 'pointer',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          📜 Levels
        </button>
        <div>
          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Level: </span>
          <strong data-testid="hud-level-name" style={{ color: '#f8fafc', fontSize: '1rem' }}>
            {snapshot?.levelName || 'Loading...'}
          </strong>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
        <div>
          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>Moves: </span>
          <strong data-testid="hud-moves" style={{ color: '#38bdf8', fontSize: '1.1rem' }}>
            {snapshot?.moves ?? 0}
          </strong>
        </div>
      </div>

      {snapshot?.hint && (
        <div
          data-testid="hud-hint"
          style={{
            width: '100%',
            color: '#cbd5e1',
            fontSize: '0.85rem',
            fontStyle: 'italic',
            marginTop: '0.25rem',
          }}
        >
          💡 {snapshot.hint}
        </div>
      )}
    </header>
  );
}
