import { A, Callout, Code, H2 } from '../ui/kit.js';
import { LiveDemo } from '../ui/Demo.js';
import { src } from '../sources.js';

export default function QuickStart() {
  return (
    <>
      <h1>Quick start</h1>
      <p className="lead">From an empty Phaser 4 project to a working component in about 15 lines. Every snippet on this page is a real file that is typechecked.</p>
      <H2 id="prerequisites">Prerequisites</H2>
      <ul><li>Node 20+ and pnpm (this repo uses pnpm 12 workspaces).</li><li>A Phaser 4 game with Arcade physics enabled (<code>physics: {'{ default: \'arcade\' }'}</code>) for the platformer runtime.</li><li>A bundler that compiles TypeScript sources (Vite). <code>phaserkit</code> currently exports its <code>.ts</code> sources directly.</li></ul>
      <H2 id="boot">1. Boot Phaser</H2>
      <Code code={src('tutorials/1/main.ts')} file="main.ts" />
      <H2 id="scene">2. Add a component</H2>
      <p><code>preloadDefaultAssets</code> queues the kit's Kenney sheets, <code>createPlatformerRuntime</code> adds no scene class and no hidden loop (here <code>autoUpdate</code> hooks the scene's update event), and <code>rt.add</code> returns a handle with the real Arcade sprite.</p>
      <Code code={src('tutorials/2/scene.ts')} file="scene.ts" />
      <LiveDemo load={() => import('../tutorials/2/scene.js')} label="Live: first component" caption="Click to add crates." />
      <H2 id="next">3. Next steps</H2>
      <Callout>Read <A to="/tutorials/3">Register and configure</A> to change a component, <A to="/tutorials/4">Interaction between components</A> for plates and doors, and try everything in the <A to="/playground">Playground</A>.</Callout>
    </>
  );
}
