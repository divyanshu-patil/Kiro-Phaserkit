import { useState } from 'react';
import { extractBalanced } from '../lib/extract.js';
import { play } from '../snippets/grid-level.js';
import { A, Callout, Code, H2, H3 } from '../ui/kit.js';
import { kitSources, src } from '../sources.js';
import { LiveDemo } from '../ui/Demo.js';

const MOVES = ['R', 'R', 'R', 'R'] as const;
function Stepper() {
  const [n, setN] = useState(0);
  const { scene, events } = play([...MOVES].slice(0, n));
  const rows = scene.terrain.map((r, y) => r.map((t, x) => {
    if (scene.player.x === x && scene.player.y === y) return '@';
    const o = scene.objects.find((ob) => ob.x === x && ob.y === y);
    return o ? o.c[0].toUpperCase() : t === 'wall' ? '#' : '.';
  }).join('')).join('\n');
  return (
    <div className="callout">
      <div className="row"><button type="button" className="btn btn-sm" onClick={() => setN((v) => Math.min(MOVES.length, v + 1))} disabled={n >= MOVES.length}>resolveTurn(scene, 'R')</button><button type="button" className="btn btn-sm btn-ghost" onClick={() => setN(0)}>Reset</button><span className="muted">turn {scene.turn}, status {scene.status}, powered [{scene.powered.join(',')}]</span></div>
      <pre aria-label="Scene as text" style={{ margin: '8px 0 0' }}>{rows}</pre>
      <p className="muted">events so far: {events.join(', ') || 'none'} (B barrel, P plate, D door; the hero pushes the barrel onto the plate)</p>
    </div>
  );
}

export default function GridAdapter() {
  return (
    <>
      <h1>Grid adapter</h1>
      <p className="lead">A pure, turn-based interpretation of components. <code>resolveTurn(scene, dir, registry)</code> returns a new JSON-serializable scene plus the ordered events; <code>createGridView</code> animates them in your Phaser scene.</p>
      <H2 id="turn">Turn resolution</H2>
      <p>One player step, then six phases in a fixed order. Behaviors register for a phase and run in deterministic order (by <code>order</code>, then y, x, id).</p>
      <div className="table-wrap"><table><thead><tr><th>Phase</th><th>What runs</th></tr></thead><tbody>
        {[['(input)', 'player step, or a push of one pushable object'], ['motion', 'slide, launch, conveyor, teleport'], ['elements', 'reacts: transform terrain, ignite or burn objects'], ['forces', 'magnets, crystal attract/repel'], ['fields', 'beams, crystal power fields (derived each turn)'], ['mechanisms', 'plates power channels, doors follow them'], ['resolve', 'explosions (chained, bounded re-runs), hazards, pickups']].map(([a, b]) => <tr key={a}><td><code>{a}</code></td><td>{b}</td></tr>)}
      </tbody></table></div>
      <H2 id="pure">Try it without Phaser</H2>
      <p>This is the real engine running in the page. The level is the file below.</p>
      <Stepper />
      <Code code={src('snippets/grid-level.ts')} file="snippets/grid-level.ts" />
      <H2 id="view">Rendering with createGridView</H2>
      <p><code>createGridView(scene, gridScene, opts)</code> builds a Phaser container with sprites from the skin; <code>view.play(events, next)</code> animates a turn and resolves when finished; <code>view.onEvent</code> is where you hook audio. Your scene keeps its camera and input.</p>
      <LiveDemo load={() => import('../snippets/compare/reuse.phaserkit.js')} pick="gridScene" width={480} height={288} label="Live: grid spring via createGridView" caption="Click to step right; the spring launches the hero three cells." />
      <H2 id="handlers">Writing a grid handler</H2>
      <p>The built-in spring handler, verbatim from <code>grid/behaviors.ts</code>:</p>
      <Code code={extractBalanced(kitSources.gridBehaviorsSrc, "{ // launches movers that just arrived") ?? ''} file="packages/phaserkit/src/grid/behaviors.ts (launch)" />
      <H3 id="rules">Handler rules</H3>
      <ul><li>Pure: no Phaser, no randomness, no clocks; mutate only the draft <code>ctx.scene</code> through <code>tryMove</code>, <code>destroy</code>, <code>setTerrain</code>, <code>power</code>, <code>kill</code>, <code>emit</code>.</li><li>Use <code>blocksEntry</code> and <code>onEnter</code> for terrain-like behaviors (deep water filled by crates).</li></ul>
      <Callout>See <A to="/tutorials/6">Adapter-specific behavior</A> for <code>solidIn</code> overrides (ice is solid in the platformer, walkable in the grid).</Callout>
    </>
  );
}
