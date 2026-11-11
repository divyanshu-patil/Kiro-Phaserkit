import { builtinRules } from 'phaserkit';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { reactionRows } from '../lib/catalog.js';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import { LiveDemo } from '../ui/Demo.js';
import { src } from '../sources.js';

const rows = reactionRows(createDefaultComponentRegistry());

export default function Interactions() {
  return (
    <>
      <h1>Interactions and events</h1>
      <p className="lead">Components do not call each other. They interact through tags, channels and named events.</p>
      <H2 id="tags">Tags and reactions</H2>
      <p>The <code>reacts</code> behavior transforms a component when a neighbor has a tag. Rows below are read from the default registry:</p>
      <div className="table-wrap"><table><thead><tr><th>Component</th><th>Neighbor tag</th><th>Effect</th></tr></thead><tbody>
        {rows.map((r) => <tr key={`${r.component}${r.adjacentTag}${r.effect}`}><td><code>{r.component}</code></td><td><code>{r.adjacentTag}</code></td><td>{r.effect}</td></tr>)}
      </tbody></table></div>
      <p>Block-level rules from <code>builtinRules</code>: {builtinRules.map((r) => <code key={r.id} className="ic" style={{ marginRight: 6 }}>{r.trigger} next to {r.target} -&gt; {r.result}</code>)}</p>
      <H2 id="channels">Channels</H2>
      <p>Plates, doors, portals and receivers share a string <code>channel</code> property. A plate powers its channel while pressed; a door is open while its channel is powered. The runtime settles power each frame (platformer) or each turn (grid).</p>
      <Code code={src('tutorials/4/scene.ts')} file="tutorials/4/scene.ts" />
      <LiveDemo load={() => import('../tutorials/4/scene.js')} label="Live: plate and door via a channel" caption="Click to drop crates onto the plate." />
      <H2 id="events">Events</H2>
      <p>Behaviors only emit events (<code>exploded</code>, <code>launched</code>, <code>door_opened</code>, <code>charged</code>, ...). Your game maps them to sound, shake and UI. Grid events are returned from <code>resolveTurn</code> and animated by <code>view.play</code>; platformer events come from <code>rt.on</code>.</p>
      <Callout>Events also drive audio: <A to="/audio">Audio</A> maps <code>event[:component]</code> to sound ids.</Callout>
    </>
  );
}
