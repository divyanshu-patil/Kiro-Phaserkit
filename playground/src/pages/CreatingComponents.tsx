import { A, Callout, Code, H2, H3 } from '../ui/kit.js';
import { src } from '../sources.js';

export default function CreatingComponents() {
  return (
    <>
      <h1>Component creation guide</h1>
      <p className="lead">A component is a plain object. Behaviors carry the logic; components compose behaviors and configure them.</p>
      <H2 id="anatomy">Anatomy of a ComponentDef</H2>
      <ul>
        <li><code>id</code> (<code>^[a-z][a-z0-9-]*$</code>), <code>name</code>, <code>category</code>, <code>kind</code> (<code>tile</code> = terrain, <code>object</code> = entity), <code>tags</code> (what other components react to).</li>
        <li><code>visual.asset</code>: a <em>logical</em> asset id resolved by a skin, never a file path.</li>
        <li><code>collision</code>: <code>solid</code>, <code>pushable</code>, <code>mass</code>, <code>bounce</code>, <code>friction</code>, and <code>solidIn</code> per-adapter overrides.</li>
        <li><code>behaviors</code>: <code>{'{ kind, params }'}</code> references. Params are validated by the registry.</li>
        <li><code>properties</code>: per-instance values with defaults (<code>dir</code>, <code>channel</code>, <code>speed</code>), <code>events</code>: names it emits.</li>
      </ul>
      <H2 id="behavior">Writing a behavior</H2>
      <p>A <code>BehaviorDef</code> has a <code>kind</code>, optional param specs and one handler per adapter. The grid handler runs in a phase and mutates a draft scene; the platformer handler gets <code>create / update / onOverlap / onCollide / onEvent / destroy</code> and a Phaser-free context.</p>
      <Code code={src('tutorials/5/boost-pad.ts')} file="tutorials/5/boost-pad.ts" note="a complete new component: one behavior, both adapters" />
      <H2 id="register">Registering</H2>
      <p><code>registry.use(plugin)</code> registers behaviors first, then components. Registration throws a <code>PhaserKitError</code> with a stable code for unknown behaviors, invalid params, duplicate ids and missing adapter coverage.</p>
      <H3 id="coverage">Adapter coverage rule</H3>
      <Code code={src('tutorials/6/adapter-specific.ts')} file="tutorials/6/adapter-specific.ts" />
      <Callout>Prefer composing existing behaviors with new params (<A to="/tutorials/3">tutorial 3</A>) before writing a new one. A new behavior is the right tool when no existing kind expresses the rule.</Callout>
      <H2 id="test">Testing</H2>
      <p>Platformer handlers are written against <code>PlatformerWorld</code>, so their decisions can be tested without Phaser (see <code>packages/phaserkit/src/platformer/resolve.test.ts</code>). The runtime itself is tested against a real headless Phaser game in <code>runtime.test.ts</code>.</p>
    </>
  );
}
