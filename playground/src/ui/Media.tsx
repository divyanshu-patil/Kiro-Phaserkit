// Media slots: real captured clips from public/media (see media/manifest.json). Missing files fall back to text.
import { useEffect, useState } from 'react';

export interface MediaItem { id: string; title: string; caption: string; source: string; webm?: string; mp4?: string; gif?: string; poster?: string }
let cache: Promise<MediaItem[]> | undefined;
const loadManifest = () => (cache ??= fetch('media/manifest.json').then((r) => (r.ok ? r.json() : { items: [] })).then((j: { items?: MediaItem[] }) => j.items ?? []).catch(() => []));

export function MediaSlot({ id, fallback }: { id: string; fallback: string }) {
  const [item, setItem] = useState<MediaItem | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  useEffect(() => { loadManifest().then((items) => setItem(items.find((i) => i.id === id) ?? null)); }, [id]);
  const ok = item && (item.webm || item.gif) && !failed;
  return (
    <figure data-media={id}>
      {ok ? (item.webm ? (
        <video muted loop playsInline autoPlay preload="metadata" poster={item.poster} onError={() => setFailed(true)} aria-label={item.title}><source src={item.webm} type="video/webm" />{item.mp4 && <source src={item.mp4} type="video/mp4" />}</video>
      ) : <img src={item.gif} alt={item.title} loading="lazy" onError={() => setFailed(true)} />) : <div className="demo-msg" style={{ position: 'static', minHeight: 120, background: 'var(--bg-soft)', color: 'var(--muted)' }}>{item === undefined ? 'Loading media...' : fallback}</div>}
      <figcaption>{item ? `${item.title}: ${item.caption}` : id}</figcaption>
    </figure>
  );
}
