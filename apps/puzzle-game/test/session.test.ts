import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { createRegistry, parseLevel, builtinRules } from 'phaserkit';
import type { Dir } from 'phaserkit/grid';
import { RAW_LEVELS } from '../src/levels.js';
import { createCryptSession } from '../src/game/session.js';

describe('CryptSession (Properties 2 and 4)', () => {
  const registry = createRegistry();
  const level1 = parseLevel(RAW_LEVELS[0], registry);

  it('Property 2: Undo is exact for any valid move sequence', () => {
    fc.assert(
      fc.property(
        fc.array(fc.constantFrom<Dir>('U', 'D', 'L', 'R'), { minLength: 1, maxLength: 8 }),
        (moveDirs) => {
          const session = createCryptSession();
          session.load(level1, registry, builtinRules, 0);

          const initialActor = { ...session.world!.actor };
          const initialGrid = session.world!.grid.map((r) => [...r]);

          let appliedMoves = 0;
          for (const d of moveDirs) {
            if (session.world?.status !== 'playing') break;
            session.move(d);
            appliedMoves += 1;
          }

          // Undo all applied moves
          for (let i = 0; i < appliedMoves; i++) {
            session.undo();
          }

          expect(session.moves).toBe(0);
          expect(session.history.length).toBe(0);
          expect(session.world!.actor).toEqual(initialActor);
          expect(session.world!.grid).toEqual(initialGrid);
        }
      ),
      { numRuns: 25 }
    );
  });

  it('Property 4: Snapshots match session world at every turn', () => {
    const session = createCryptSession();
    session.load(level1, registry, builtinRules, 0);

    let snap = session.snapshot();
    expect(snap.status).toBe(session.world!.status);
    expect(snap.moves).toBe(0);
    expect(snap.levelIndex).toBe(0);
    expect(snap.canUndo).toBe(false);

    // Apply moves from solution
    for (const char of level1.solution || 'RRR') {
      session.move(char as Dir);
      snap = session.snapshot();
      expect(snap.status).toBe(session.world!.status);
      expect(snap.moves).toBe(session.moves);
      expect(snap.canUndo).toBe(session.history.length > 0);
    }
  });

  it('restart() resets world, moves, and history cleanly', () => {
    const session = createCryptSession();
    session.load(level1, registry, builtinRules, 0);

    session.move('R');
    session.move('R');
    expect(session.moves).toBe(2);
    expect(session.history.length).toBe(2);

    session.restart();
    expect(session.moves).toBe(0);
    expect(session.history.length).toBe(0);
    expect(session.world?.actor).toEqual({ x: level1.spawn.x, y: level1.spawn.y });
    expect(session.snapshot().status).toBe('playing');
  });

  it('undo with empty history safely returns null and does not throw', () => {
    const session = createCryptSession();
    session.load(level1, registry, builtinRules, 0);

    const result = session.undo();
    expect(result).toBeNull();
    expect(session.moves).toBe(0);
    expect(session.snapshot().canUndo).toBe(false);
  });
});
