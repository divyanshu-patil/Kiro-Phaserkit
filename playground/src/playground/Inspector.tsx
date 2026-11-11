import { useState } from 'react';
import type { BehaviorDef, ComponentDef, ComponentRegistry, PropSpec } from 'phaserkit/components';
import { textureFrames, type SkinTexture } from 'phaserkit/skin';
import { inspectableParams, unusedProps, type BehaviorEdits, type ParamOverrides } from '../lib/configure.js';
import { type SkinChoice, type SkinState } from '../lib/skin.js';
import { Sprite } from '../ui/Sprite.js';

type Adapter = 'grid' | 'platformer';

function Field({ label, spec, value, onChange, disabled, hint }: { label: string; spec: { type: string; values?: string[]; min?: number; max?: number }; value: unknown; onChange(v: unknown): void; disabled?: boolean; hint?: string }) {
  const id = `f-${label}-${hint ?? ''}`.replace(/\W+/g, '-');
  let control;
  if (spec.values) control = <select id={id} value={String(value)} disabled={disabled} onChange={(e) => onChange(e.target.value)}>{spec.values.map((v) => <option key={v}>{v}</option>)}</select>;
  else if (spec.type === 'number') control = <span className="range"><input id={id} type="range" min={spec.min ?? 0} max={spec.max ?? 10} step={(spec.max ?? 10) <= 1 ? 0.05 : 1} value={Number(value)} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} /><output htmlFor={id}>{String(value)}</output></span>;
  else if (spec.type === 'boolean') control = <input id={id} type="checkbox" checked={!!value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />;
  else if (spec.type === 'string[]') control = <input id={id} type="text" value={Array.isArray(value) ? value.join(',') : ''} disabled={disabled} onChange={(e) => onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean))} />;
  else control = <input id={id} type="text" value={String(value ?? '')} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  return <div className="field"><label htmlFor={id}>{label}</label>{control}{hint && <small>{hint}</small>}</div>;
}

interface Props {
  def: ComponentDef; registry: ComponentRegistry; base: ComponentRegistry; adapter: Adapter;
  instanceProps: Record<string, unknown>; setProp(name: string, v: unknown): void;
  overrides: ParamOverrides; setParam(comp: string, behavior: string, name: string, v: unknown): void;
  edits: BehaviorEdits; setEdits(e: BehaviorEdits): void;
  skin: SkinState; setSkin(s: SkinState): void; skinChoice: SkinChoice | undefined;
  registerTurbo(): void; turbo: boolean; errors: string[];
}

export function Inspector(p: Props) {
  const [tab, setTab] = useState<'props' | 'behavior' | 'skin'>('props');
  const tabs = [['props', 'Properties'], ['behavior', 'Behavior'], ['skin', 'Skin']] as const;
  return (
    <div className="inspector">
      <div role="tablist" aria-label="Inspector" className="mini-tabs">
        {tabs.map(([id, l]) => <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}>{l}</button>)}
      </div>
      <h4>{p.def.name} <small>{p.def.id}</small></h4>
      {tab === 'props' && <Props {...p} />}
      {tab === 'behavior' && <Behavior {...p} />}
      {tab === 'skin' && <SkinPanel {...p} />}
    </div>
  );
}

function Props({ def, adapter, instanceProps, setProp }: Props) {
  const entries = Object.entries(def.properties ?? {}) as Array<[string, PropSpec]>;
  if (!entries.length) return <p className="muted">{def.name} declares no instance properties. See the Behavior tab for its params.</p>;
  return <>{entries.map(([name, spec]) => {
    const ignored = unusedProps[adapter][def.id]?.includes(name);
    return <Field key={name} label={name} spec={spec} value={instanceProps[name] ?? spec.default} onChange={(v) => setProp(name, v)} disabled={ignored} hint={ignored ? `not read by the ${adapter} handler` : spec.description} />;
  })}<p className="muted">Applied live to every placed {def.name} (no reload).</p></>;
}

function Behavior({ def, registry, base, adapter, overrides, setParam, edits, setEdits, registerTurbo, turbo, errors }: Props) {
  const params = inspectableParams(registry, def.id, adapter, overrides);
  const e = edits[def.id] ?? {};
  const set = (next: BehaviorEdits[string]) => setEdits({ ...edits, [def.id]: next });
  const present = new Set([...def.behaviors.map((b) => b.kind), ...(e.add ?? []).map((b) => b.kind)]);
  const addable = base.behaviors().filter((b: BehaviorDef) => b[adapter] && !present.has(b.kind) && !(b.params ?? []).some((s) => s.required && s.default === undefined));
  const [pick, setPick] = useState('');
  return (
    <>
      <ul className="beh-list">
        {def.behaviors.map((b) => (
          <li key={b.kind}><code>{b.kind}</code>{!registry.behavior(b.kind)?.[adapter] && <small> (no {adapter} handler)</small>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ ...e, remove: [...(e.remove ?? []), b.kind] })}>Remove</button></li>
        ))}
      </ul>
      {(edits[def.id]?.remove?.length || edits[def.id]?.add?.length) ? <button type="button" className="btn btn-sm" onClick={() => { const { [def.id]: _, ...rest } = edits; setEdits(rest); }}>Restore original behaviors</button> : null}
      <div className="field"><label htmlFor="add-beh">Add / swap behavior</label>
        <span className="row"><select id="add-beh" value={pick} onChange={(ev) => setPick(ev.target.value)}><option value="">choose...</option>{addable.map((b) => <option key={b.kind}>{b.kind}</option>)}</select>
          <button type="button" className="btn btn-sm" disabled={!pick} onClick={() => { set({ ...e, add: [...(e.add ?? []), { kind: pick }] }); setPick(''); }}>Add</button></span></div>
      <div className="field"><span>Custom behavior</span>
        <button type="button" className="btn btn-sm" disabled={turbo} onClick={registerTurbo}>{turbo ? "'turbo' registered" : "registry.defineBehavior(turbo)"}</button>
        <small>{turbo ? "Now add 'turbo' to a conveyor or crate above and watch it accelerate things." : 'Registers a tiny behavior with a grid and a platformer handler.'}</small></div>
      <h5>Params</h5>
      {params.length ? params.map(({ behavior, spec, value }) => (
        <Field key={`${behavior}.${spec.name}`} label={`${behavior}.${spec.name}`} hint={`reloads the preview`} spec={spec} value={value} onChange={(v) => setParam(def.id, behavior, spec.name, v)} />
      )) : <p className="muted">No editable params for the {adapter} handlers of this component.</p>}
      {errors.length > 0 && <div className="callout callout-warn" role="alert">{errors.map((er) => <div key={er}>{er}</div>)}</div>}
    </>
  );
}

const SHEETS: SkinTexture[] = ['kit-dungeon', 'kit-platformer', 'kit-elements', 'kit-chars'];
const FRAME_COUNT: Record<SkinTexture, number> = { 'kit-dungeon': 132, 'kit-platformer': 180, 'kit-elements': 65, 'kit-chars': 27, 'kit-bg': 24 };

function SkinPanel({ def, skin, setSkin, skinChoice }: Props) {
  const c = skinChoice ?? {};
  const [sheet, setSheet] = useState<SkinTexture>(c.texture ?? 'kit-dungeon');
  const update = (next: SkinChoice) => {
    const overrides = { ...skin.overrides };
    if (Object.keys(next).length) overrides[def.id] = next; else delete overrides[def.id];
    setSkin({ ...skin, overrides });
  };
  return (
    <>
      <div className="row"><button type="button" className="btn btn-sm" aria-pressed={!skinChoice} onClick={() => update({})}>Default skin</button>
        <button type="button" className="btn btn-sm" onClick={() => update({ ...c, tint: 0xffc86b })}>Tint</button></div>
      <div className="field"><label htmlFor="sheet">Sheet</label><select id="sheet" value={sheet} onChange={(e) => setSheet(e.target.value as SkinTexture)}>{SHEETS.map((s) => <option key={s}>{s}</option>)}</select></div>
      <div className="frames" role="listbox" aria-label={`Frames of ${sheet}`}>
        {Array.from({ length: FRAME_COUNT[sheet] }, (_, i) => (
          <button key={i} type="button" role="option" aria-selected={c.texture === sheet && c.frame === i} aria-label={`${sheet} frame ${i}`} className={c.texture === sheet && c.frame === i ? 'on' : ''}
            onClick={() => update({ ...c, texture: sheet, frame: i })}><Sprite texture={sheet} frame={i} size={32} label={`${sheet} frame ${i}`} /></button>
        ))}
      </div>
      <small className="muted">{textureFrames[sheet].frameWidth}px frames from the real {sheet} sheet.</small>
      <div className="field"><label htmlFor="tint">Tint</label><input id="tint" type="color" value={`#${(c.tint ?? 0xffffff).toString(16).padStart(6, '0')}`} onChange={(e) => update({ ...c, tint: parseInt(e.target.value.slice(1), 16) })} /></div>
      <div className="field"><label htmlFor="scale">Scale</label><span className="range"><input id="scale" type="range" min={0.5} max={2} step={0.1} value={c.scale ?? 1} onChange={(e) => update({ ...c, scale: Number(e.target.value) })} /><output htmlFor="scale">{c.scale ?? 1}</output></span></div>
    </>
  );
}
