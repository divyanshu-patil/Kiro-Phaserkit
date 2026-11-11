import type { Level } from 'phaserkit';
import type { Registry } from 'phaserkit';
import type { InteractionRule } from 'phaserkit';
import {
  createWorld,
  createGridContext,
  move,
  push,
  undo,
  type GridWorld,
  type GridEvent,
  type GridContext,
  type Dir,
} from 'phaserkit/grid';
import type { CryptSnapshot } from './bridge.js';

export interface CryptSession {
  readonly world: GridWorld | null;
  readonly moves: number;
  readonly history: readonly GridWorld[];
  readonly levelIndex: number;
  readonly levelName: string;
  readonly hint?: string;
  readonly deathCause?: string;
  load(level: Level, registry: Registry, rules: InteractionRule[], levelIndex?: number): void;
  move(dir: Dir): { world: GridWorld; events: GridEvent[] };
  undo(): GridWorld | null;
  restart(): void;
  snapshot(): CryptSnapshot;
}

export class CryptSessionImpl implements CryptSession {
  private _world: GridWorld | null = null;
  private _moves = 0;
  private _history: GridWorld[] = [];
  private _context: GridContext | null = null;
  private _currentLevel: Level | null = null;
  private _currentRegistry: Registry | null = null;
  private _currentRules: InteractionRule[] = [];
  private _levelIndex = 0;
  private _deathCause?: string;

  get world(): GridWorld | null {
    return this._world;
  }

  get moves(): number {
    return this._moves;
  }

  get history(): readonly GridWorld[] {
    return this._history;
  }

  get levelIndex(): number {
    return this._levelIndex;
  }

  get levelName(): string {
    return this._currentLevel?.name ?? '';
  }

  get hint(): string | undefined {
    return this._currentLevel?.hint;
  }

  get deathCause(): string | undefined {
    return this._deathCause;
  }

  load(level: Level, registry: Registry, rules: InteractionRule[], levelIndex = 0): void {
    this._currentLevel = level;
    this._currentRegistry = registry;
    this._currentRules = rules;
    this._levelIndex = levelIndex;
    this._moves = 0;
    this._history = [];
    this._deathCause = undefined;

    this._context = createGridContext(registry, rules);
    this._world = createWorld(level, registry);
  }

  move(dir: Dir): { world: GridWorld; events: GridEvent[] } {
    if (!this._world || !this._context || this._world.status !== 'playing') {
      return { world: this._world!, events: [] };
    }

    this._history = push(this._history, this._world);
    const result = move(this._world, dir, this._context);
    this._world = result.world;
    this._moves += 1;

    for (const event of result.events) {
      if (event.type === 'died') {
        this._deathCause = event.cause;
      }
    }

    return result;
  }

  undo(): GridWorld | null {
    if (this._history.length === 0 || !this._world) {
      return null;
    }

    const restored = undo(this._history);
    this._world = restored.world;
    this._history = restored.history;
    this._moves = Math.max(0, this._moves - 1);
    if (this._world.status === 'playing') {
      this._deathCause = undefined;
    }

    return this._world;
  }

  restart(): void {
    if (this._currentLevel && this._currentRegistry) {
      this.load(this._currentLevel, this._currentRegistry, this._currentRules, this._levelIndex);
    }
  }

  snapshot(): CryptSnapshot {
    return {
      levelIndex: this._levelIndex,
      levelName: this._currentLevel?.name ?? 'Crypt',
      moves: this._moves,
      status: this._world ? this._world.status : 'loading',
      hint: this._currentLevel?.hint,
      canUndo: this._history.length > 0,
      deathCause: this._deathCause,
    };
  }
}

export function createCryptSession(): CryptSession {
  return new CryptSessionImpl();
}
