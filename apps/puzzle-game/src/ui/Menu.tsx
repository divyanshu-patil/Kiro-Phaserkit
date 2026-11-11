import type { Level } from 'phaserkit';

export interface MenuProps {
  levels: Level[];
  currentLevelIndex: number;
  isOpen: boolean;
  onSelectLevel: (index: number) => void;
  onClose: () => void;
}

export function Menu({
  levels,
  currentLevelIndex,
  isOpen,
  onSelectLevel,
  onClose,
}: MenuProps) {
  if (!isOpen) return null;

  return (
    <div
      data-testid="menu-modal"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.9)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 20,
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        style={{
          background: '#1e293b',
          border: '1px solid #475569',
          borderRadius: '0.75rem',
          padding: '2rem',
          width: '90%',
          maxWidth: '480px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1.5rem',
          }}
        >
          <h2 style={{ margin: 0, fontSize: '1.35rem', color: '#f8fafc' }}>Select Crypt Level</h2>
          <button
            data-testid="btn-close-menu"
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#94a3b8',
              fontSize: '1.25rem',
              cursor: 'pointer',
              padding: '0.25rem 0.5rem',
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {levels.map((lvl, index) => {
            const isCurrent = index === currentLevelIndex;
            return (
              <button
                key={lvl.name}
                data-testid={`btn-select-level-${index}`}
                onClick={() => {
                  onSelectLevel(index);
                  onClose();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: isCurrent ? '#0369a1' : '#334155',
                  color: '#f8fafc',
                  border: isCurrent ? '1px solid #38bdf8' : '1px solid transparent',
                  borderRadius: '0.5rem',
                  padding: '0.75rem 1rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontSize: '0.95rem',
                  fontWeight: isCurrent ? 700 : 500,
                  transition: 'background 0.2s',
                }}
              >
                <span>
                  {index + 1}. {lvl.name}
                </span>
                {isCurrent && <span style={{ fontSize: '0.8rem', color: '#bae6fd' }}>Active</span>}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
          <button
            onClick={onClose}
            style={{
              background: '#475569',
              color: '#f8fafc',
              border: 'none',
              borderRadius: '0.375rem',
              padding: '0.5rem 1.25rem',
              cursor: 'pointer',
              fontSize: '0.9rem',
              fontWeight: 600,
            }}
          >
            Resume Game
          </button>
        </div>
      </div>
    </div>
  );
}
