import { lazy, Suspense } from 'react';
import { A, Callout, H2 } from '../ui/kit.js';

const Playground = lazy(() => import('../playground/Playground.js').then((m) => ({ default: m.Playground })));

export default function PlaygroundPage() {
  return (
    <>
      <h1>Component Playground</h1>
      <p className="lead">Real components, real runtimes. Paint a 16x10 scene once; a Phaser Arcade platformer (<code>createPlatformerRuntime</code>) and a turn-based grid (<code>createGridView</code> + <code>resolveTurn</code>) both build from it. Inspect and customize anything, then copy the generated code.</p>
      <Callout kind="note">Nothing here is mocked: triggers call the real behaviors, edits rebuild a real registry, and the code panel is generated from the same state the previews use. Want the guided tour of customization? See <A to="/customize">Customize everything</A>.</Callout>
      <H2 id="tool">Playground</H2>
      <Suspense fallback={<p className="muted">Loading the playground...</p>}><Playground /></Suspense>
    </>
  );
}
