import { describe, it, expect, vi } from 'vitest';
import { mergeSurface, createPowerChannels, createEmitter } from './runtime-pure.js';

describe('runtime-pure', () => {
  it('mergeSurface: lowest drag, additive belt, strongest liquid', () => {
    let s = mergeSurface(undefined, { drag: 0.5, belt: 100 });
    s = mergeSurface(s, { drag: 0.05, belt: -40, swim: { drag: 0.2, buoyancy: 0.9 } });
    s = mergeSurface(s, { swim: { drag: 0.6, buoyancy: 0.3 } });
    expect(s).toEqual({ drag: 0.05, belt: 60, swim: { drag: 0.6, buoyancy: 0.9 } });
  });
  it('power channels reset each frame', () => {
    const p = createPowerChannels();
    p.power('A'); expect(p.isPowered('A')).toBe(true); expect(p.isPowered('B')).toBe(false);
    p.reset(); expect(p.isPowered('A')).toBe(false);
  });
  it('emitter on/unsub/clear', () => {
    const e = createEmitter<number>(); const f = vi.fn();
    const off = e.on('x', f); e.emit('x', 1); off(); e.emit('x', 2); expect(f).toHaveBeenCalledTimes(1);
    e.on('x', f); e.clear(); e.emit('x', 3); expect(f).toHaveBeenCalledTimes(1);
  });
});
