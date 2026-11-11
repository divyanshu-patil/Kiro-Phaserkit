import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { searchPages } from './lib/search.js';
import { hrefFor, useRoute } from './lib/router.js';
import { pages, type Page } from './pages.js';
import { PageContext } from './ui/kit.js';

const lazyCache = new Map<string, ComponentType>();
const componentFor = (p: Page): ComponentType => { let c = lazyCache.get(p.path); if (!c) { c = lazy(p.load); lazyCache.set(p.path, c); } return c; };

function useTheme() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (document.documentElement.dataset.theme as 'light' | 'dark') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  useEffect(() => { document.documentElement.dataset.theme = theme; try { localStorage.setItem('pk-theme', theme); } catch { /* storage blocked */ } }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))] as const;
}

function Search({ onClose }: { onClose(): void }) {
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const hits = useMemo(() => searchPages(pages, q), [q]);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const go = (h: (typeof hits)[number]) => { location.hash = hrefFor(h.path, h.anchor); onClose(); };
  return (
    <div className="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label="Search the docs"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          else if (e.key === 'ArrowDown') { e.preventDefault(); setI((n) => Math.min(hits.length - 1, n + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(0, n - 1)); }
          else if (e.key === 'Enter' && hits[i]) go(hits[i]);
        }}>
        <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} placeholder="Search pages and headings..." role="combobox" aria-expanded aria-controls="search-results" aria-activedescendant={hits[i] ? `hit-${i}` : undefined} aria-label="Search" />
        <ul id="search-results" role="listbox">
          {hits.map((h, n) => <li key={`${h.path}#${h.anchor}`} role="presentation"><a id={`hit-${n}`} role="option" aria-selected={n === i} href={hrefFor(h.path, h.anchor)} onClick={onClose}>{h.title}<small>{h.page}{h.anchor ? ` > #${h.anchor}` : ''}</small></a></li>)}
          {q && !hits.length && <li className="muted" style={{ padding: 12 }}>No results for "{q}"</li>}
        </ul>
      </div>
    </div>
  );
}

function Toc({ page }: { page: Page }) {
  const [active, setActive] = useState('');
  useEffect(() => {
    const els = [...document.querySelectorAll('article h2[id], article h3[id]')];
    if (!els.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((es) => { const v = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]; if (v) setActive(v.target.id); }, { rootMargin: '-70px 0px -70% 0px' });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [page.path]);
  if (page.headings.length < 2) return <aside className="toc" aria-label="On this page" />;
  return (
    <nav className="toc" aria-label="On this page"><strong>On this page</strong>
      {page.headings.map((h) => <a key={h.id} className={`${h.level === 3 ? 'l3' : ''} ${active === h.id ? 'active' : ''}`} href={hrefFor(page.path, h.id)}>{h.text}</a>)}
    </nav>
  );
}

export function App() {
  const { path, anchor } = useRoute();
  const [theme, toggleTheme] = useTheme();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const idx = Math.max(0, pages.findIndex((p) => p.path === path));
  const page = pages[idx];
  const Comp = componentFor(page);
  const groups = useMemo(() => [...new Set(pages.map((p) => p.group))].map((g) => ({ g, items: pages.filter((p) => p.group === g) })), []);

  useEffect(() => { document.title = page.path === '/' ? 'Kiro-PhaserKit: components for Phaser' : `${page.title} | Kiro-PhaserKit`; setMenu(false); }, [page]);
  useEffect(() => {
    if (anchor) { const t = setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ block: 'start' }), 120); return () => clearTimeout(t); }
    window.scrollTo(0, 0);
    return undefined;
  }, [path, anchor]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName))) { e.preventDefault(); setSearch(true); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  const prev = pages[idx - 1], next = pages[idx + 1];
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to content</a>
      <header className="header">
        <button type="button" className="btn menu-btn" aria-label="Toggle navigation" aria-expanded={menu} aria-controls="sidebar" onClick={() => setMenu((m) => !m)}>Menu</button>
        <a className="brand" href="#/"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="var(--accent)" /><rect x="7" y="7" width="8" height="8" fill="var(--accent-fg)" /><rect x="17" y="17" width="8" height="8" fill="var(--accent-fg)" /><rect x="17" y="7" width="8" height="8" fill="var(--accent-fg)" opacity=".5" /></svg>Kiro-PhaserKit</a>
        <span className="spacer" />
        <button type="button" className="btn search-btn" onClick={() => setSearch(true)} aria-label="Search (press slash or Control K)"><span>Search docs</span><kbd>/</kbd></button>
        <button type="button" className="btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} aria-pressed={theme === 'dark'}>{theme === 'dark' ? 'Light' : 'Dark'}</button>
      </header>
      <div className="layout">
        <nav id="sidebar" className={`sidebar ${menu ? 'open' : ''}`} aria-label="Documentation">
          {groups.map(({ g, items }) => (
            <div key={g}><h2>{g}</h2>{items.map((p) => <a key={p.path} href={hrefFor(p.path)} aria-current={p.path === page.path ? 'page' : undefined}>{p.title}</a>)}</div>
          ))}
        </nav>
        <main id="main" tabIndex={-1} className={`content-wrap ${page.wide ? 'wide' : ''}`}>
          <PageContext.Provider value={page.path}>
            <article className={page.wide ? 'wide' : ''}>
              <Suspense fallback={<p className="muted" role="status">Loading...</p>}><Comp /></Suspense>
              <nav className="pager" aria-label="Previous and next page">
                {prev ? <a className="prev" href={hrefFor(prev.path)}><small>Previous</small>{prev.title}</a> : <span />}
                {next && <a className="next" href={hrefFor(next.path)}><small>Next</small>{next.title}</a>}
              </nav>
            </article>
          </PageContext.Provider>
          {!page.wide && <Toc page={page} />}
        </main>
      </div>
      {search && <Search onClose={() => setSearch(false)} />}
    </>
  );
}
