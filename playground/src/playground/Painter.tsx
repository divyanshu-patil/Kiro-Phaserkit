// The shared scene painter: one canvas, one 16x10 layout. Both previews are built from what is painted here.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { ComponentDef, ComponentRegistry } from 'phaserkit/components';
import { COLS, ROWS, terrainChar, type Layout } from '../lib/layout.js';
import { spriteOf, type SkinState } from '../lib/skin.js';
import { drawFrame, loadSheet } from '../ui/Sprite.js';

const CELL = 32;
interface Props { layout: Layout; registry: ComponentRegistry; skin: SkinState; brush: ComponentDef | null; onPaint(x: number, y: number): void }

export function Painter({ layout, registry, skin, brush, onPaint }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const [focus, setFocus] = useState(false);
  const down = useRef(false);

  useEffect(() => {
    const c = ref.current; const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    let live = true;
    (async () => {
      const draw: Array<() => void> = [];
      const place = async (id: string, x: number, y: number) => {
        const sp = spriteOf(registry, id, skin);
        if (!sp) return;
        const img = await loadSheet(sp.texture);
        draw.push(() => { drawFrame(ctx, img, sp.texture, sp.frame, x * CELL, y * CELL, CELL); if (sp.tint) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `#${sp.tint.toString(16).padStart(6, '0')}`; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); ctx.globalCompositeOperation = 'source-over'; } });
      };
      const heroImg = await loadSheet('kit-dungeon'); const exitImg = await loadSheet('kit-elements');
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const ch = layout.tiles[y][x]; const id = Object.entries(terrainChar).find(([, v]) => v === ch)?.[0];
        if (id && id !== 'floor') await place(id, x, y);
      }
      for (const o of layout.objects) await place(o.c, o.x, o.y);
      if (!live) return;
      ctx.clearRect(0, 0, c.width, c.height);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { ctx.fillStyle = (x + y) % 2 ? '#1c2132' : '#20263a'; ctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
      draw.forEach((f) => f());
      drawFrame(ctx, heroImg, 'kit-dungeon', 85, layout.spawn.x * CELL, layout.spawn.y * CELL, CELL);
      drawFrame(ctx, exitImg, 'kit-elements', 57, layout.goal.x * CELL, layout.goal.y * CELL, CELL);
      if (focus) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.strokeRect(cursor.x * CELL + 1, cursor.y * CELL + 1, CELL - 2, CELL - 2); }
    })().catch(() => undefined);
    return () => { live = false; };
  }, [layout, registry, skin, cursor, focus]);

  const cellAt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: Math.min(COLS - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * COLS))), y: Math.min(ROWS - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * ROWS))) };
  };
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); setCursor((c) => ({ x: Math.min(COLS - 1, Math.max(0, c.x + d[0])), y: Math.min(ROWS - 1, Math.max(0, c.y + d[1])) })); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPaint(cursor.x, cursor.y); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onPaint(-cursor.x - 1, cursor.y); } // negative x = erase marker
  };
  return (
    <canvas ref={ref} width={COLS * CELL} height={ROWS * CELL} className="painter" tabIndex={0}
      role="application" aria-label={`Scene painter, ${COLS} by ${ROWS} cells. Arrow keys move the cursor, Enter paints the selected component${brush ? ` (${brush.name})` : ''}, Delete erases.`}
      onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onKeyDown={onKey}
      onPointerDown={(e) => { down.current = true; e.currentTarget.setPointerCapture(e.pointerId); const c = cellAt(e); setCursor(c); onPaint(c.x, c.y); }}
      onPointerMove={(e) => { if (!down.current) return; const c = cellAt(e); if (c.x !== cursor.x || c.y !== cursor.y) { setCursor(c); onPaint(c.x, c.y); } }}
      onPointerUp={() => { down.current = false; }} />
  );
}
