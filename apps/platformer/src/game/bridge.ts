// Typed bridge contracts for Graveyard Dash. Pure TypeScript: no DOM, React or Phaser.
// Snapshots cross to React ONLY at boundaries: level start, damage, collect, checkpoint, pause/resume, win and the
// integer-second timer tick. Held input and menu actions come back as commands.
import { createGameBridge, type GameBridge } from 'phaserkit/bridge';
import type { ThemeId } from 'phaserkit/skin';

export interface DashSnapshot {
  levelIndex: number;
  levelId: string;
  levelName: string;
  worldName: string;
  status: 'loading' | 'playing' | 'paused' | 'won' | 'error';
  hearts: number;
  maxHearts: number;
  souls: number;
  soulsTotal: number;
  deaths: number;
  elapsedSeconds: number;
  parSeconds: number;
  hint?: string;
  /** Present during the boss fight. */
  boss?: { hp: number; max: number };
}

export type DashEvent =
  | { type: 'level_started'; index: number }
  | { type: 'damaged'; hearts: number }
  | { type: 'died'; cause: string }
  | { type: 'collected'; souls: number }
  | { type: 'checkpoint' }
  | { type: 'level_complete'; levelIndex: number; seconds: number; deaths: number; souls: number }
  | { type: 'error'; message: string };

export type DashCommand =
  | { type: 'start-level'; index: number }
  | { type: 'restart' }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'touch'; control: 'left' | 'right' | 'jump'; pressed: boolean }
  /** Kit theme pack (presentation only): swaps every sheet in place, mid-run, without a restart. */
  | { type: 'set-theme'; theme: ThemeId }
  /** Pulse rings around every object of these intro ids (level tour). */
  | { type: 'highlight'; ids: readonly string[] };

export type DashBridge = GameBridge<DashSnapshot, DashEvent, DashCommand>;

export const INITIAL_SNAPSHOT: DashSnapshot = {
  levelIndex: 0, levelId: '', levelName: '', worldName: '', status: 'loading',
  hearts: 3, maxHearts: 3, souls: 0, soulsTotal: 3, deaths: 0, elapsedSeconds: 0, parSeconds: 0,
};

export function createDashBridge(initial?: Partial<DashSnapshot>): DashBridge {
  return createGameBridge<DashSnapshot, DashEvent, DashCommand>({ initialSnapshot: { ...INITIAL_SNAPSHOT, ...initial } });
}
