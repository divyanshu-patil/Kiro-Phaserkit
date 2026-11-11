// Browser-only Web Audio player implementing the pure `AudioPlayer` interface. No Phaser, no React.
// SFX: `{file}` sources are fetched + decoded from the `files` URL map; `{synth}` sources are rendered live from synth-recipes.
// Music: a small look-ahead step sequencer (bass + lead + arp) with crossfade between tracks.
import type { AudioPlayer, SoundSpec } from './index.js';
import { degreeToMidi, musicPatterns, synthRecipes, type MusicPattern, type Voice } from './synth-recipes.js';

/** Kenney CC0 SFX shipped with the kit; literal `new URL` so bundlers (Vite) emit them. */
export const kenneySfxUrls: Record<string, string> = {
  jump: new URL('../../assets/default/audio/new-platformer-sfx_jump.ogg', import.meta.url).href,
  'jump-high': new URL('../../assets/default/audio/new-platformer-sfx_jump-high.ogg', import.meta.url).href,
  coin: new URL('../../assets/default/audio/new-platformer-sfx_coin.ogg', import.meta.url).href,
  hurt: new URL('../../assets/default/audio/new-platformer-sfx_hurt.ogg', import.meta.url).href,
  select: new URL('../../assets/default/audio/new-platformer-sfx_select.ogg', import.meta.url).href,
  throw: new URL('../../assets/default/audio/new-platformer-sfx_throw.ogg', import.meta.url).href,
  magic: new URL('../../assets/default/audio/new-platformer-sfx_magic.ogg', import.meta.url).href,
  bump: new URL('../../assets/default/audio/new-platformer-sfx_bump.ogg', import.meta.url).href,
  disappear: new URL('../../assets/default/audio/new-platformer-sfx_disappear.ogg', import.meta.url).href,
  gem: new URL('../../assets/default/audio/new-platformer-sfx_gem.ogg', import.meta.url).href,
};

export interface WebAudioOptions {
  /** file id -> URL. Defaults to the bundled Kenney set; extend/override freely. */
  files?: Record<string, string>;
  /** Reuse an existing context (tests, shared engines). */
  context?: AudioContext;
}
export interface WebAudioPlayer extends AudioPlayer {
  /** Call from a user gesture if the browser starts the context suspended (play/startMusic also try). */
  resume(): Promise<void>;
}

export function createWebAudioPlayer(opts: WebAudioOptions = {}): WebAudioPlayer {
  const files = { ...kenneySfxUrls, ...opts.files };
  const recipes = new Map(synthRecipes.map((r) => [r.id, r]));
  const patterns = new Map(musicPatterns.map((p) => [p.id, p]));
  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  let ctx: AudioContext | null = opts.context ?? null;
  let sfxBus: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let disposed = false;
  interface Track { gain: GainNode; pattern: MusicPattern; step: number; next: number; timer: ReturnType<typeof setInterval>; peak: number }
  let track: Track | null = null;

  function ensure(): AudioContext | null {
    if (disposed) return null;
    if (!ctx) { const Ctor = globalThis.AudioContext; if (!Ctor) return null; ctx = new Ctor(); }
    if (!sfxBus) { sfxBus = ctx.createGain(); sfxBus.connect(ctx.destination); }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  }
  function noise(c: AudioContext) {
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0); let s = 1; for (let i = 0; i < d.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; d[i] = s / 2147483648 - 1; } }
    return noiseBuf;
  }

  /** Schedule one voice at absolute time `when` into `dest`. */
  function voice(c: AudioContext, v: Voice, when: number, dest: AudioNode, gain: number, pitch = 1) {
    const start = when + (v.at ?? 0), end = start + v.dur, g = c.createGain();
    const atk = Math.min(v.atk ?? 0.004, v.dur / 2);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(v.vol * gain, start + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    let node: AudioNode;
    if (v.wave === 'noise') { const s = c.createBufferSource(); s.buffer = noise(c); s.loop = true; s.start(start); s.stop(end + 0.02); node = s; }
    else {
      const o = c.createOscillator(); o.type = v.wave; o.frequency.setValueAtTime(v.f0 * pitch, start);
      if (v.f1) o.frequency.exponentialRampToValueAtTime(v.f1 * pitch, end);
      o.start(start); o.stop(end + 0.02); node = o;
    }
    if (v.filter) {
      const f = c.createBiquadFilter(); f.type = v.filter.type; f.Q.value = v.filter.q ?? 0.7;
      f.frequency.setValueAtTime(v.filter.f, start); if (v.filter.f1) f.frequency.exponentialRampToValueAtTime(v.filter.f1, end);
      node.connect(f); f.connect(g);
    } else node.connect(g);
    g.connect(dest);
  }

  function loadFile(id: string): Promise<AudioBuffer | null> {
    let p = buffers.get(id);
    if (!p) {
      const url = files[id], c = ctx;
      p = !url || !c ? Promise.resolve(null) : fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).catch(() => null);
      buffers.set(id, p);
    }
    return p;
  }

  function schedule(tr: Track, c: AudioContext) {
    const p = tr.pattern, stepDur = 60 / p.bpm / 2, n = p.lead.length;
    while (tr.next < c.currentTime + 0.25) {
      const i = tr.step % n, t0 = tr.next;
      const note = (lane: (number | null)[], wave: Voice['wave'], oct: number, dur: number, vol: number) => {
        const d = lane[i]; if (d == null) return;
        const f = 440 * 2 ** ((degreeToMidi(p, d) + oct - 69) / 12);
        voice(c, { wave, f0: f, dur: stepDur * dur, vol, atk: 0.01 }, t0, tr.gain, 1);
      };
      note(p.bass, p.bassWave, -12, 1.8, 0.32);
      note(p.lead, p.leadWave, 12, 1.5, 0.2);
      note(p.arp, p.arpWave, 12, 0.8, 0.09);
      tr.step++; tr.next += stepDur;
    }
  }
  function stopTrack(tr: Track, c: AudioContext, fadeMs: number) {
    clearInterval(tr.timer);
    const now = c.currentTime, f = Math.max(0.02, fadeMs / 1000);
    tr.gain.gain.cancelScheduledValues(now); tr.gain.gain.setValueAtTime(tr.gain.gain.value, now); tr.gain.gain.linearRampToValueAtTime(0, now + f);
    setTimeout(() => tr.gain.disconnect(), f * 1000 + 300);
  }

  const player: WebAudioPlayer = {
    async resume() { const c = ensure(); if (c && c.state !== 'running') await c.resume(); },
    play(spec: SoundSpec, o) {
      const c = ensure(); if (!c || !sfxBus) return;
      const gain = o.volume;
      if ('synth' in spec.source) {
        const r = recipes.get(spec.source.synth); if (!r) return;
        const pitch = 1 + (o.variant % 3 - 1) * 0.06, when = c.currentTime + 0.005;
        r.voices.forEach((v) => voice(c, v, when, sfxBus!, gain, pitch));
      } else {
        void loadFile(spec.source.file).then((buf) => {
          if (!buf || disposed || !sfxBus) return;
          const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = gain; s.playbackRate.value = 1 + (o.variant % 3 - 1) * 0.04;
          s.connect(g); g.connect(sfxBus); s.start();
        });
      }
    },
    startMusic(spec, o) {
      const c = ensure(); if (!c || !('synth' in spec.source)) return;
      const pattern = patterns.get(spec.source.synth); if (!pattern) return;
      if (track) stopTrack(track, c, o.fadeMs);
      const gain = c.createGain(); gain.gain.setValueAtTime(0, c.currentTime); gain.gain.linearRampToValueAtTime(o.volume, c.currentTime + Math.max(0.02, o.fadeMs / 1000));
      gain.connect(c.destination);
      const tr: Track = { gain, pattern, step: 0, next: c.currentTime + 0.05, peak: o.volume, timer: 0 as unknown as ReturnType<typeof setInterval> };
      tr.timer = setInterval(() => schedule(tr, c), 50); schedule(tr, c);
      track = tr;
    },
    stopMusic(fadeMs) { if (track && ctx) { stopTrack(track, ctx, fadeMs); track = null; } },
    setMusicVolume(volume) { if (track && ctx) { track.peak = volume; track.gain.gain.cancelScheduledValues(ctx.currentTime); track.gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.05); } },
    dispose() {
      if (disposed) return; if (track && ctx) { clearInterval(track.timer); track = null; }
      disposed = true; buffers.clear(); if (ctx && !opts.context) void ctx.close().catch(() => undefined);
    },
  };
  return player;
}
