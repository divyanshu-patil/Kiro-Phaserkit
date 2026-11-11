import { useState } from 'react';
import { countCodeLines } from '../lib/extract.js';
import { src } from '../sources.js';
import { Callout, Code, H2, Tabs } from '../ui/kit.js';
import { LiveDemo } from '../ui/Demo.js';

interface Side { label: string; file: string; load: () => Promise<Record<string, unknown>>; pick?: string }
interface Case { id: string; title: string; blurb: string; trad: Side[]; pk: Side[]; handled: string[] }

const T = (n: string, label = 'Plain Phaser'): Side => ({ label, file: `snippets/compare/${n}.ts`, load: () => import(`../snippets/compare/${n}.ts`) });
const cases: Case[] = [
  { id: 'barrel', title: 'Explosive barrel', blurb: 'Click the barrel: blast radius, falloff, breakable vs. pushable bodies, camera shake.',
    trad: [{ ...T('barrel.traditional') }], pk: [{ ...T('barrel.phaserkit', 'PhaserKit') }],
    handled: ['events: exploded, ignited, plus a chain reaction to other barrels', 'overlaps: blast uses the runtime body list and tags (breakable, explosive, enemy)', 'skin: sprite from the kit sheet', 'cleanup: rt.destroy() on shutdown'] },
  { id: 'plate', title: 'Pressure plate + door', blurb: 'Drop crates on the plate; the door follows the channel.',
    trad: [T('plate-door.traditional')], pk: [T('plate-door.phaserkit', 'PhaserKit')],
    handled: ['channels: shared power state reset and settled each frame', 'overlaps: weight/tag detection, no polling code', 'animation: plate and door states from the skin', 'events: plate_pressed, door_opened'] },
  { id: 'spring', title: 'Spring / launch pad', blurb: 'Drop a crate on the spring.',
    trad: [T('spring.traditional')], pk: [T('spring.phaserkit', 'PhaserKit')],
    handled: ['overlaps: "only when falling" guard', 'animation: launch squash from the skin', 'events: launched', 'properties: power and dir are data'] },
  { id: 'conveyor', title: 'Conveyor', blurb: 'Drop crates on the belt. Direction and speed are properties.',
    trad: [T('conveyor.traditional')], pk: [T('conveyor.phaserkit', 'PhaserKit')],
    handled: ['surfaces: belt velocity merged with ice/water per frame', 'animation: belt run animation', 'properties: dir, speed (live-editable in the playground)'] },
  { id: 'custom', title: 'Custom component', blurb: 'A crystal that powers a plate within a radius. Click to move it.',
    trad: [T('custom.traditional')], pk: [T('custom.phaserkit', 'PhaserKit')],
    handled: ['registration: one plugin, validated params, adapter coverage check', 'channels: reuses plate/door', 'the same plugin also runs in the grid (playground section 7)'] },
  { id: 'reuse', title: 'Reuse across genres', blurb: 'A spring in a platformer and in a grid. Traditional Phaser needs two separate implementations.',
    trad: [T('spring.traditional', 'Platformer (plain)'), T('reuse.grid.traditional', 'Grid (plain)')],
    pk: [{ label: 'Platformer', file: 'snippets/compare/reuse.phaserkit.ts', load: () => import('../snippets/compare/reuse.phaserkit.js'), pick: 'platformerScene' }, { label: 'Grid', file: 'snippets/compare/reuse.phaserkit.ts', load: () => import('../snippets/compare/reuse.phaserkit.js'), pick: 'gridScene' }],
    handled: ['one ComponentDef, interpreted by two adapters', 'the grid half is deterministic (resolveTurn) and replayable; the plain grid version is ad hoc tweens', 'skin: the same sprite in both genres'] },
];

const lines = (sides: Side[], uniq = true) => [...new Set(sides.map((s) => s.file))].map((f) => countCodeLines(src(f))).reduce((a, b) => a + b, 0) / (uniq ? 1 : 1);

function SidePanel({ title, sides }: { title: string; sides: Side[] }) {
  const tabs = [
    ...sides.map((s, i) => ({ id: `live${i}`, label: sides.length > 1 ? `Live: ${s.label}` : 'Live', content: <LiveDemo load={s.load} pick={s.pick} label={`${title} - ${s.label}`} /> })),
    ...[...new Map(sides.map((s) => [s.file, s])).values()].map((s, i) => ({ id: `code${i}`, label: sides.length > 1 && new Set(sides.map((x) => x.file)).size > 1 ? `Code: ${s.label}` : 'Code', content: <Code code={src(s.file)} file={s.file} /> })),
  ];
  return <div><h3 style={{ margin: '0 0 4px' }}>{title}</h3><Tabs label={`${title} view`} tabs={tabs} /></div>;
}

export default function Compare() {
  const [id, setId] = useState(cases[0].id);
  const c = cases.find((x) => x.id === id)!;
  const a = lines(c.trad), b = lines(c.pk);
  return (
    <>
      <h1>Traditional Phaser vs PhaserKit</h1>
      <p className="lead">Each case has a working plain-Phaser implementation and a PhaserKit one. Both are real files, typechecked and running live below. The goal is to show what you stop writing, not to claim a speed-up.</p>
      <Tabs label="Case" initial={id} onChange={setId} tabs={cases.map((x) => ({ id: x.id, label: x.title, content: null }))} />
      <H2 id="case">{c.title}</H2>
      <p>{c.blurb}</p>
      <div className="loc" aria-label="Lines of code">
        <div><b>{a}</b><br /><span className="muted">lines, plain Phaser</span></div>
        <div><b>{b}</b><br /><span className="muted">lines, PhaserKit</span></div>
      </div>
      <p className="muted">Counted by <code>countCodeLines</code>: non-blank, non-comment lines of the displayed files. They include the scene boilerplate and the floor, so they are small-example numbers; the plain versions draw rectangles while PhaserKit also gives you skinned sprites, animations and events, so the two are not feature-equal. No time or percentage claims are made.</p>
      <div className="compare" key={c.id}>
        <SidePanel title="Traditional Phaser" sides={c.trad} />
        <SidePanel title="With PhaserKit" sides={c.pk} />
      </div>
      <H2 id="handled">What PhaserKit handles in this case</H2>
      <ul>{c.handled.map((h) => <li key={h}>{h}</li>)}</ul>
      <H2 id="always">What it handles in general</H2>
      <div className="table-wrap"><table><thead><tr><th>Concern</th><th>Plain Phaser</th><th>PhaserKit</th></tr></thead><tbody>
        <tr><td>Events</td><td>ad hoc callbacks per mechanic</td><td>named events from <code>rt.on</code> / <code>resolveTurn</code>, same names everywhere</td></tr>
        <tr><td>Overlaps</td><td>colliders and polling per pair</td><td>behavior <code>onOverlap</code>, spatial hash in the runtime</td></tr>
        <tr><td>Channels</td><td>shared variables you invent</td><td><code>channel</code> property, power settled per frame/turn</td></tr>
        <tr><td>Skin</td><td>texture keys in every scene</td><td>logical asset ids, overridable per component</td></tr>
        <tr><td>Animation</td><td>manual anims and tweens</td><td>skin animation/state tables, driven by events</td></tr>
        <tr><td>Audio mapping</td><td>play() calls inside logic</td><td><code>AudioMap</code>: event to sound, outside logic</td></tr>
        <tr><td>Cleanup</td><td>remove colliders, timers, listeners</td><td><code>rt.destroy()</code>, automatic on scene shutdown</td></tr>
      </tbody></table></div>
      <Callout kind="note">Plain Phaser also cleans up GameObjects and colliders you add to a scene when it shuts down. The difference is the per-mechanic code you maintain, not the engine's lifecycle.</Callout>
    </>
  );
}
