import { createGameBridge, type GameBridge } from 'phaserkit/bridge';
import type { Change } from 'phaserkit';
import type { Dir } from 'phaserkit/grid';

export interface CryptSnapshot {
  readonly levelIndex: number;
  readonly levelName: string;
  readonly moves: number;
  readonly status: 'loading' | 'playing' | 'dead' | 'won' | 'error';
  readonly hint?: string;
  readonly canUndo: boolean;
  readonly deathCause?: string;
}

export type CryptEvent =
  | { readonly type: 'died'; readonly cause: string }
  | { readonly type: 'won'; readonly moves: number }
  | { readonly type: 'changed'; readonly changes: Change[] }
  | { readonly type: 'error'; readonly message: string };

export type CryptCommand =
  | { readonly type: 'move'; readonly dir: Dir }
  | { readonly type: 'undo' }
  | { readonly type: 'restart' }
  | { readonly type: 'load-level'; readonly index: number }
  | { readonly type: 'next-level' };

export type CryptBridge = GameBridge<CryptSnapshot, CryptEvent, CryptCommand>;

export function createCryptBridge(): CryptBridge {
  return createGameBridge<CryptSnapshot, CryptEvent, CryptCommand>({
    initialSnapshot: {
      levelIndex: 0,
      levelName: 'Crypt Entrance',
      moves: 0,
      status: 'loading',
      canUndo: false,
    },
  });
}
