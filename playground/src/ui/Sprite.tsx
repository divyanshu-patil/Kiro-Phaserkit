// Draws one frame of a real kit sprite sheet (the same sheets and skin tables the runtimes use) onto a canvas.
import { useEffect, useRef } from 'react';
import { defaultTextureUrls, textureFrames, type SkinTexture } from 'phaserkit/skin';

const sheets = new Map<SkinTexture, Promise<HTMLImageElement>>();
export function loadSheet(texture: SkinTexture): Promise<HTMLImageElement> {
  let p = sheets.get(texture);
  if (!p) {
    p = new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = defaultTextureUrls[texture]; });
    sheets.set(texture, p);
  }
  return p;
}

export function drawFrame(ctx: CanvasRenderingContext2D, img: HTMLImageElement, texture: SkinTexture, frame: number, dx: number, dy: number, size: number) {
  const { frameWidth: fw, frameHeight: fh } = textureFrames[texture];
  const cols = Math.max(1, Math.floor(img.naturalWidth / fw));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, (frame % cols) * fw, Math.floor(frame / cols) * fh, fw, fh, dx, dy, size, size);
}

export function Sprite({ texture, frame, size = 48, label }: { texture: SkinTexture; frame: number; size?: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let live = true;
    loadSheet(texture).then((img) => {
      const c = ref.current; const ctx = c?.getContext('2d');
      if (!live || !c || !ctx) return;
      ctx.clearRect(0, 0, c.width, c.height);
      drawFrame(ctx, img, texture, frame, 0, 0, size);
    }).catch(() => { /* sheet missing: canvas stays empty */ });
    return () => { live = false; };
  }, [texture, frame, size]);
  return <canvas ref={ref} width={size} height={size} role="img" aria-label={label} className="sprite" />;
}
