// Small presentational building blocks for the docs: code blocks, tabs, callouts, headings.
import { createContext, useContext, useId, useRef, useState, type ReactNode, type KeyboardEvent } from 'react';
import { tokenize } from '../lib/highlight.js';
import { hrefFor } from '../lib/router.js';

export const PageContext = createContext('/');

export function H2({ id, children }: { id: string; children: ReactNode }) {
  const path = useContext(PageContext);
  return <h2 id={id}>{children}<a className="anchor" href={hrefFor(path, id)} aria-label={`Link to ${id}`}>#</a></h2>;
}
export function H3({ id, children }: { id: string; children: ReactNode }) {
  const path = useContext(PageContext);
  return <h3 id={id}>{children}<a className="anchor" href={hrefFor(path, id)} aria-label={`Link to ${id}`}>#</a></h3>;
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch { /* clipboard unavailable */ }
      ta.remove();
    }
    setDone(true); setTimeout(() => setDone(false), 1400);
  };
  return <button type="button" className="btn btn-ghost btn-sm" onClick={copy} aria-live="polite">{done ? 'Copied' : label}</button>;
}

export function Code({ code, lang = 'ts', file, note }: { code: string; lang?: 'ts' | 'json' | 'bash' | 'text'; file?: string; note?: string }) {
  const trimmed = code.replace(/\s+$/, '');
  return (
    <figure className="code">
      <figcaption>
        <span className="file">{file ?? lang}</span>
        {note && <span className="note">{note}</span>}
        <CopyButton text={trimmed} />
      </figcaption>
      <pre tabIndex={0}><code>{tokenize(trimmed, lang).map((t, i) => (t.type === 'text' ? t.text : <span key={i} className={`tok-${t.type}`}>{t.text}</span>))}</code></pre>
    </figure>
  );
}

export interface TabSpec { id: string; label: string; content: ReactNode }
/** Accessible tabs (roving tabindex, arrow keys). */
export function Tabs({ tabs, initial, label, onChange }: { tabs: TabSpec[]; initial?: string; label: string; onChange?: (id: string) => void }) {
  const [active, setActive] = useState(initial ?? tabs[0]?.id);
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (id: string) => { setActive(id); onChange?.(id); };
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1;
    if (n < 0) return;
    e.preventDefault();
    const j = (n + tabs.length) % tabs.length;
    select(tabs[j].id); refs.current[j]?.focus();
  };
  return (
    <div className="tabs">
      <div role="tablist" aria-label={label}>
        {tabs.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" type="button" id={`${base}-t-${t.id}`} aria-controls={`${base}-p-${t.id}`}
            aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1} onClick={() => select(t.id)} onKeyDown={(e) => onKey(e, i)}>{t.label}</button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`${base}-p-${t.id}`} aria-labelledby={`${base}-t-${t.id}`} hidden={active !== t.id} tabIndex={0}>{active === t.id ? t.content : null}</div>
      ))}
    </div>
  );
}

export function Callout({ kind = 'note', title, children }: { kind?: 'note' | 'warn' | 'ok'; title?: string; children: ReactNode }) {
  return <aside className={`callout callout-${kind}`}>{title && <strong>{title}</strong>}<div>{children}</div></aside>;
}

export function Expand({ title, children, open }: { title: ReactNode; children: ReactNode; open?: boolean }) {
  return <details className="expand" open={open}><summary>{title}</summary><div className="expand-body">{children}</div></details>;
}

export const Ic = ({ children }: { children: ReactNode }) => <code className="ic">{children}</code>;
export function A({ to, children }: { to: string; children: ReactNode }) {
  const [path, anchor] = to.split('#');
  return <a href={hrefFor(path, anchor)}>{children}</a>;
}
export const Ext = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>;
