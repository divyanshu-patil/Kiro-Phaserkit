import { createGameBridge, type GameBridge } from 'phaserkit/bridge';
import type { AudioPrefs } from 'phaserkit/audio';
import type { SceneDir } from 'phaserkit';
import type { ThemeId } from 'phaserkit/skin';

/** Everything React needs, published only at turn / status / level boundaries (never per frame). */
export interface EscapeSnapshot {
  mode: 'menu' | 'play';
  status: 'loading' | 'playing' | 'dead' | 'won';
  paused: boolean;
  levelIndex: number;
  levelName: string;
  worldIndex: number;
  worldName: string;
  moves: number;
  par?: number;
  sparks: number;
  sparksTotal: number;
  stars: number;
  starFlags: [boolean, boolean, boolean];
  canUndo: boolean;
  cause?: string;
  hint?: string;
  audio: AudioPrefs;
}

export type EscapeEvent =
  | { type: 'won'; levelIndex: number; moves: number; par?: number; sparks: number; sparksTotal: number; stars: number }
  | { type: 'died'; cause: string }
  | { type: 'error'; message: string };

export type EscapeCommand =
  | { type: 'move'; dir: SceneDir }
  | { type: 'undo' }
  | { type: 'restart' }
  | { type: 'load-level'; index: number }
  | { type: 'menu' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'set-audio'; prefs: Partial<AudioPrefs> }
  | { type: 'sfx'; name: string }
  /** Kit theme pack (presentation only): swaps every sheet in place, mid-level, without a reload. */
  | { type: 'set-theme'; theme: ThemeId }
  /** Pulse rings around every object of these intro ids (level tour). */
  | { type: 'highlight'; ids: readonly string[] };

export type EscapeBridge = GameBridge<EscapeSnapshot, EscapeEvent, EscapeCommand>;
export const createEscapeBridge = (): EscapeBridge => createGameBridge<EscapeSnapshot, EscapeEvent, EscapeCommand>();
