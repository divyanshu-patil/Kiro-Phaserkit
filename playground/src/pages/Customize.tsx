import { lazy, Suspense } from 'react';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import { src } from '../sources.js';

const Playground = lazy(() => import('../playground/Playground.js').then((m) => ({ default: m.Playground })));

export default function Customize() {
  return (
    <>
      <h1>Customize everything</h1>
      <p className="lead">A component is data plus small handlers, so every layer can be changed without forking the kit: its art, its numbers, its behaviors, and even the behavior kinds themselves. Everything below runs in the playground at the bottom of this page.</p>
      <H2 id="skin">1. Swap the skin</H2>
      <p>Skins map a logical asset id to a texture, frame, animation, tint and scale. In the playground select a component, open <b>Inspector &gt; Skin</b>, and pick any frame of the real Kenney sheets (or tint and scale it). The preview rebuilds with a short cross-fade and the <b>Skin overrides</b> code tab updates, flashing the changed lines.</p>
      <Code code={src('snippets/skin-override.ts')} file="snippets/skin-override.ts" note="typechecked; the generated code follows these shapes" />
      <H2 id="params">2. Tune behavior params and properties</H2>
      <p><b>Properties</b> (conveyor <code>dir</code>/<code>speed</code>, crystal <code>polarity</code>/<code>radius</code>, plate <code>channel</code>) apply live. <b>Params</b> (explosion <code>radius</code>, launch <code>power</code>) rebuild a fresh registry from the public API and reload the previews. Controls only appear for params the active adapter's handler actually reads.</p>
      <H2 id="swap">3. Swap, add or remove behaviors</H2>
      <p>In <b>Inspector &gt; Behavior</b>, remove a behavior or add another kind from the registry. The registry still validates every edit: an unknown behavior or invalid params is rejected, reported at the bottom of the Behavior tab, and that component falls back to its original definition. Removing every behavior leaves a plain, inert component.</p>
      <H2 id="custom">4. Register a behavior at runtime</H2>
      <p>Press <code>registry.defineBehavior(turbo)</code> in the Behavior tab, then add <code>turbo</code> to the conveyor (or any component) and watch crates accelerate in the platformer and slide further per turn in the grid.</p>
      <Code code={src('snippets/custom-behavior.ts')} file="snippets/custom-behavior.ts" />
      <H2 id="motion">5. Animation feedback</H2>
      <p>Springs squash when they launch, plates depress, doors nudge on opening, barrels flash a short fuse and shake before exploding, controls ease, and changed generated lines flash. All of it is gated by <code>prefers-reduced-motion</code>.</p>
      <Callout kind="note">The fuse flash, squash and nudge are tweens in the playground's own scene code (<code>playground/previews.ts</code>) driven by runtime events, to show that the events are enough to build juice. They are not built-in kit features.</Callout>
      <H2 id="try">Try it</H2>
      <Suspense fallback={<p className="muted">Loading the playground...</p>}><Playground initialTab="skin" /></Suspense>
      <p>Full tool: <A to="/playground">Component Playground</A>.</p>
    </>
  );
}
