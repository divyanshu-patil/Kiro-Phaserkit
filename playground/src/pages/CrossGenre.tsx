import { extractBalanced } from '../lib/extract.js';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import { kitSources, src } from '../sources.js';
import { LiveDemo } from '../ui/Demo.js';
import { MediaSlot } from '../ui/Media.js';

const shared = kitSources.sharedCatalogSrc;
const start = shared.indexOf("D('spring'");
const springDef = shared.slice(start, shared.indexOf('}),', start) + 3);

export default function CrossGenre() {
  return (
    <>
      <h1>Cross-genre reuse</h1>
      <p className="lead">One definition of <code>spring</code>, two genres: Elemental Escape (turn-based grid, <code>apps/puzzle-game</code>) and Graveyard Dash (real-time platformer, <code>apps/platformer</code>) interpret the same catalog.</p>
      <H2 id="definition">The shared definition</H2>
      <Code code={springDef} file="packages/phaserkit/src/components/catalog/shared.ts (spring)" />
      <p><code>solidIn: {'{ grid: false }'}</code> is the only adapter-specific hint in the data; everything else is shared.</p>
      <H2 id="config">Configuration</H2>
      <p>Levels configure instances with properties and params, never with new code: <code>{'{ c: \'spring\', props: { dir: \'R\' } }'}</code> in a grid level, <code>rt.add('spring', x, y, {'{ dir: \'U\' }'})</code> in a platformer. Behavior params (<code>power</code>) are registry-level.</p>
      <H2 id="handlers">The two interpretations</H2>
      <div className="compare">
        <div><h3>Grid handler</h3><Code code={extractBalanced(kitSources.gridBehaviorsSrc, "{ // launches movers that just arrived") ?? ''} file="grid/behaviors.ts" /></div>
        <div><h3>Platformer handler</h3><Code code={extractBalanced(kitSources.platformerBehaviorsSrc, "{ kind: 'launch', platformer") ?? ''} file="platformer/behaviors.ts" /></div>
      </div>
      <H2 id="live">Both, live</H2>
      <div className="compare">
        <LiveDemo load={() => import('../snippets/compare/reuse.phaserkit.js')} pick="platformerScene" label="Platformer spring" caption="Platformer: click to drop a crate." />
        <LiveDemo load={() => import('../snippets/compare/reuse.phaserkit.js')} pick="gridScene" label="Grid spring" caption="Grid: click to take a turn." />
      </div>
      <Code code={src('snippets/compare/reuse.phaserkit.ts')} file="snippets/compare/reuse.phaserkit.ts" />
      <H2 id="media">From the games</H2>
      <p>Clips are captured from the running apps and playground into <code>playground/public/media/</code> (see <code>media/manifest.json</code>). Slots without a file show a text fallback.</p>
      <div className="media-grid">
        <MediaSlot id="elemental-escape-gameplay" fallback="Elemental Escape footage has not been captured yet." />
        <MediaSlot id="graveyard-dash-gameplay" fallback="Graveyard Dash footage has not been captured yet." />
        <MediaSlot id="spring-launch" fallback="Capture not available." />
        <MediaSlot id="crystal-grid" fallback="Capture not available." />
        <MediaSlot id="crystal-platformer" fallback="Capture not available." />
      </div>
      <Callout>Try the same crystal in both runtimes yourself in the <A to="/playground">Playground</A>.</Callout>
    </>
  );
}
