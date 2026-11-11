// Audio: pure controller + Web Audio player + an event map. Components emit events; the map decides the sound.
import { createAudioController, defaultAudioMap, defaultSounds, type AudioMap } from 'phaserkit/audio';
import { createWebAudioPlayer } from 'phaserkit/audio/web';
import { bindRuntimeAudio, type PlatformerRuntime } from 'phaserkit/platformer';
import type { GridView } from 'phaserkit/grid-view';

export function setupAudio(rt: PlatformerRuntime, gridView?: GridView) {
  const audio = createAudioController({ player: createWebAudioPlayer(), storage: { get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) }, now: () => performance.now() });
  audio.registerAll(defaultSounds);
  const map: AudioMap = { ...defaultAudioMap, 'exploded:explosive-barrel': 'explosion' }; // per-game overrides
  audio.setMap(map);

  const unbind = bindRuntimeAudio(rt, audio, map);                       // platformer: runtime events -> sounds
  const offGrid = gridView?.onEvent((e) => audio.event(e.type, e.comp as string | undefined)); // grid: turn events -> sounds
  audio.setPrefs({ master: 0.6, muted: false });                        // persisted through the injected storage

  return () => { unbind(); offGrid?.(); audio.dispose(); };
}
