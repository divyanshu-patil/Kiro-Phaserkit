import { extractBalanced } from '../lib/extract.js';
import { A, Code, H2, H3 } from '../ui/kit.js';
import { kitSources, src } from '../sources.js';
import { LiveDemo } from '../ui/Demo.js';

const EVENTS = ['ignited', 'exploded', 'burned', 'launched', 'teleported', 'door_opened', 'door_closed', 'plate_pressed', 'plate_released', 'collected', 'broken', 'replaced', 'player_damaged', 'body_damaged', 'stunned'];

export default function PlatformerAdapter() {
  return (
    <>
      <h1>Platformer adapter</h1>
      <p className="lead"><code>createPlatformerRuntime(scene)</code> instantiates components as Arcade bodies inside a scene you own. No scene class, no hidden loop, no config takeover.</p>
      <H2 id="usage">Usage</H2>
      <Code code={src('snippets/compare/spring.phaserkit.ts')} file="snippets/compare/spring.phaserkit.ts" />
      <LiveDemo load={() => import('../snippets/compare/spring.phaserkit.js')} label="Live: spring in the platformer runtime" caption="Click to drop a crate." />
      <H2 id="update">What happens per update</H2>
      <p>The runtime resets power channels, runs <code>onOverlap</code> for overlapping bodies, runs behavior <code>update</code> hooks (gates last, so channels are settled) and applies surfaces (ice drag, conveyor belt, water) to non-player dynamic bodies. Use <code>autoUpdate: true</code> or call <code>rt.update(time, delta)</code> yourself. Your player controller reads <code>rt.surfaceOf(player)</code>.</p>
      <H2 id="defaults">Defaults</H2>
      <ul><li>Pushable components (crate, barrel, metal crate) are dynamic bodies colliding with terrain, each other and the player.</li><li>Non-pushable solids (walls, springs, conveyors, doors, crystals) are static colliders.</li><li>Non-solid components (plates, portals, water, fire, spikes, collectibles) are overlap-only.</li></ul>
      <H2 id="events">Events</H2>
      <p>Subscribe with <code>rt.on(type, cb)</code> or <code>handle.on(type, cb)</code>. Every payload carries <code>id</code> and <code>comp</code>:</p>
      <p>{EVENTS.map((e) => <code key={e} className="ic" style={{ marginRight: 6 }}>{e}</code>)}</p>
      <H2 id="handler">Writing a platformer handler</H2>
      <p>The built-in spring handler, verbatim from <code>platformer/behaviors.ts</code>:</p>
      <Code code={extractBalanced(kitSources.platformerBehaviorsSrc, "{ kind: 'launch', platformer") ?? ''} file="packages/phaserkit/src/platformer/behaviors.ts (launch)" />
      <H3 id="skins">Skins and cleanup</H3>
      <p>Sprites come from <code>defaultSkin.platformer[component.visual.asset]</code>; override per component with the <code>skin</code> option (<A to="/customize">live demo</A>). <code>rt.destroy()</code> removes every sprite, body, collider, listener and tween the runtime created, and runs automatically on scene shutdown.</p>
    </>
  );
}
