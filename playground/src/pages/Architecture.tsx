import { A, Callout, H2, H3 } from '../ui/kit.js';

const box = (x: number, y: number, w: number, h: number, title: string, sub: string[], cls = '') => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} className={cls} />
    <text x={x + 14} y={y + 24} fill="var(--fg)" fontWeight={700} fontSize={14}>{title}</text>
    {sub.map((s, i) => <text key={s} x={x + 14} y={y + 46 + i * 17} fill="var(--muted)" fontSize={12}>{s}</text>)}
  </g>
);

export function LayersDiagram() {
  return (
    <svg viewBox="0 0 720 360" role="img" aria-labelledby="d1t d1d" style={{ width: '100%', height: 'auto' }}>
      <title id="d1t">PhaserKit layers</title><desc id="d1d">React integration on top of the Phaser runtime and adapters, which sit on a pure core.</desc>
      {box(20, 20, 680, 74, 'React integration (optional): @phaserkit/react', ['<PhaserGame>, useGameSnapshot / useGameEvent / useGameCommand, CSS-variable UI kit', 'Owns menus, HUD, overlays. Never owns the game loop.'])}
      {box(20, 118, 330, 100, 'Phaser runtime (Phaser 4)', ['createPlatformerRuntime (Arcade)', 'createGridView (renders GridScene)', 'preloadDefaultAssets, createFx, audio glue'])}
      {box(370, 118, 330, 100, 'Adapters (interpret behaviors)', ['grid: createScene / resolveTurn (pure)', 'platformer: handlers on PlatformerWorld (Phaser-free)', 'one handler set per behavior kind'])}
      {box(20, 242, 680, 100, 'Core (pure TypeScript: no Phaser, no React, no DOM)', ['ComponentDef + ComponentRegistry (defineBehavior, registerComponent, use)', 'interaction rules, level parsing, skin data, audio controller, typed GameBridge'])}
      <g stroke="var(--muted)" strokeWidth={1.5} fill="none"><path d="M185 94v24M535 94v24M185 218v24M535 218v24" /></g>
    </svg>
  );
}

export function FlowDiagram() {
  return (
    <svg viewBox="0 0 720 200" role="img" aria-labelledby="d2t d2d" style={{ width: '100%', height: 'auto' }}>
      <title id="d2t">One definition, two adapters</title><desc id="d2d">A component definition flows into the grid adapter and the platformer runtime.</desc>
      {box(20, 60, 190, 80, 'ComponentDef', ['id, tags, collision', 'behaviors + params', 'properties, events'])}
      {box(300, 14, 200, 70, 'Grid adapter', ['resolveTurn(scene, dir)', 'phases, deterministic'])}
      {box(300, 116, 200, 70, 'Platformer runtime', ['rt.add(id, x, y, props)', 'Arcade bodies, events'])}
      {box(560, 14, 140, 70, 'Skin + audio', ['same sprites', 'event -> sound'])}
      <g stroke="var(--accent)" strokeWidth={1.5} fill="none"><path d="M210 100h40V49h50M250 100v52h50M500 49h60M500 151h20V70h40" /></g>
    </svg>
  );
}

export default function Architecture() {
  return (
    <>
      <h1>Architecture</h1>
      <p className="lead">Three layers with strict dependencies: core is pure, the Phaser runtime depends on core, React depends on both and never drives the loop.</p>
      <H2 id="layers">Layers</H2>
      <LayersDiagram />
      <H3 id="core">Core</H3>
      <p>Framework-agnostic TypeScript: the <code>ComponentDef</code> contract, <code>createComponentRegistry</code>, the interaction engine, skin data (logical asset id to texture/frame/animation), the audio controller and a typed <code>GameBridge</code>. No <code>phaser</code>, <code>react</code> or DOM imports; the repository enforces this in its conventions and tests.</p>
      <H3 id="runtime">Phaser runtime</H3>
      <p><code>createPlatformerRuntime(scene)</code> implements the platformer behavior context with Arcade bodies; <code>createGridView(scene, gridScene)</code> renders and animates a pure <code>GridScene</code>. Both work inside an unmodified scene you own and return real Phaser objects.</p>
      <H3 id="react">React integration</H3>
      <p><code>@phaserkit/react</code> mounts a real <code>Phaser.Game</code> (<code>&lt;PhaserGame&gt;</code>), handles Strict Mode and resizing, and connects React to Phaser through a typed bridge with low-frequency snapshots. See <A to="/react">React integration</A>.</p>
      <H3 id="adapters">Adapters</H3>
      <p>An adapter decides what a behavior means in its genre. See <A to="/adapters/grid">Grid</A> and <A to="/adapters/platformer">Platformer</A>.</p>
      <H2 id="flow">One definition, two interpretations</H2>
      <FlowDiagram />
      <Callout>Components emit events only (<code>exploded</code>, <code>launched</code>, <code>door_opened</code>, ...). Audio and screen shake are mapped per game, so the same component can sound and feel different in each project.</Callout>
    </>
  );
}
