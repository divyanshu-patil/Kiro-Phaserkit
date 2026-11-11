import { useMemo, useState } from 'react';
import { api, apiModules } from '../lib/api.js';
import { H2, H3 } from '../ui/kit.js';

export const moduleId = (m: string) => `m-${m.replace(/\W+/g, '-')}`;

export default function ApiPage() {
  const [q, setQ] = useState('');
  const shown = useMemo(() => api.filter((a) => `${a.module} ${a.name} ${a.summary}`.toLowerCase().includes(q.toLowerCase())), [q]);
  return (
    <>
      <h1>API reference</h1>
      <p className="lead">Hand-written signatures checked against the real exports: a test fails if a function or constant listed here is missing from its module, and every type is imported by a typechecked file. The component and behavior lists are generated from the registry on the <a href="#/components">catalog</a>.</p>
      <label htmlFor="aq" className="muted">Filter</label>
      <input id="aq" className="search-in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. runtime, skin, bridge" />
      <H2 id="modules">Modules</H2>
      {apiModules.map((m) => {
        const rows = shown.filter((a) => a.module === m.module);
        if (!rows.length) return null;
        return (
          <section key={m.module} aria-label={m.module}>
            <H3 id={moduleId(m.module)}><code>{m.module}</code></H3>
            <p className="muted">{m.description}</p>
            <div className="table-wrap"><table><thead><tr><th>Export</th><th>Kind</th><th>Signature</th><th>Summary</th></tr></thead><tbody>
              {rows.map((a) => <tr key={a.name}><td><code>{a.name}</code></td><td>{a.kind}</td><td><code>{a.signature}</code></td><td>{a.summary}</td></tr>)}
            </tbody></table></div>
          </section>
        );
      })}
    </>
  );
}
