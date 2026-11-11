import { lazy, Suspense, type ComponentType } from 'react';
import { supportReport } from '../tutorials/6/adapter-specific.js';
import { tutorials } from '../tutorials/index.js';
import { src } from '../sources.js';
import { Callout, Code, H2 } from '../ui/kit.js';
import { LiveDemo } from '../ui/Demo.js';

const loaders: Record<number, () => Promise<Record<string, unknown>>> = {
  1: () => import('../tutorials/1/scene.js'), 2: () => import('../tutorials/2/scene.js'), 3: () => import('../tutorials/3/scene.js'), 4: () => import('../tutorials/4/scene.js'),
  5: () => import('../tutorials/5/scene.js'), 7: () => import('../tutorials/7/scene.js'), 9: () => import('../tutorials/9/game.js'),
};
const ReactLive = lazy(() => import('../tutorials/8/App.js').then((m) => ({ default: m.App })));

function Support() {
  const rows = supportReport();
  return <div className="table-wrap"><table><thead><tr><th>Component</th><th>grid</th><th>platformer</th><th>solid in grid</th><th>solid in platformer</th></tr></thead><tbody>
    {rows.map((r) => <tr key={r.id}><td><code>{r.id}</code></td><td>{String(r.grid)}</td><td>{String(r.platformer)}</td><td>{String(r.solidInGrid)}</td><td>{String(r.solidInPlatformer)}</td></tr>)}
  </tbody></table></div>;
}

export function tutorialPage(n: number): ComponentType {
  const t = tutorials.find((x) => x.n === n)!;
  return function TutorialPage() {
    return (
      <>
        <p className="muted">Tutorial {t.n} of {tutorials.length}</p>
        <h1>{t.title}</h1>
        <p className="lead">{t.summary}</p>
        <ul>{t.learn.map((l) => <li key={l}>{l}</li>)}</ul>
        <H2 id="files">Files</H2>
        {t.files.map((f) => <div key={f.path}><p><b>Where this file goes:</b> {f.where}</p><Code code={src(`tutorials/${f.path}`)} lang={f.path.endsWith('.json') ? 'json' : 'ts'} file={`tutorials/${f.path}`} /></div>)}
        <H2 id="run">How to run</H2>
        <ol>
          <li>Create a Vite + TypeScript project (inside this workspace, as <code>examples/react-example</code> does) with the dependencies from <a href="#/installation">Installation</a>.</li>
          <li>Copy the files above to the listed locations{t.n === 8 ? ' (add react and react-dom, and render <App /> from your main.tsx)' : t.n >= 2 && t.n !== 8 ? ' and pass the exported scene to your Phaser game config: scene: [scene] (see tutorial 1 main.ts)' : ''}.</li>
          <li><code>pnpm dev</code>. {t.live === 'support' ? 'Call supportReport() and log the result.' : ''}</li>
        </ol>
        <Callout kind="note">These exact files are typechecked with <code>tsc -p playground</code> and the live example below executes them. Running them as a standalone project outside this workspace has not been verified.</Callout>
        <H2 id="live">Live example</H2>
        {t.live === 'scene' && <LiveDemo load={loaders[t.n]} label={`Tutorial ${t.n} live example`} caption={t.liveCaption} />}
        {t.live === 'support' && <><Support /><p className="muted">{t.liveCaption}</p></>}
        {t.live === 'react' && <Suspense fallback={<p className="muted">Loading...</p>}><div className="demo" style={{ padding: 12 }}><ReactLive /></div></Suspense>}
      </>
    );
  };
}
