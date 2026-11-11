import { lazy, Suspense } from 'react';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import { src } from '../sources.js';

const Live = lazy(() => import('../tutorials/8/App.js').then((m) => ({ default: m.App })));

export default function ReactPage() {
  return (
    <>
      <h1>React integration</h1>
      <p className="lead"><code>@phaserkit/react</code> is optional. React owns the shell; Phaser owns the canvas and the loop; a typed bridge carries low-frequency snapshots, events and commands.</p>
      <H2 id="phasergame">PhaserGame</H2>
      <p><code>&lt;PhaserGame config bridge? /&gt;</code> creates a real <code>Phaser.Game</code> after mount, binds a <code>ResizeObserver</code>, survives React Strict Mode (destroy and recreate, exactly one canvas remains) and destroys the game on unmount. Scenes can be plain config objects, as everywhere in PhaserKit.</p>
      <H2 id="bridge">Bridge and hooks</H2>
      <div className="table-wrap"><table><thead><tr><th>API</th><th>Purpose</th></tr></thead><tbody>
        <tr><td><code>createGameBridge&lt;S,E,C&gt;()</code> (phaserkit/bridge)</td><td>Pure bridge: <code>publish</code>, <code>emit</code>, <code>onCommand</code>, <code>send</code>, buffering of early commands</td></tr>
        <tr><td><code>useGameSnapshot(bridge)</code></td><td>Re-render only when the snapshot changes</td></tr>
        <tr><td><code>useGameEvent(bridge, type, fn)</code></td><td>Typed event subscription</td></tr>
        <tr><td><code>useGameCommand(bridge)</code></td><td>Stable command sender</td></tr>
        <tr><td><code>usePhaserGame()</code>, <code>useSceneEvent()</code></td><td>Access the handle or a scene emitter</td></tr>
      </tbody></table></div>
      <Callout kind="warn">Do not mirror per-frame state into React. Publish snapshots at meaningful boundaries (a crate added, a door changed, turn end).</Callout>
      <H2 id="example">Complete example (running below)</H2>
      <Code code={src('tutorials/8/bridge.ts')} file="bridge.ts" />
      <Code code={src('tutorials/8/scene.ts')} file="scene.ts" />
      <Code code={src('tutorials/8/App.tsx')} file="App.tsx" />
      <Suspense fallback={<p className="muted">Loading example...</p>}><div className="demo" style={{ padding: 12 }}><Live /></div></Suspense>
      <p>Full API: <A to="/api">API reference</A>. The playground itself uses these hooks to drive its two previews.</p>
    </>
  );
}
