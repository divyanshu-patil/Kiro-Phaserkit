import { A, Code, Ext, H2 } from '../ui/kit.js';
import { LiveDemo } from '../ui/Demo.js';
import { src } from '../sources.js';
import kiro from '../generated/kiro.json';

export default function Home() {
  return (
    <>
      <div className="hero">
        <p className="muted" style={{ margin: 0, fontWeight: 700, letterSpacing: '0.04em' }}>KIRO-PHASERKIT</p>
        <h1>Build Phaser games with reusable, customizable components instead of rewriting the same mechanics for every project.</h1>
        <p className="lead">Kiro-PhaserKit is "drei for Phaser": Phaser stays your engine and your scene; PhaserKit adds ready-made gameplay components (barrels, springs, doors, conveyors, custom crystals) that you place with one line and customize everywhere.</p>
        <div className="cta"><a className="btn btn-primary" href="#/playground">Open the Playground</a><a className="btn" href="#/quick-start">Quick start</a><a className="btn" href="#/compare">Traditional vs PhaserKit</a></div>
      </div>
      <LiveDemo load={() => import('../snippets/hero.js')} label="Live hero demo: PhaserKit components running in a real Phaser scene" caption="Real runtime. Click the barrel. Crates fall onto the spring, the belt and the plate." />
      <Code code={src('snippets/hero.ts')} file="snippets/hero.ts (this exact file runs above)" />

      <H2 id="problem">The problem</H2>
      <p>Every Phaser project re-implements the same small mechanics: an explosive barrel needs a blast radius, falloff, breakables and screen shake; a pressure plate needs overlap polling, a door and a channel; a spring needs an overlap guard and a squash. You write them again for the next game, and again for a different genre where "a spring" means something else (a 3-cell hop in a grid, an upward impulse in a platformer).</p>
      <H2 id="analogy">The drei-for-Phaser analogy</H2>
      <p>three.js gives you a renderer; <Ext href="https://github.com/pmndrs/drei">drei</Ext> gives you ready-made, composable helpers on top. PhaserKit does the same for Phaser: there is no base class, no custom game loop and no config takeover. Every helper takes the ordinary <code>Phaser.Scene</code> you already own and returns real Phaser objects (<code>handle.sprite</code>, <code>handle.body</code>), so you can tween, collide and destroy them with normal Phaser APIs.</p>
      <div className="cards">
        <div className="card"><h3>Define once</h3><p>A component is data (tags, collision, behaviors, properties) plus small handlers per adapter.</p></div>
        <div className="card"><h3>Run anywhere</h3><p>The grid adapter (turn-based, deterministic) and the platformer runtime (Arcade physics) interpret the same definition.</p></div>
        <div className="card"><h3>Customize everything</h3><p>Params, properties, skins, behaviors and whole new components, without touching core. See <A to="/customize">Customize everything</A>.</p></div>
        <div className="card"><h3>No lock-in</h3><p>Use two components and write the rest in plain Phaser. React is optional.</p></div>
      </div>

      <div className="kiro" id="built-with-kiro">
        <h2 style={{ border: 0, margin: 0, padding: 0 }}>Built with Kiro</h2>
        <p>Kiro-PhaserKit (library packages: <code>phaserkit</code>, <code>@phaserkit/react</code>) was built spec-first with <Ext href="https://kiro.dev">Kiro</Ext>: {kiro.specs.length} specs in <code>.kiro/specs</code>, {kiro.steering.length} steering files, {kiro.hooks.length} agent hooks, {kiro.agents.length} custom agents and a local MCP server (<code>packages/mcp-server</code>) that the agents call. The counts above are read from the repository when the site is built.</p>
        <p><A to="/kiro">How Kiro was used</A> lists every spec, steering file, hook and agent, and shows how to connect the PhaserKit MCP server to Kiro.</p>
      </div>

      <H2 id="install">Install</H2>
      <p>The core is on npm as <code>kiro-phaserkit</code>; import from <code>kiro-phaserkit/platformer</code>, <code>kiro-phaserkit/skin</code> and so on. See <A to="/installation">Installation</A>.</p>
      <Code lang="bash" file="terminal" code={'npm install kiro-phaserkit phaser'} />
      <p>Or run the whole repo (games, playground, React package):</p>
      <Code lang="bash" file="terminal" code={'git clone https://github.com/divyanshu-patil/Kiro-Phaserkit.git\ncd Kiro-Phaserkit\npnpm install\npnpm --filter @phaserkit/playground dev'} />
      <H2 id="quickstart">Quickstart</H2>
      <p>One plain scene config, one runtime, one line per component:</p>
      <Code code={src('tutorials/2/scene.ts')} file="tutorials/2/scene.ts" />
      <H2 id="links">Links</H2>
      <ul>
        <li><A to="/components">Component catalog</A> generated from the registry</li>
        <li><A to="/tutorials/1">Nine tutorials</A> with full, typechecked code</li>
        <li><A to="/cross-genre">Cross-genre reuse</A>: Elemental Escape (grid) and Graveyard Dash (platformer) share these definitions</li>
        <li><Ext href="https://github.com/divyanshu-patil/Kiro-Phaserkit">Source repository</Ext></li>
      </ul>
    </>
  );
}
