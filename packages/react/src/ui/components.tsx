// Shared, themeable UI kit for PhaserKit games (React only: no Phaser, no component ids, no game state).
// Style with the --pk-* custom properties from `@phaserkit/react/ui.css`; every component is controlled by props/callbacks.
import * as React from 'react';

/** Optional hook for UI sound: called with 'hover' / 'click'. Provide it once near the root. */
export const UiSoundContext = React.createContext<(name: 'hover' | 'click') => void>(() => undefined);

export interface AudioPrefsLike { master: number; music: number; sfx: number; muted: boolean }

type Tone = 'primary' | 'secondary' | 'danger';
export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; silent?: boolean };
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button({ tone = 'primary', silent, onClick, onPointerEnter, className, ...rest }, ref) {
  const sound = React.useContext(UiSoundContext);
  return (
    <button
      ref={ref} type="button" className={`pk-btn pk-btn-${tone} ${className ?? ''}`}
      onPointerEnter={(e) => { if (!silent) sound('hover'); onPointerEnter?.(e); }}
      onClick={(e) => { if (!silent) sound('click'); onClick?.(e); }}
      {...rest}
    />
  );
});

/** Focuses the first focusable element of a freshly shown dialog so the keyboard works immediately. */
export function useAutoFocus<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  React.useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return ref;
}

export function Panel({ title, children, className, wide }: { title?: string; children: React.ReactNode; className?: string; wide?: boolean }) {
  return (
    <section className={`pk-panel ${wide ? 'pk-panel-wide' : ''} ${className ?? ''}`} role="dialog" aria-modal="true" aria-label={title}>
      {title && <h2 className="pk-panel-title">{title}</h2>}
      {children}
    </section>
  );
}

/** Dimmed full-area overlay that hosts a Panel. */
export function Modal({ children, testId, onDismiss }: { children: React.ReactNode; testId?: string; onDismiss?: () => void }) {
  React.useEffect(() => {
    if (!onDismiss) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onDismiss(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDismiss]);
  return <div className="pk-scrim" data-testid={testId}>{children}</div>;
}

export function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const pct = Math.round(value * 100);
  return (
    <label className="pk-slider">
      <span>{label}</span>
      <input type="range" min={0} max={100} value={pct} aria-label={`${label} volume`} onChange={(e) => onChange(Number(e.target.value) / 100)} />
      <output>{pct}</output>
    </label>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return <label className="pk-toggle"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
}

const STAR = 'M12 2.5l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17.4l-5.9 3.3 1.3-6.6L2.5 9.5l6.6-.8z';
export function Star({ on, delay, size = 20 }: { on: boolean; delay?: number; size?: number }) {
  return (
    <svg className={`pk-star ${on ? 'pk-star-on' : 'pk-star-off'}`} style={delay === undefined ? undefined : { animationDelay: `${delay}ms` }} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={STAR} />
    </svg>
  );
}
/** Row of stars; `animate` staggers a count-up entrance. */
export function StarRating({ flags, size = 20, animate }: { flags: boolean[]; size?: number; animate?: boolean }) {
  return (
    <div className={`pk-stars ${animate ? 'pk-stars-animate' : ''}`} role="img" aria-label={`${flags.filter(Boolean).length} of ${flags.length} stars`}>
      {flags.map((on, i) => <Star key={i} on={on} size={size} delay={animate ? 250 + i * 380 : undefined} />)}
    </div>
  );
}

/** Compact HUD chip: optional icon, value and "of" total. */
export function StatChip({ label, value, of, icon, testId }: { label: string; value: React.ReactNode; of?: React.ReactNode; icon?: React.ReactNode; testId?: string }) {
  return (
    <span className="pk-stat" title={label}>
      {icon}<b data-testid={testId}>{value}</b>{of !== undefined && <i> / {of}</i>} <small>{label}</small>
    </span>
  );
}

/** Top bar: title block on the left, stats in the middle, actions on the right. */
export function StatBar({ eyebrow, title, stats, actions, testId, titleTestId }: { eyebrow?: string; title: string; stats?: React.ReactNode; actions?: React.ReactNode; testId?: string; titleTestId?: string }) {
  return (
    <header className="pk-hud" data-testid={testId}>
      <div className="pk-hud-title">{eyebrow && <span className="pk-hud-eyebrow">{eyebrow}</span>}<span className="pk-hud-name" data-testid={titleTestId}>{title}</span></div>
      <div className="pk-hud-stats">{stats}</div>
      <div className="pk-hud-actions">{actions}</div>
    </header>
  );
}

export interface WorldTab { id: string; label: string; accent?: string }
export function WorldTabs({ tabs, selected, onSelect }: { tabs: WorldTab[]; selected: number; onSelect: (i: number) => void }) {
  return (
    <div className="pk-tabs" role="tablist" aria-label="Worlds">
      {tabs.map((t, i) => (
        <button key={t.id} role="tab" type="button" className="pk-tab" aria-selected={i === selected} style={t.accent ? ({ '--pk-world': t.accent } as React.CSSProperties) : undefined} onClick={() => onSelect(i)}>{t.label}</button>
      ))}
    </div>
  );
}

export function LevelCard({ number, name, stars = 0, maxStars = 3, locked, detail, onClick, autoFocus }: {
  number: number; name: string; stars?: number; maxStars?: number; locked?: boolean; detail?: React.ReactNode; onClick: () => void; autoFocus?: boolean;
}) {
  const ref = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return (
    <Button ref={ref} tone={locked ? 'secondary' : 'primary'} className="pk-level-card" disabled={locked} onClick={onClick} aria-label={`Level ${number}: ${name}${locked ? ' (locked)' : ''}`}>
      <span className="pk-level-no">{locked ? '\u{1F512}' : number}</span>
      <span className="pk-level-name">{name}</span>
      <span className="pk-level-stars">{Array.from({ length: maxStars }, (_, s) => <Star key={s} on={stars > s} size={14} />)}</span>
      {detail && <span className="pk-level-detail">{detail}</span>}
    </Button>
  );
}

/** `children` are extra rows shown under the audio controls (for example a ThemeSwitcher). */
export function SettingsPanel({ audio, onChange, onClose, children }: { audio: AudioPrefsLike; onChange: (p: Partial<AudioPrefsLike>) => void; onClose: () => void; children?: React.ReactNode }) {
  return (
    <Modal testId="screen-settings" onDismiss={onClose}>
      <Panel title="Settings">
        <Slider label="Master" value={audio.master} onChange={(v) => onChange({ master: v })} />
        <Slider label="Music" value={audio.music} onChange={(v) => onChange({ music: v })} />
        <Slider label="Effects" value={audio.sfx} onChange={(v) => onChange({ sfx: v })} />
        <Toggle label="Mute everything" checked={audio.muted} onChange={(v) => onChange({ muted: v })} />
        {children}
        <div className="pk-actions"><Button onClick={onClose} ref={useAutoFocus<HTMLButtonElement>()}>Done</Button></div>
      </Panel>
    </Modal>
  );
}

/** `children` render under the buttons (for example a compact ThemeSwitcher). */
export function PauseMenu({ onResume, onRestart, onSettings, onQuit, children }: { onResume: () => void; onRestart: () => void; onSettings: () => void; onQuit: () => void; children?: React.ReactNode }) {
  const ref = useAutoFocus<HTMLButtonElement>();
  return (
    <Modal testId="overlay-pause">
      <Panel title="Paused">
        <div className="pk-stack">
          <Button ref={ref} onClick={onResume}>Resume</Button>
          <Button tone="secondary" onClick={onRestart}>Restart</Button>
          <Button tone="secondary" onClick={onSettings}>Settings</Button>
          <Button tone="secondary" onClick={onQuit}>Quit to Menu</Button>
        </div>
        {children}
      </Panel>
    </Modal>
  );
}

export function VictoryCard({ title = 'Level Cleared!', stars, notes, checks, summary, hasNext, onNext, onReplay, onMenu }: {
  title?: string; stars: boolean[]; notes?: string[]; /** Labelled criteria shown beneath the stars with a check or a cross. */ checks?: { label: string; done: boolean }[]; summary?: React.ReactNode; hasNext: boolean; onNext: () => void; onReplay: () => void; onMenu: () => void;
}) {
  const ref = useAutoFocus<HTMLButtonElement>();
  return (
    <Modal testId="overlay-victory">
      <Panel title={title}>
        <StarRating flags={stars} size={46} animate />
        {checks && (
          <ul className="pk-checks">{checks.map((c) => (
            <li key={c.label} className={c.done ? 'pk-check-done' : 'pk-check-miss'}>
              <span className="pk-check-mark" aria-hidden="true">{c.done ? '\u2713' : '\u2717'}</span>{c.label}<span className="pk-sr">{c.done ? ' (earned)' : ' (not earned)'}</span>
            </li>
          ))}</ul>
        )}
        {notes && <ul className="pk-notes">{notes.map((n, i) => <li key={i} className={stars[i] ? 'pk-got' : ''}>{n}</li>)}</ul>}
        {summary && <p className="pk-summary">{summary}</p>}
        <div className="pk-actions">
          <Button ref={ref} onClick={onNext}>{hasNext ? 'Next' : 'Finish'}</Button>
          <Button tone="secondary" onClick={onReplay}>Replay</Button>
          <Button tone="secondary" onClick={onMenu}>Menu</Button>
        </div>
      </Panel>
    </Modal>
  );
}

/** Title shell: logo block, tagline, a menu (children) and a hint line. Games supply their own logo node. */
export function TitleScreen({ logo, tagline, hint, children }: { logo: React.ReactNode; tagline?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="pk-screen pk-title" data-testid="screen-title">
      <h1 className="pk-logo">{logo}</h1>
      {tagline && <p className="pk-tagline">{tagline}</p>}
      <nav className="pk-menu" aria-label="Main menu">{children}</nav>
      {hint && <p className="pk-hint">{hint}</p>}
    </div>
  );
}

type Dir = 'U' | 'D' | 'L' | 'R';
const ARROWS: Record<Dir, string> = { U: 'M12 19V5M5 12l7-7 7 7', D: 'M12 5v14M5 12l7 7 7-7', L: 'M19 12H5M12 5l-7 7 7 7', R: 'M5 12h14M12 5l7 7-7 7' };
const NAMES: Record<Dir, string> = { U: 'up', D: 'down', L: 'left', R: 'right' };
/** On-screen D-pad (visible below 768px via ui.css). */
export function TouchPad({ onMove, disabled }: { onMove: (dir: Dir) => void; disabled?: boolean }) {
  return (
    <div className="pk-touch" data-testid="touch-controls">
      {(['U', 'L', 'D', 'R'] as Dir[]).map((d) => (
        <Button key={d} tone="secondary" silent className={`pk-dpad pk-dpad-${d}`} data-testid={`btn-${NAMES[d]}`} aria-label={`Move ${NAMES[d]}`} disabled={disabled} onClick={() => onMove(d)}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ARROWS[d]} /></svg>
        </Button>
      ))}
    </div>
  );
}

/** Iris/fade overlay. Drive `state` ('closing' -> swap screen -> 'opening' -> 'idle') with `useScreenTransition`. */
export function ScreenTransition({ state }: { state: 'idle' | 'closing' | 'opening' }) {
  return <div className="pk-iris" data-state={state} aria-hidden="true" />;
}
export function useScreenTransition(ms = 280) {
  const [state, setState] = React.useState<'idle' | 'closing' | 'opening'>('idle');
  const timers = React.useRef<number[]>([]);
  React.useEffect(() => () => { timers.current.forEach((t) => window.clearTimeout(t)); }, []);
  const go = React.useCallback((change: () => void) => {
    if (ms <= 0) { change(); return; }
    setState('closing');
    timers.current.push(window.setTimeout(() => { change(); setState('opening'); timers.current.push(window.setTimeout(() => setState('idle'), ms)); }, ms));
  }, [ms]);
  return { state, go };
}
