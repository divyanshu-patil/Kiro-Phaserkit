import { useMemo, useState } from 'react';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { buildCatalog, type CatalogEntry } from '../lib/catalog.js';
import { Sprite } from '../ui/Sprite.js';
import { Expand, H2 } from '../ui/kit.js';

const registry = createDefaultComponentRegistry();
const catalog = buildCatalog(registry);
const behaviorKinds = registry.behaviors().map((b) => ({ kind: b.kind, grid: !!b.grid, platformer: !!b.platformer, params: (b.params ?? []).map((p) => p.name) }));

function Card({ c }: { c: CatalogEntry }) {
  return (
    <article className="comp-card" id={`c-${c.id}`}>
      <header>
        <div><h3>{c.name} <small>{c.id}</small></h3><span className="badge">{c.category}</span><span className="badge">{c.kind}</span></div>
        <div className="sprites">{c.sprites.map((s) => <figure key={s.adapter}><Sprite texture={s.texture} frame={s.frame} size={44} label={`${c.name} sprite in the ${s.adapter} skin`} /><figcaption>{s.adapter}</figcaption></figure>)}</div>
      </header>
      <p>{c.tags.map((t) => <span key={t} className="badge">{t}</span>)}</p>
      <p>Adapters: <span className={`badge ${c.adapters.grid ? '' : 'no'}`}>grid</span><span className={`badge ${c.adapters.platformer ? '' : 'no'}`}>platformer</span>{c.adapters.reason && <small className="muted"> {c.adapters.reason}</small>}</p>
      <Expand title={`Behaviors (${c.behaviors.length}), properties (${c.properties.length})`}>
        {c.behaviors.length ? <ul>{c.behaviors.map((b) => <li key={b.kind}><code>{b.kind}</code> <span className={`badge ${b.adapters.grid ? '' : 'no'}`}>grid</span><span className={`badge ${b.adapters.platformer ? '' : 'no'}`}>platformer</span>
          {Object.keys(b.resolved).length > 0 && <div><code>{JSON.stringify(b.resolved)}</code></div>}
          {b.specs.length > 0 && <small className="muted">params: {b.specs.map((s) => `${s.name}:${s.type}${s.min !== undefined ? `[${s.min}..${s.max}]` : ''}${s.values ? `{${s.values.join('|')}}` : ''}`).join(', ')}</small>}</li>)}</ul> : <p className="muted">No behaviors: a plain tile.</p>}
        {c.properties.length > 0 && <><strong>Properties</strong><ul>{c.properties.map((p) => <li key={p.name}><code>{p.name}</code>: {p.type}{p.values ? ` (${p.values.join(' | ')})` : ''}{p.min !== undefined ? ` [${p.min}..${p.max}]` : ''} default <code>{String(p.default)}</code></li>)}</ul></>}
        {c.events.length > 0 && <p>Events: {c.events.map((e) => <code key={e} className="ic" style={{ marginRight: 4 }}>{e}</code>)}</p>}
        <p className="muted">collision: <code>{JSON.stringify(c.collision)}</code></p>
      </Expand>
    </article>
  );
}

export default function Catalog() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const cats = ['all', ...new Set(catalog.map((c) => c.category))];
  const shown = useMemo(() => catalog.filter((c) => (cat === 'all' || c.category === cat) && `${c.id} ${c.name} ${c.tags.join(' ')} ${c.behaviors.map((b) => b.kind).join(' ')}`.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  return (
    <>
      <h1>Component catalog</h1>
      <p className="lead">Generated from <code>createDefaultComponentRegistry()</code> when this page renders: {catalog.length} components and {behaviorKinds.length} behavior kinds. Sprites are drawn from the real skin sheets (<code>defaultSkin</code>); shared components use the same sprite in both adapters.</p>
      <H2 id="components">Components</H2>
      <label htmlFor="cq" className="muted">Filter by name, tag or behavior</label>
      <input id="cq" className="search-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. explosive, metal, channel" />
      <div className="filters" role="group" aria-label="Category">{cats.map((c) => <button key={c} type="button" className="btn btn-sm" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}</div>
      <p className="muted" aria-live="polite">{shown.length} shown</p>
      <div className="catalog-grid">{shown.map((c) => <Card key={c.id} c={c} />)}</div>
      <H2 id="behaviors">Behavior kinds</H2>
      <div className="table-wrap"><table><thead><tr><th>Kind</th><th>grid</th><th>platformer</th><th>Params</th></tr></thead><tbody>
        {behaviorKinds.map((b) => <tr key={b.kind}><td><code>{b.kind}</code></td><td>{b.grid ? 'yes' : '-'}</td><td>{b.platformer ? 'yes' : '-'}</td><td>{b.params.join(', ') || '-'}</td></tr>)}
      </tbody></table></div>
    </>
  );
}
