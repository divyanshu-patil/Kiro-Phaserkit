import { describe, it, expect } from 'vitest';
import { createAudioController, type AudioPlayer, type AudioStorage } from './index.js';

function rig() {
  const log: string[] = []; let t = 0; const store = new Map<string, string>();
  const player: AudioPlayer = {
    play: (s, o) => log.push(`play:${s.id}:${o.volume.toFixed(2)}:${o.variant}`),
    startMusic: (s) => log.push(`music:${s.id}`), stopMusic: () => log.push('stop'), setMusicVolume: (v) => log.push(`mv:${v.toFixed(2)}`), dispose: () => log.push('dispose'),
  };
  const storage: AudioStorage = { get: (k) => store.get(k) ?? null, set: (k, v) => void store.set(k, v) };
  const a = createAudioController({ player, storage, now: () => t });
  a.registerAll([{ id: 'boom', source: { synth: 'boom' }, cooldownMs: 100 }, { id: 'step', source: { synth: 's' }, variants: 2 }, { id: 'm1', bus: 'music', source: { synth: 'm' } }]);
  a.setMap({ exploded: 'boom', 'moved:crate': 'step', moved: ['step'] });
  return { a, log, tick: (ms: number) => { t += ms; }, store, player, storage };
}
describe('audio controller', () => {
  it('maps events (component-specific first) and throttles spam', () => {
    const { a, log, tick } = rig();
    expect(a.event('exploded')).toBe(true); expect(a.event('exploded')).toBe(false); tick(150); expect(a.event('exploded')).toBe(true);
    expect(log.filter((l) => l.startsWith('play:boom')).length).toBe(2);
    expect(a.event('unknown')).toBe(false);
  });
  it('round-robins variants deterministically', () => {
    const { a, log, tick } = rig(); a.play('step'); tick(50); a.play('step'); tick(50); a.play('step');
    expect(log.map((l) => l.split(':')[3])).toEqual(['0', '1', '0']);
  });
  it('applies master*bus volume, mute and persists prefs', () => {
    const { a, log, store, player, storage, tick } = rig();
    a.setPrefs({ master: 0.5, sfx: 0.5 }); a.play('boom'); expect(log.at(-1)).toContain(':0.25:');
    a.setPrefs({ muted: true }); tick(500); expect(a.play('boom')).toBe(false);
    expect(JSON.parse(store.get('phaserkit:audio')!).muted).toBe(true);
    const b = createAudioController({ player, storage, now: () => 0 }); expect(b.prefs().muted).toBe(true);
  });
  it('switches music once and disposes', () => {
    const { a, log } = rig();
    a.playMusic('m1'); a.playMusic('m1'); expect(log.filter((l) => l.startsWith('music:')).length).toBe(1); expect(a.currentMusic).toBe('m1');
    a.dispose(); a.dispose(); expect(log.filter((l) => l === 'dispose').length).toBe(1); expect(a.play('boom')).toBe(false);
  });
});
