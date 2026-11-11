// Lazy live demo: starts when scrolled into view (or on click when the user prefers reduced motion), loads Phaser and the
// scene module with dynamic imports, and offers Restart. Never mounts Phaser during SSR/tests.
import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PhaserGameHandle, PhaserGameProps } from '@phaserkit/react';
import type { DemoCanvasProps } from './DemoCanvas.js';

const DemoCanvas = lazy(() => import('./DemoCanvas.js'));
type SceneCfg = DemoCanvasProps['scene'];

class Boundary extends Component<{ children: ReactNode }, { err?: Error }> {
  state: { err?: Error } = {};
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() { return this.state.err ? <div className="demo-msg" role="alert">This demo could not start: {this.state.err.message}</div> : this.props.children; }
}

export interface LiveDemoProps {
  /** Dynamic import of a snippet module. */
  load: () => Promise<Record<string, unknown>>;
  /** Export name holding the scene config object (default `scene`). */
  pick?: string;
  label: string;
  width?: number; height?: number; gravity?: number;
  caption?: ReactNode;
  bridge?: PhaserGameProps['bridge'];
  onReady?: (h: PhaserGameHandle) => void;
  /** Used by tests / capture: start immediately. */
  eager?: boolean;
}

export function LiveDemo({ load, pick = 'scene', label, width = 480, height = 288, gravity = 900, caption, bridge, onReady, eager }: LiveDemoProps) {
  const box = useRef<HTMLDivElement>(null);
  const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [started, setStarted] = useState(!!eager);
  const [run, setRun] = useState(0);
  const [scene, setScene] = useState<SceneCfg>();
  const [err, setErr] = useState<Error>();

  useEffect(() => {
    if (started || reduced || !box.current || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setStarted(true); io.disconnect(); } }, { rootMargin: '120px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, [started, reduced]);

  useEffect(() => {
    if (!started) return;
    let live = true;
    setScene(undefined); setErr(undefined);
    load().then((m) => {
      const s = m[pick];
      if (!s) throw new Error(`module has no export '${pick}'`);
      if (live) setScene(() => (typeof s === 'function' ? (s as () => SceneCfg)() : (s as SceneCfg)));
    }).catch((e: Error) => { if (live) setErr(e); });
    return () => { live = false; };
  }, [started, run, load, pick]);

  const style = useMemo(() => ({ aspectRatio: `${width} / ${height}` }), [width, height]);
  return (
    <figure className="demo">
      <div ref={box} className="demo-stage" style={style} role="region" aria-label={label}>
        {!started && <button type="button" className="btn demo-start" onClick={() => setStarted(true)}>Run live demo</button>}
        {err && <div className="demo-msg" role="alert">Could not load demo: {err.message}</div>}
        {scene && (
          <Boundary key={run}>
            <Suspense fallback={<div className="demo-msg">Loading Phaser...</div>}>
              <DemoCanvas scene={scene} width={width} height={height} gravity={gravity} bridge={bridge} onReady={onReady} />
            </Suspense>
          </Boundary>
        )}
        {started && !scene && !err && <div className="demo-msg">Loading demo...</div>}
      </div>
      <figcaption>
        {caption}
        {started && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRun((n) => n + 1)}>Restart</button>}
      </figcaption>
    </figure>
  );
}
