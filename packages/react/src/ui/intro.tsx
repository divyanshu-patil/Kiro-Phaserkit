// Object intro cards and the object guide (React only). Content comes from `phaserkit/intros`; sprites are drawn from the
// real kit sheets for the active theme. Spec: .kiro/specs/13-object-intros.
import * as React from 'react';
import type { IntroDef } from 'phaserkit/intros';
import { defaultSkin, defaultTextureUrls, textureFrames, themeTextureUrls, type SkinTexture, type ThemeId } from 'phaserkit/skin';
import { Button, Modal, Panel, useAutoFocus } from './components.js';

const prefersReducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Seen intro ids, persisted under `storageKey` (guarded localStorage). */
export function useSeenIntros(storageKey: string): [ReadonlySet<string>, (ids: readonly string[]) => void] {
  const [seen, setSeen] = React.useState<ReadonlySet<string>>(() => {
    try { const v = JSON.parse(globalThis.localStorage?.getItem(storageKey) ?? '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); }
  });
  const mark = React.useCallback((ids: readonly string[]) => setSeen((s) => {
    const next = new Set([...s, ...ids]);
    try { globalThis.localStorage?.setItem(storageKey, JSON.stringify([...next])); } catch { /* storage blocked */ }
    return next;
  }), [storageKey]);
  return [seen, mark];
}

/** Resolve an intro to sheet + frames (explicit sprite, or the default skin's grid entry for `asset`). */
function spriteOf(intro: IntroDef): { texture: SkinTexture; frames: number[]; fps: number } | undefined {
  if (intro.sprite) return { texture: intro.sprite.texture as SkinTexture, frames: intro.sprite.frames ?? [intro.sprite.frame], fps: intro.sprite.fps ?? 4 };
  const e = intro.asset ? defaultSkin.grid[intro.asset] : undefined;
  if (!e) return undefined;
  const anim = Object.values(e.anims ?? {})[0];
  return { texture: e.texture, frames: anim?.frames ?? [e.frame], fps: anim?.fps ?? 4 };
}

/** The real kit sprite on a pixelated canvas, cycling its animation frames unless motion is reduced. */
export function IntroSprite({ intro, theme = 'default', size = 96, animate = true }: { intro: IntroDef; theme?: ThemeId; size?: number; animate?: boolean }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const sp = spriteOf(intro);
  React.useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext?.('2d');
    if (!sp || !canvas || !ctx || typeof Image === 'undefined') return undefined;
    const { frameWidth: fw, frameHeight: fh } = textureFrames[sp.texture];
    const url = theme === 'default' ? defaultTextureUrls[sp.texture] : themeTextureUrls[theme][sp.texture];
    const img = new Image();
    let i = 0, timer: ReturnType<typeof setInterval> | undefined, alive = true;
    const draw = () => {
      const f = sp.frames[i % sp.frames.length]!, cols = Math.max(1, Math.floor(img.width / fw));
      ctx.clearRect(0, 0, fw, fh); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh, 0, 0, fw, fh);
    };
    img.onload = () => {
      if (!alive) return;
      draw();
      if (animate && sp.frames.length > 1 && !prefersReducedMotion()) timer = setInterval(() => { i++; draw(); }, 1000 / Math.max(1, sp.fps));
    };
    img.src = url;
    return () => { alive = false; if (timer) clearInterval(timer); };
  }, [sp?.texture, sp?.frames.join(','), sp?.fps, theme, animate]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!sp) return null;
  const f = textureFrames[sp.texture];
  return <canvas ref={ref} className="pk-intro-sprite" width={f.frameWidth} height={f.frameHeight} style={{ width: size, height: size * (f.frameHeight / f.frameWidth) }} aria-hidden="true" />;
}

/** One intro step: sprite demo + what / does / how / watch out. Enter = next, Escape = skip the rest. */
export function IntroCard({ intro, step = 1, total = 1, theme, onNext, onSkip }: { intro: IntroDef; step?: number; total?: number; theme?: ThemeId; onNext: () => void; onSkip?: () => void }) {
  const ref = useAutoFocus<HTMLButtonElement>();
  const last = step >= total;
  return (
    <Modal testId="intro-card" onDismiss={onSkip ?? onNext}>
      <Panel title={`New: ${intro.name}`}>
        <div className={`pk-intro-demo pk-demo-${intro.demo}`}><IntroSprite key={intro.id} intro={intro} theme={theme} /></div>
        <dl className="pk-intro">
          <dt>What it is</dt><dd>{intro.what}</dd>
          <dt>How to use it</dt><dd>{intro.how}</dd>
          {intro.watch && <><dt>Watch out</dt><dd>{intro.watch}</dd></>}
        </dl>
        <div className="pk-actions">
          <Button ref={ref} onClick={onNext}>{last ? 'Got it' : 'Next'}</Button>
          {!last && onSkip && <Button tone="secondary" onClick={onSkip}>Skip intros</Button>}
        </div>
        {total > 1 && <p className="pk-intro-step" aria-live="polite">{step} / {total}</p>}
      </Panel>
    </Modal>
  );
}

/** Every object the player has met; pick one to see its card again. */
export function ObjectGuide({ intros, theme, onClose }: { intros: readonly IntroDef[]; theme?: ThemeId; onClose: () => void }) {
  const [open, setOpen] = React.useState<IntroDef | null>(null);
  const ref = useAutoFocus<HTMLButtonElement>();
  if (open) return <IntroCard intro={open} theme={theme} onNext={() => setOpen(null)} />;
  return (
    <Modal testId="object-guide" onDismiss={onClose}>
      <Panel title="Object Guide" wide>
        {intros.length === 0 ? <p className="pk-intro-empty">Objects you meet will appear here.</p> : (
          <ul className="pk-guide">
            {intros.map((i) => <li key={i.id}><button type="button" className="pk-guide-item" onClick={() => setOpen(i)}><IntroSprite intro={i} theme={theme} size={40} animate={false} /><span>{i.name}</span></button></li>)}
          </ul>
        )}
        <div className="pk-actions"><Button ref={ref} onClick={onClose}>Close</Button></div>
      </Panel>
    </Modal>
  );
}
