import { useState } from 'react';
import { chargedCrystalPlugin, createDefaultComponentRegistry, type ComponentRegistry } from 'phaserkit/components';
import { A, Callout, Code, H2 } from '../ui/kit.js';
import { kitSources } from '../sources.js';
import { LiveDemo } from '../ui/Demo.js';
import { src } from '../sources.js';

export default function CustomComponent() {
  const [reg, setReg] = useState<ComponentRegistry | null>(null);
  const [used, setUsed] = useState(false);
  return (
    <>
      <h1>Custom component guide: Charged Crystal</h1>
      <p className="lead">The Charged Crystal ships in the repository as the reference custom component. It is defined and registered with the public plugin API only; the code below is the real file, shown verbatim.</p>
      <H2 id="source">The real source</H2>
      <Code code={kitSources.chargedCrystalSrc} file="packages/phaserkit/src/components/catalog/charged-crystal.ts" />
      <H2 id="walkthrough">Walkthrough</H2>
      <ol>
        <li><b>Describe it as data.</b> <code>chargedCrystal</code> is a <code>ComponentDef</code> with tags <code>crystal</code>, <code>charged</code>, two behaviors and properties <code>polarity</code> and <code>radius</code>.</li>
        <li><b>Write the grid half.</b> <code>charge-field</code> runs in the <code>fields</code> phase and powers plates/receivers in range (derived state, no movement); <code>charge-force</code> runs in <code>forces</code> and moves metal objects one cell per turn.</li>
        <li><b>Write the platformer half.</b> <code>charge-field.platformer.update</code> is a continuous field: enemies in range are stunned, plates are powered, metal bodies are pulled or pushed.</li>
        <li><b>Bundle and register.</b> <code>chargedCrystalPlugin</code> = behaviors + component; <code>registry.use(chargedCrystalPlugin)</code>.</li>
      </ol>
      <H2 id="live">Live registration</H2>
      <p>Press the buttons to run the real calls against a registry.</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => { setReg(createDefaultComponentRegistry({ crystal: false })); setUsed(false); }}>createDefaultComponentRegistry({'{ crystal: false }'})</button>
        <button type="button" className="btn" disabled={!reg || used} onClick={() => { reg?.use(chargedCrystalPlugin); setUsed(true); }}>registry.use(chargedCrystalPlugin)</button>
      </div>
      <p className="muted" aria-live="polite">{!reg ? 'No registry yet.' : `charged-crystal registered: ${!!reg.get('charged-crystal')}${used && reg.get('charged-crystal') ? `; behaviors: ${reg.require('charged-crystal').behaviors.map((b) => b.kind).join(', ')}; grid support ${reg.supports('charged-crystal', 'grid')}, platformer support ${reg.supports('charged-crystal', 'platformer')}` : ''}`}</p>
      <LiveDemo load={() => import('../snippets/compare/custom.phaserkit.js')} label="Live: charged crystal powering a plate" caption="Click to move the crystal; within its radius the plate powers and the door opens." />
      <Code code={src('snippets/compare/custom.phaserkit.ts')} file="snippets/compare/custom.phaserkit.ts" />
      <Callout>The same plugin runs in the grid: open the <A to="/playground">Playground</A> (section 7) and register it live, then place it in both runtimes.</Callout>
    </>
  );
}
