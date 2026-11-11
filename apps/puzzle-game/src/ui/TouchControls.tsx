import * as React from 'react';
import type { Dir } from 'phaserkit/grid';

export interface TouchControlsProps {
  onMove: (dir: Dir) => void;
  onUndo: () => void;
  onRestart: () => void;
  canUndo: boolean;
  disabled?: boolean;
}

export function TouchControls({
  onMove,
  onUndo,
  onRestart,
  canUndo,
  disabled = false,
}: TouchControlsProps) {
  const btnStyle = (active: boolean = true): React.CSSProperties => ({
    background: active ? '#334155' : '#1e293b',
    color: active ? '#f8fafc' : '#64748b',
    border: '1px solid #475569',
    borderRadius: '0.5rem',
    padding: '0.75rem',
    minWidth: '54px',
    minHeight: '54px',
    fontSize: '1.25rem',
    cursor: active && !disabled ? 'pointer' : 'not-allowed',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    userSelect: 'none',
    touchAction: 'manipulation',
    opacity: active && !disabled ? 1 : 0.5,
  });

  return (
    <footer
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        background: '#1e293b',
        borderTop: '1px solid #334155',
        gap: '2rem',
        flexWrap: 'wrap',
      }}
    >
      {/* Direction Pad */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 54px)',
          gridTemplateRows: 'repeat(2, 54px)',
          gap: '6px',
        }}
      >
        <div />
        <button
          data-testid="btn-up"
          aria-label="Move Up"
          disabled={disabled}
          onClick={() => onMove('U')}
          style={btnStyle()}
        >
          ▲
        </button>
        <div />
        <button
          data-testid="btn-left"
          aria-label="Move Left"
          disabled={disabled}
          onClick={() => onMove('L')}
          style={btnStyle()}
        >
          ◀
        </button>
        <button
          data-testid="btn-down"
          aria-label="Move Down"
          disabled={disabled}
          onClick={() => onMove('D')}
          style={btnStyle()}
        >
          ▼
        </button>
        <button
          data-testid="btn-right"
          aria-label="Move Right"
          disabled={disabled}
          onClick={() => onMove('R')}
          style={btnStyle()}
        >
          ▶
        </button>
      </div>

      {/* Action Buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <button
          data-testid="btn-undo"
          aria-label="Undo move"
          disabled={disabled || !canUndo}
          onClick={onUndo}
          style={{
            ...btnStyle(canUndo),
            padding: '0.5rem 1rem',
            fontSize: '0.95rem',
            fontWeight: 600,
            minWidth: '100px',
            minHeight: 'auto',
          }}
        >
          ↶ Undo (Z)
        </button>
        <button
          data-testid="btn-restart-action"
          aria-label="Restart level"
          disabled={disabled}
          onClick={onRestart}
          style={{
            ...btnStyle(),
            padding: '0.5rem 1rem',
            fontSize: '0.95rem',
            fontWeight: 600,
            minWidth: '100px',
            minHeight: 'auto',
          }}
        >
          ↺ Reset (R)
        </button>
      </div>
    </footer>
  );
}
