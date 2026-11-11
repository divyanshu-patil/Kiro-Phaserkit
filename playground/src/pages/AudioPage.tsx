import { useState } from 'react';
import { defaultAudioMap, defaultSounds } from 'phaserkit/audio';
import { Callout, Code, H2 } from '../ui/kit.js';
import { src } from '../sources.js';

export default function AudioPage() {
  const [filter, setFilter] = useState('');
  const entries = Object.entries(defaultAudioMap).filter(([k, v]) => `${k} ${v}`.includes(filter));
  return (
    <>
      <h1>Audio</h1>
      <p className="lead">Components emit events; a pure controller maps them to sounds. The Web Audio player is a separate subpath, so core stays DOM-free.</p>
      <H2 id="model">Model</H2>
      <ul><li><code>SoundSpec</code>: id, bus (sfx/music), source (<code>{'{ file }'}</code> for the bundled Kenney <code>.ogg</code>, or <code>{'{ synth }'}</code> for a procedural recipe), volume, cooldown, variants.</li><li><code>AudioMap</code>: <code>event</code> or <code>event:componentId</code> to a sound id (first match wins).</li><li><code>createAudioController</code>: master/music/sfx volume, mute, persisted prefs through injected storage, per-sound cooldown, music crossfade, <code>dispose</code>.</li></ul>
      <Code code={src('snippets/audio-setup.ts')} file="snippets/audio-setup.ts" note="typechecked; the previews on this site run with audio off" />
      <H2 id="defaults">Default sounds and map</H2>
      <p>{defaultSounds.length} sounds ship ({defaultSounds.filter((s) => s.bus === 'music').length} music tracks). The default event map, read from <code>defaultAudioMap</code>:</p>
      <label htmlFor="af" className="muted">Filter</label> <input id="af" className="search-in" style={{ maxWidth: 260 }} value={filter} onChange={(e) => setFilter(e.target.value)} />
      <div className="table-wrap"><table><thead><tr><th>Event</th><th>Sound</th></tr></thead><tbody>{entries.map(([k, v]) => <tr key={k}><td><code>{k}</code></td><td><code>{String(v)}</code></td></tr>)}</tbody></table></div>
      <Callout>The playground previews run with audio disabled; the two games bind these maps themselves.</Callout>
    </>
  );
}
