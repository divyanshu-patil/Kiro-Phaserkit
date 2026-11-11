// Graveyard Dash audio: one controller (shared by React menus and the scene), driven ONLY through the AudioMap.
// Components and scenes emit gameplay event names; nothing outside this table chooses a sound.
import { createAudioController, defaultAudioMap, defaultSounds, type AudioController, type AudioMap, type AudioStorage } from 'phaserkit/audio';
import { createWebAudioPlayer, type WebAudioPlayer } from 'phaserkit/audio/web';

export const DASH_AUDIO_MAP: AudioMap = {
  ...defaultAudioMap,
  // player
  stepped: 'step', jumped: 'jump', landed: 'land', hurt: 'damage', player_damaged: 'damage', splashed: 'water', // phaserkit-allow: sound ids, not components
  respawned: 'respawn', died: 'death', checkpoint: 'checkpoint', level_complete: 'victory',
  // combat
  stomped: 'enemy-defeat', defeated: 'enemy-defeat', enemy_telegraph: 'magic', enemy_attack: 'throw', enemy_stunned: 'magic', boss_hit: 'explosion', thrown: 'throw',
  // world (runtime events come straight from the shared components)
  broken: 'ice-break', replaced: 'water', pushed: 'crate-scrape', // phaserkit-allow: sound ids, not components
  // UI (emitted by React by event name only)
  ui_hover: 'ui-hover', ui_click: 'ui-click', ui_select: 'select', ui_back: 'bump',
};

/** Every gameplay/UI event name the game emits (the coverage test checks each is mapped to a registered sound). */
export const DASH_EVENTS = [
  'stepped', 'jumped', 'landed', 'hurt', 'player_damaged', 'splashed', 'respawned', 'died', 'checkpoint', 'level_complete', 'collected',
  'stomped', 'defeated', 'enemy_telegraph', 'enemy_attack', 'enemy_stunned', 'boss_hit', 'thrown',
  'launched', 'plate_pressed', 'plate_released', 'door_opened', 'door_closed', 'teleported', 'exploded', 'ignited', 'burned', 'broken', 'replaced', 'pushed',
  'ui_hover', 'ui_click', 'ui_select', 'ui_back',
] as const;

const storage: AudioStorage = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: prefs just do not persist */ } },
};

export interface DashAudio { audio: AudioController; player: WebAudioPlayer; dispose(): void }

export function createDashAudio(): DashAudio {
  const player = createWebAudioPlayer();
  const audio = createAudioController({ player, storage, now: () => performance.now(), storageKey: 'phaserkit:audio:graveyard-dash' });
  audio.registerAll(defaultSounds);
  audio.setMap(DASH_AUDIO_MAP);
  return { audio, player, dispose: () => audio.dispose() };
}
