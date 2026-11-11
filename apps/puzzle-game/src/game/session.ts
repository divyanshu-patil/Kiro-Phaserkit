// Pure game session: one GridScene plus unlimited undo history. No Phaser, no React.
import { createDefaultComponentRegistry, createScene, resolveTurn, type ComponentRegistry, type GridLevel, type GridScene, type SceneDir, type SceneEvent } from 'phaserkit';

export interface TurnOutcome {
  events: SceneEvent[];
  scene: GridScene;
  /** False when the step was blocked and nothing changed: it does not cost a move or an undo slot. */
  counted: boolean;
}

export interface Session {
  readonly scene: GridScene;
  readonly moves: number;
  readonly par: number | undefined;
  readonly canUndo: boolean;
  /** 0-3: finish, every spark, at or under par (each counts once the level is won). */
  readonly stars: number;
  readonly starFlags: [boolean, boolean, boolean];
  load(level: GridLevel): GridScene;
  move(dir: SceneDir): TurnOutcome | null;
  undo(): GridScene | null;
  restart(): GridScene;
}

export function createSession(registry: ComponentRegistry = createDefaultComponentRegistry()): Session {
  let level: GridLevel | undefined;
  let scene: GridScene | undefined;
  let history: GridScene[] = [];
  let moves = 0;
  const need = (): GridScene => { if (!scene) throw new Error('Session has no level loaded'); return scene; };

  const s: Session = {
    get scene() { return need(); },
    get moves() { return moves; },
    get par() { return level?.meta?.par; },
    get canUndo() { return history.length > 0; },
    get starFlags(): [boolean, boolean, boolean] {
      const sc = need();
      const won = sc.status === 'won';
      return [won, won && sc.sparks >= sc.sparksTotal, won && s.par !== undefined && moves <= s.par];
    },
    get stars() { return s.starFlags.filter(Boolean).length; },
    load(l) { level = l; history = []; moves = 0; scene = createScene(l, registry); return scene; },
    move(dir) {
      const cur = need();
      if (cur.status !== 'playing') return null;
      const { scene: next, events } = resolveTurn(cur, dir, registry);
      const counted = events.some((e) => e.type !== 'blocked');
      if (counted) { history.push(cur); moves += 1; scene = next; }
      return { events, scene: counted ? next : cur, counted };
    },
    undo() {
      const prev = history.pop();
      if (!prev) return null;
      scene = prev; moves = Math.max(0, moves - 1);
      return prev;
    },
    restart() { if (!level) throw new Error('Session has no level loaded'); return s.load(level); },
  };
  return s;
}
