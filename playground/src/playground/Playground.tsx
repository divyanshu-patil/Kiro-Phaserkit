// The live Component Playground. React owns the controls; two real Phaser previews (platformer Arcade runtime + grid view)
// are driven through typed bridges and rebuilt from one shared layout.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { builtinRules } from 'phaserkit';
import { createGameBridge } from 'phaserkit/bridge';
import { kitThemes, themeIds, type ThemeId } from 'phaserkit/skin';
import { createDefaultComponentRegistry, chargedCrystalPlugin, type ComponentDef } from 'phaserkit/components';
import { useGameEvent, useGameSnapshot } from '@phaserkit/react';
import { reactionRows } from '../lib/catalog.js';
import { createConfiguredRegistry, generateRegistryCode, generateScene, type BehaviorEdits, type ParamOverrides } from '../lib/configure.js';
import { defaultLayout, paint, parseLayout, setInstanceProps, toGridLevel, type Layout } from '../lib/layout.js';
import { generateSkinCode, initialSkin, type SkinState } from '../lib/skin.js';
import { turboBehavior } from '../snippets/custom-behavior.js';
import { LiveDemo } from '../ui/Demo.js';
import { Sprite } from '../ui/Sprite.js';
import { Callout, Tabs } from '../ui/kit.js';
import { Inspector } from './Inspector.js';
import { LiveCode } from './LiveCode.js';
import { Painter } from './Painter.js';
import { PREVIEW, triggers, type Dir, type PreviewCommand, type PreviewEvent, type PreviewSnapshot } from './protocol.js';
import { spriteOf } from '../lib/skin.js';

type Adapter = 'grid' | 'platformer';
type View = 'both' | Adapter;
const loadPreviews = () => import('./previews.js');
const loadPlatformer = () => loadPreviews().then((m) => ({ scene: m.createPlatformerPreview(platBridge) }));
const loadGrid = () => loadPreviews().then((m) => ({ scene: m.createGridPreview(gridBridge) }));
// Module-level bridges: the loaders above must be stable references (LiveDemo re-runs on loader change).
const gridBridge = createGameBridge<PreviewSnapshot, PreviewEvent, PreviewCommand>();
const platBridge = createGameBridge<PreviewSnapshot, PreviewEvent, PreviewCommand>();

export function Playground({ initialTab = 'props' }: { initialTab?: 'props' | 'behavior' | 'skin' }) {
  void initialTab;
  const [base] = useState(() => createDefaultComponentRegistry({ crystal: false }));
  const [rev, setRev] = useState(0);              // bump when the base registry gains plugins/behaviors
  const [crystal, setCrystal] = useState(false);
  const [turbo, setTurbo] = useState(false);
  const [layout, setLayout] = useState<Layout>(defaultLayout);
  const [overrides, setOverrides] = useState<ParamOverrides>({});
  const [edits, setEdits] = useState<BehaviorEdits>({});
  const [skin, setSkin] = useState<SkinState>(initialSkin);
  const [brushId, setBrushId] = useState<string | null>('crate');
  const [view, setView] = useState<View>('both');
  const [theme, setTheme] = useState<ThemeId>('halloween');
  const [log, setLog] = useState<string[]>([]);
  const [layoutText, setLayoutText] = useState('');
  const [layoutError, setLayoutError] = useState('');
  const [structural, setStructural] = useState(0); // layout changes that require rebuilding the previews

  const configured = useMemo(() => createConfiguredRegistry(base, overrides, edits), [base, overrides, edits, rev]);
  const registry = configured.registry;
  const brush: ComponentDef | null = brushId ? registry.get(brushId) ?? null : null;
  const adapterForInspector: Adapter = view === 'grid' ? 'grid' : 'platformer';

  const sendAll = useCallback((cmd: PreviewCommand, which: View = 'both') => {
    if (which !== 'platformer') gridBridge.send(cmd);
    if (which !== 'grid') platBridge.send(cmd);
  }, []);
  const stateRef = useRef({ layout, registry, skin });
  stateRef.current = { layout, registry, skin };
  const sendLoad = useCallback(() => sendAll({ type: 'load', ...stateRef.current }), [sendAll]);
  useEffect(() => { sendLoad(); }, [structural, registry, skin, sendLoad]);
  useEffect(() => { sendAll({ type: 'theme', theme }); }, [theme, structural, sendAll]);
  useGameEvent(gridBridge, 'ready', sendLoad);
  useGameEvent(platBridge, 'ready', sendLoad);
  useGameEvent(gridBridge, 'log', (e) => setLog((l) => [`[grid] ${e.text}`, ...l].slice(0, 40)));
  useGameEvent(platBridge, 'log', (e) => setLog((l) => [`[platformer] ${e.text}`, ...l].slice(0, 40)));
  const gridSnap = useGameSnapshot(gridBridge);
  const platSnap = useGameSnapshot(platBridge);

  const onPaint = (x: number, y: number) => {
    const erase = x < 0 || !brush;
    setLayout((l) => paint(l, erase ? (x < 0 ? -x - 1 : x) : x, y, erase ? null : brush, defaultPropsFor(brush)));
    setStructural((n) => n + 1);
  };
  const defaultPropsFor = (def: ComponentDef | null) => Object.fromEntries(Object.entries(def?.properties ?? {}).filter(([, s]) => s.default !== undefined).map(([k, s]) => [k, s.default]));

  const instanceProps = useMemo(() => layout.objects.find((o) => o.c === brushId)?.props ?? {}, [layout, brushId]);
  const setProp = (name: string, v: unknown) => {
    if (!brushId) return;
    setLayout((l) => setInstanceProps(l, brushId, { [name]: v }));
    sendAll({ type: 'props', comp: brushId, props: { [name]: v } });
  };
  const setParam = (comp: string, behavior: string, name: string, v: unknown) =>
    setOverrides((o) => ({ ...o, [comp]: { ...o[comp], [behavior]: { ...o[comp]?.[behavior], [name]: v } } }));

  const registerCrystal = () => { if (crystal) return; base.use(chargedCrystalPlugin); setCrystal(true); setRev((n) => n + 1); };
  const registerTurbo = () => { if (turbo) return; base.defineBehavior(turboBehavior); setTurbo(true); setRev((n) => n + 1); };
  const placeCrystalDemo = () => {
    const def = registry.get('charged-crystal'); if (!def) return;
    setLayout((l) => paint(l, 10, 8, def, { polarity: 'power', radius: 2 }));
    setBrushId('charged-crystal'); setStructural((n) => n + 1);
  };

  const apply = () => { try { setLayout(parseLayout(JSON.parse(layoutText))); setLayoutError(''); setStructural((n) => n + 1); } catch (e) { setLayoutError((e as Error).message); } };
  const reset = () => { setLayout(defaultLayout()); setOverrides({}); setEdits({}); setSkin(initialSkin()); setStructural((n) => n + 1); };

  const code = { adapter: adapterForInspector, layout, overrides, edits, crystal, turbo };
  const registryCode = generateRegistryCode(code);
  const sceneCode = generateScene(code, registry);
  const skinCode = generateSkinCode(skin, adapterForInspector);
  const levelJson = useMemo(() => JSON.stringify(toGridLevel(layout, registry), null, 2), [layout, registry]);
  const present = new Set(layout.objects.map((o) => o.c));

  const defs = registry.list();
  const terrain = defs.filter((d) => d.kind === 'tile');
  const objects = defs.filter((d) => d.kind === 'object');
  const sel = brush;

  const Pal = ({ d }: { d: ComponentDef }) => {
    const sp = spriteOf(registry, d.id, skin);
    const miss = !registry.supports(d.id, 'grid') ? 'grid' : !registry.supports(d.id, 'platformer') ? 'platformer' : '';
    return (
      <button type="button" className="pal" aria-pressed={brushId === d.id} onClick={() => setBrushId(d.id)} title={miss ? `${d.name} (no ${miss} support: ${d.adapters?.reason})` : d.name}>
        {sp && <Sprite texture={sp.texture} frame={sp.frame} size={28} label="" />}<span>{d.name}</span>{miss && <small>{miss === 'grid' ? 'platformer only' : 'grid only'}</small>}
      </button>
    );
  };

  return (
    <div className="pg">
      <div className="pg-bar" role="toolbar" aria-label="Playground controls">
        <div className="seg" role="group" aria-label="Runtime context">
          {(['both', 'grid', 'platformer'] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{v === 'both' ? 'Both runtimes' : v === 'grid' ? 'Grid' : 'Platformer'}</button>)}
        </div>
        <div className="seg" role="group" aria-label="Theme pack (swaps every sheet instantly)" data-testid="pg-theme">
          {themeIds.map((id) => (
            <button key={id} type="button" aria-pressed={theme === id} title={kitThemes[id].description} onClick={() => setTheme(id)}>
              <span className="seg-swatch" style={{ background: kitThemes[id].swatch }} aria-hidden="true" />{kitThemes[id].label}
            </button>
          ))}
        </div>
        <button type="button" className="btn" onClick={() => setStructural((n) => n + 1)}>Reset previews</button>
        <button type="button" className="btn btn-ghost" onClick={reset}>Reset everything</button>
        <span className="muted" aria-live="polite">grid: {gridSnap ? `${gridSnap.status}, turn ${gridSnap.turn ?? 0}` : 'starting'} | platformer: {platSnap ? `${platSnap.objects} bodies` : 'starting'}</span>
      </div>

      <div className="pg-grid">
        <div className="pg-left">
        <section aria-label="Painter" className="pg-col">
          <h3>1. Paint the shared scene</h3>
          <div className="pal-list" role="group" aria-label="Terrain">{terrain.map((d) => <Pal key={d.id} d={d} />)}</div>
          <div className="pal-list" role="group" aria-label="Objects">{objects.map((d) => <Pal key={d.id} d={d} />)}
            <button type="button" className="pal" aria-pressed={brushId === null} onClick={() => setBrushId(null)}>Erase</button></div>
          <Painter layout={layout} registry={registry} skin={skin} brush={brush} onPaint={onPaint} />
          <p className="muted">Click or drag to paint. The same 16x10 layout builds both previews. The hero starts left, the exit is right.</p>
          <details><summary>Import / export layout JSON</summary>
            <textarea aria-label="Layout JSON" rows={6} value={layoutText || JSON.stringify(layout)} onChange={(e) => setLayoutText(e.target.value)} onFocus={() => !layoutText && setLayoutText(JSON.stringify(layout, null, 1))} />
            <button type="button" className="btn btn-sm" onClick={apply}>Apply</button> {layoutError && <span role="alert" className="err">{layoutError}</span>}
          </details>
        </section>
        <section aria-label="Inspector" className="pg-col">
          <h3>4. Inspect and customize</h3>
          {sel ? <Inspector def={sel} registry={registry} base={base} adapter={adapterForInspector} instanceProps={instanceProps} setProp={setProp}
            overrides={overrides} setParam={setParam} edits={edits} setEdits={setEdits} skin={skin} setSkin={setSkin} skinChoice={skin.overrides[sel.id]}
            registerTurbo={registerTurbo} turbo={turbo} errors={configured.errors} /> : <p className="muted">Select a component in the palette to inspect it.</p>}
        </section>
        </div>

        <section aria-label="Previews" className="pg-prev">
          <h3>2. Same components, two runtimes</h3>
          <div className={`prev-row ${view === 'both' ? 'two' : ''}`}>
            {view !== 'platformer' && <LiveDemo load={loadGrid} width={PREVIEW.width} height={PREVIEW.height} label="Grid preview (createGridView + resolveTurn)" bridge={gridBridge} eager
              caption={<span><b>Grid</b>: arrows move one turn, Space waits. <span className="dpad">{(['U', 'L', 'D', 'R'] as Dir[]).map((d) => <button key={d} type="button" className="btn btn-sm" aria-label={`Move ${d}`} onClick={() => gridBridge.send({ type: 'move', dir: d })}>{d}</button>)}<button type="button" className="btn btn-sm" onClick={() => gridBridge.send({ type: 'wait' })}>Wait</button></span></span>} />}
            {view !== 'grid' && <LiveDemo load={loadPlatformer} width={PREVIEW.width} height={PREVIEW.height} label="Platformer preview (createPlatformerRuntime, Arcade)" bridge={platBridge} eager
              caption={<span><b>Platformer</b>: arrow keys move and jump (click the canvas first).</span>} />}
          </div>
          <h3>3. Triggers</h3>
          <div className="triggers">
            {triggers.map((t) => {
              const here = present.has(t.comp);
              const supported = t.adapters.includes(adapterForInspector) || view === 'both';
              return <button key={t.id} type="button" className="btn" disabled={!here || !supported} title={here ? t.hint : `place a ${t.comp} first`} onClick={() => sendAll({ type: 'trigger', id: t.id }, t.adapters.length === 1 ? t.adapters[0] : view)}>{t.label}</button>;
            })}
          </div>
          <details className="log" open><summary>Event log ({log.length})</summary><ol aria-live="off">{log.map((l, i) => <li key={`${i}-${l}`}>{l}</li>)}</ol></details>
        </section>

      </div>

      <h3>5. Generated code</h3>
      <Tabs label="Generated code" tabs={[
        { id: 'scene', label: `Scene (${adapterForInspector})`, content: <><LiveCode file="registry.ts" code={registryCode} /><LiveCode file={`scene.ts (${adapterForInspector})`} code={sceneCode} /></> },
        { id: 'skin', label: 'Skin overrides', content: <LiveCode file="skin.ts" code={skinCode} /> },
        { id: 'json', label: 'Grid level JSON', content: <LiveCode file="level.json" lang="json" code={levelJson} /> },
      ]} />

      <h3>6. Interaction rules</h3>
      <RuleTable registry={registry} />

      <h3>7. Register a custom component live</h3>
      <ol className="steps">
        <li><b>Before.</b> The playground registry starts without the crystal: <code>registry.get('charged-crystal')</code> is <code>{String(!!registry.get('charged-crystal'))}</code>.</li>
        <li><b>Register.</b> <button type="button" className="btn btn-sm" disabled={crystal} onClick={registerCrystal}>registry.use(chargedCrystalPlugin)</button> {crystal && <span className="ok">registered: the palette now lists Charged Crystal</span>}</li>
        <li><b>Place it.</b> <button type="button" className="btn btn-sm" disabled={!crystal} onClick={placeCrystalDemo}>Place crystal next to the plate</button> It sits 2 cells from the plate, inside its radius.</li>
        <li><b>Charge it.</b> Use the "Power mode" trigger: the plate powers up, the door opens in both runtimes. Try "Attract metal" too.</li>
      </ol>
      <Callout kind="note">Parameter, behavior and skin edits rebuild a fresh registry (public API only: <code>defineBehavior</code> + <code>registerComponent</code>) and reload both previews. Property edits apply live.</Callout>
    </div>
  );
}

function RuleTable({ registry }: { registry: ReturnType<typeof createDefaultComponentRegistry> }) {
  const rows = reactionRows(registry);
  return (
    <div className="table-wrap"><table>
      <caption>Component reactions (from <code>reacts</code> behaviors in the registry) and block-level rules (<code>builtinRules</code>)</caption>
      <thead><tr><th>Source</th><th>Condition</th><th>Effect</th></tr></thead>
      <tbody>
        {rows.map((r) => <tr key={`${r.component}-${r.adjacentTag}-${r.effect}`}><td><code>{r.component}</code></td><td>adjacent to tag <code>{r.adjacentTag}</code></td><td>{r.effect}</td></tr>)}
        {builtinRules.map((r) => <tr key={r.id}><td><code>{r.id}</code> (block rule)</td><td><code>{r.trigger}</code> next to <code>{r.target}</code></td><td>becomes <code>{r.result}</code></td></tr>)}
      </tbody>
    </table></div>
  );
}
