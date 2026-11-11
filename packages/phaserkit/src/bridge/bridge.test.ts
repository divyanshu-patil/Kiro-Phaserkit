// Tests for phaserkit/bridge — pure TypeScript, Node-runnable, no React/Phaser/DOM.
import { describe, it, expect, vi, expectTypeOf } from 'vitest';
import * as fc from 'fast-check';
import {
  createGameBridge,
  type GameBridge,
  type GameCommand,
  type GameEvent,
  type CreateGameBridgeOptions,
} from './index.js';

interface TestSnapshot {
  readonly moves: number;
  readonly status: 'loading' | 'playing' | 'dead' | 'won';
}

type TestEvent =
  | { readonly type: 'died'; readonly cause: string }
  | { readonly type: 'won'; readonly moves: number }
  | { readonly type: 'tick'; readonly second: number };

type TestCommand =
  | { readonly type: 'move'; readonly dir: 'U' | 'D' | 'L' | 'R' }
  | { readonly type: 'undo' }
  | { readonly type: 'restart' };

describe('phaserkit/bridge', () => {
  describe('snapshots and stable references', () => {
    it('starts undefined when no initialSnapshot is provided', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      expect(bridge.getSnapshot()).toBeUndefined();
      expect(bridge.disposed).toBe(false);
    });

    it('returns the exact stored reference from getSnapshot() without allocating', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const snap: TestSnapshot = { moves: 1, status: 'playing' };
      bridge.publish(snap);

      const firstRead = bridge.getSnapshot();
      const secondRead = bridge.getSnapshot();
      expect(firstRead).toBe(snap);
      expect(secondRead).toBe(firstRead);
    });

    it('supports initialSnapshot including falsy primitive values', () => {
      const zeroBridge = createGameBridge<number>({ initialSnapshot: 0 });
      expect(zeroBridge.getSnapshot()).toBe(0);

      const seen: Array<number | undefined> = [];
      zeroBridge.subscribe((s) => seen.push(s));
      expect(seen).toEqual([0]);

      const falseBridge = createGameBridge<boolean>({ initialSnapshot: false });
      const seenBool: Array<boolean | undefined> = [];
      falseBridge.subscribe((s) => seenBool.push(s));
      expect(seenBool).toEqual([false]);
    });

    it('replays the latest snapshot immediately on subscribe when one exists, and not when none exists', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const beforeCalls: Array<TestSnapshot | undefined> = [];
      bridge.subscribe((s) => beforeCalls.push(s));
      expect(beforeCalls).toEqual([]);

      const snap: TestSnapshot = { moves: 3, status: 'playing' };
      bridge.publish(snap);
      expect(beforeCalls).toEqual([snap]);

      const lateCalls: Array<TestSnapshot | undefined> = [];
      bridge.subscribe((s) => lateCalls.push(s));
      expect(lateCalls).toEqual([snap]);
    });

    it('skips notifying subscribers when publish receives the same reference', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const listener = vi.fn();
      bridge.subscribe(listener);

      const snap: TestSnapshot = { moves: 0, status: 'playing' };
      bridge.publish(snap);
      bridge.publish(snap);
      bridge.publish(snap);

      expect(listener).toHaveBeenCalledTimes(1);
      expect(listener).toHaveBeenCalledWith(snap);
    });

    it('handles NaN snapshots under default Object.is equality', () => {
      const bridge = createGameBridge<number>();
      const listener = vi.fn();
      bridge.subscribe(listener);

      bridge.publish(Number.NaN);
      bridge.publish(Number.NaN);

      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('supports custom equals predicate', () => {
      const bridge = createGameBridge<TestSnapshot>({
        equals: (a, b) => a.moves === b.moves && a.status === b.status,
      });
      const listener = vi.fn();
      bridge.subscribe(listener);

      const snap1: TestSnapshot = { moves: 2, status: 'playing' };
      const snap2SameContent: TestSnapshot = { moves: 2, status: 'playing' };
      const snap3Changed: TestSnapshot = { moves: 3, status: 'playing' };

      bridge.publish(snap1);
      bridge.publish(snap2SameContent);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(bridge.getSnapshot()).toBe(snap1);

      bridge.publish(snap3Changed);
      expect(listener).toHaveBeenCalledTimes(2);
      expect(bridge.getSnapshot()).toBe(snap3Changed);
    });
  });

  describe('multiple subscribers and cleanup', () => {
    it('notifies multiple independent snapshot subscribers and supports idempotent unsubscribe', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const a = vi.fn();
      const b = vi.fn();
      const c = vi.fn();

      const unsubA = bridge.subscribe(a);
      const unsubB = bridge.subscribe(b);
      bridge.subscribe(c);

      const s1: TestSnapshot = { moves: 1, status: 'playing' };
      bridge.publish(s1);
      expect(a).toHaveBeenCalledTimes(1);
      expect(b).toHaveBeenCalledTimes(1);
      expect(c).toHaveBeenCalledTimes(1);

      unsubB();
      unsubB(); // idempotent

      const s2: TestSnapshot = { moves: 2, status: 'playing' };
      bridge.publish(s2);
      expect(a).toHaveBeenCalledTimes(2);
      expect(b).toHaveBeenCalledTimes(1);
      expect(c).toHaveBeenCalledTimes(2);

      unsubA();
      const s3: TestSnapshot = { moves: 3, status: 'won' };
      bridge.publish(s3);
      expect(a).toHaveBeenCalledTimes(2);
      expect(c).toHaveBeenCalledTimes(3);
    });

    it('delivers to remaining subscribers even if one throws, and propagates errors', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const err = new Error('boom-1');
      const failing = vi.fn(() => {
        throw err;
      });
      const healthy = vi.fn();

      bridge.subscribe(failing);
      bridge.subscribe(healthy);

      const s1: TestSnapshot = { moves: 1, status: 'playing' };
      expect(() => bridge.publish(s1)).toThrow(err);
      expect(healthy).toHaveBeenCalledTimes(1);
      expect(healthy).toHaveBeenCalledWith(s1);
      expect(bridge.getSnapshot()).toBe(s1);
    });

    it('throws AggregateError when multiple subscribers throw in the same publish', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const err1 = new Error('fail-1');
      const err2 = new Error('fail-2');
      bridge.subscribe(() => {
        throw err1;
      });
      bridge.subscribe(() => {
        throw err2;
      });

      let caught: unknown;
      try {
        bridge.publish({ moves: 1, status: 'playing' });
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(AggregateError);
      expect((caught as AggregateError).errors).toEqual([err1, err2]);
    });

    it('rolls back subscription if initial snapshot replay throws', () => {
      const bridge = createGameBridge<TestSnapshot>({
        initialSnapshot: { moves: 0, status: 'playing' },
      });
      let calls = 0;
      const listener = () => {
        calls += 1;
        throw new Error('bad initial render');
      };

      expect(() => bridge.subscribe(listener)).toThrow('bad initial render');
      expect(calls).toBe(1);

      // Should not be called again on subsequent publishes
      bridge.publish({ moves: 1, status: 'playing' });
      expect(calls).toBe(1);
    });
  });

  describe('events', () => {
    it('delivers typed events to per-type and all-event subscribers without replay', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();

      // Emit before subscribing — must not be replayed
      bridge.emit({ type: 'tick', second: 1 });

      const diedListener = vi.fn();
      const allListener = vi.fn();

      const unsubDied = bridge.subscribeEvent('died', diedListener);
      const unsubAll = bridge.subscribeEvent(allListener);

      expect(diedListener).not.toHaveBeenCalled();
      expect(allListener).not.toHaveBeenCalled();

      const diedEvent: TestEvent = { type: 'died', cause: 'fire' };
      const wonEvent: TestEvent = { type: 'won', moves: 7 };

      bridge.emit(diedEvent);
      bridge.emit(wonEvent);

      expect(diedListener).toHaveBeenCalledTimes(1);
      expect(diedListener).toHaveBeenCalledWith(diedEvent);
      expect(allListener).toHaveBeenCalledTimes(2);
      expect(allListener).toHaveBeenNthCalledWith(1, diedEvent);
      expect(allListener).toHaveBeenNthCalledWith(2, wonEvent);

      unsubDied();
      unsubDied(); // idempotent
      bridge.emit({ type: 'died', cause: 'spikes' });
      expect(diedListener).toHaveBeenCalledTimes(1);
      expect(allListener).toHaveBeenCalledTimes(3);

      unsubAll();
      bridge.emit({ type: 'won', moves: 8 });
      expect(allListener).toHaveBeenCalledTimes(3);
    });

    it('notifies all remaining event listeners if one throws and propagates error', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const err = new Error('event listener failed');
      const healthyTyped = vi.fn();
      const healthyAll = vi.fn();

      bridge.subscribeEvent('died', () => {
        throw err;
      });
      bridge.subscribeEvent('died', healthyTyped);
      bridge.subscribeEvent(healthyAll);

      expect(() => bridge.emit({ type: 'died', cause: 'water' })).toThrow(err);
      expect(healthyTyped).toHaveBeenCalledTimes(1);
      expect(healthyAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('commands, buffering, overflow and replacement', () => {
    it('delivers commands synchronously when a handler is attached', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const received: TestCommand[] = [];
      bridge.onCommand((cmd) => received.push(cmd));

      bridge.send({ type: 'move', dir: 'R' });
      bridge.send({ type: 'undo' });

      expect(received).toEqual([
        { type: 'move', dir: 'R' },
        { type: 'undo' },
      ]);
    });

    it('buffers pre-attach commands and flushes once in order when handler attaches', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge.send({ type: 'move', dir: 'U' });
      bridge.send({ type: 'move', dir: 'L' });
      bridge.send({ type: 'restart' });

      const firstReceived: TestCommand[] = [];
      const unsub1 = bridge.onCommand((cmd) => firstReceived.push(cmd));
      expect(firstReceived).toEqual([
        { type: 'move', dir: 'U' },
        { type: 'move', dir: 'L' },
        { type: 'restart' },
      ]);
      unsub1();

      // Flushed commands must NOT be re-delivered to a subsequent handler
      const secondReceived: TestCommand[] = [];
      bridge.onCommand((cmd) => secondReceived.push(cmd));
      expect(secondReceived).toEqual([]);
    });

    it('Feature: 11-react-integration, Property 4: Commands are delivered once and in order', () => {
      const dirArb = fc.constantFrom<'U' | 'D' | 'L' | 'R'>('U', 'D', 'L', 'R');
      const cmdArb: fc.Arbitrary<TestCommand> = fc.oneof(
        dirArb.map((dir) => ({ type: 'move' as const, dir })),
        fc.constant({ type: 'undo' as const }),
        fc.constant({ type: 'restart' as const }),
      );

      fc.assert(
        fc.property(fc.array(cmdArb, { minLength: 0, maxLength: 64 }), (commands) => {
          const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
          for (const cmd of commands) {
            bridge.send(cmd);
          }
          const received: TestCommand[] = [];
          bridge.onCommand((cmd) => received.push(cmd));
          expect(received).toEqual(commands);

          // Attaching another handler afterwards delivers nothing extra
          bridge.onCommand((cmd) => received.push(cmd));
          expect(received).toEqual(commands);
        }),
        { numRuns: 100 },
      );
    });

    it('drops oldest buffered commands on overflow and invokes onOverflow', () => {
      const dropped: TestCommand[] = [];
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>({
        maxPendingCommands: 3,
        onOverflow: (cmd) => dropped.push(cmd),
      });

      const c1: TestCommand = { type: 'move', dir: 'U' };
      const c2: TestCommand = { type: 'move', dir: 'D' };
      const c3: TestCommand = { type: 'move', dir: 'L' };
      const c4: TestCommand = { type: 'move', dir: 'R' };
      const c5: TestCommand = { type: 'undo' };

      bridge.send(c1);
      bridge.send(c2);
      bridge.send(c3);
      expect(dropped).toEqual([]);

      bridge.send(c4);
      bridge.send(c5);
      expect(dropped).toEqual([c1, c2]);

      const received: TestCommand[] = [];
      bridge.onCommand((cmd) => received.push(cmd));
      expect(received).toEqual([c3, c4, c5]);
    });

    it('supports maxPendingCommands: 0 by dropping immediately without buffering', () => {
      const dropped: TestCommand[] = [];
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>({
        maxPendingCommands: 0,
        onOverflow: (cmd) => dropped.push(cmd),
      });

      bridge.send({ type: 'restart' });
      expect(dropped).toEqual([{ type: 'restart' }]);

      const received: TestCommand[] = [];
      bridge.onCommand((cmd) => received.push(cmd));
      expect(received).toEqual([]);
    });

    it('rejects invalid maxPendingCommands', () => {
      expect(() => createGameBridge({ maxPendingCommands: -1 })).toThrow(RangeError);
      expect(() => createGameBridge({ maxPendingCommands: 1.5 })).toThrow(RangeError);
      expect(() => createGameBridge({ maxPendingCommands: Number.NaN })).toThrow(RangeError);
    });

    it('replaces the previous command handler without letting the old unsubscribe clear the new one', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const h1 = vi.fn();
      const h2 = vi.fn();

      const unsub1 = bridge.onCommand(h1);
      const unsub2 = bridge.onCommand(h2);

      // Old unsubscribe must be a no-op for h2
      unsub1();
      bridge.send({ type: 'undo' });
      expect(h1).not.toHaveBeenCalled();
      expect(h2).toHaveBeenCalledTimes(1);

      // New unsubscribe clears h2 and resumes buffering
      unsub2();
      unsub2(); // idempotent
      bridge.send({ type: 'restart' });
      expect(h2).toHaveBeenCalledTimes(1);

      const h3 = vi.fn();
      bridge.onCommand(h3);
      expect(h3).toHaveBeenCalledWith({ type: 'restart' });
    });

    it('propagates errors thrown by command handlers', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge.onCommand(() => {
        throw new Error('command failed');
      });

      expect(() => bridge.send({ type: 'undo' })).toThrow('command failed');
    });

    it('propagates errors thrown during buffered command flush', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge.send({ type: 'move', dir: 'U' });
      bridge.send({ type: 'undo' });

      expect(() =>
        bridge.onCommand((cmd) => {
          if (cmd.type === 'move') throw new Error('flush failed');
        }),
      ).toThrow('flush failed');
    });
  });

  describe('reentrancy and edge cases', () => {
    it('does not call a subscriber unsubscribed by an earlier subscriber in the same publish', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const second = vi.fn();
      let unsubSecond: () => void = () => {};

      bridge.subscribe(() => {
        unsubSecond();
      });
      unsubSecond = bridge.subscribe(second);

      bridge.publish({ moves: 1, status: 'playing' });
      expect(second).not.toHaveBeenCalled();
    });

    it('does not double-notify a subscriber added during publish', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const late = vi.fn();
      let subscribed = false;

      bridge.subscribe(() => {
        if (!subscribed) {
          subscribed = true;
          bridge.subscribe(late);
        }
      });

      const s1: TestSnapshot = { moves: 1, status: 'playing' };
      bridge.publish(s1);
      // Called once via immediate replay inside subscribe(), not twice
      expect(late).toHaveBeenCalledTimes(1);
      expect(late).toHaveBeenCalledWith(s1);
    });

    it('prevents stale outer snapshot delivery when a subscriber triggers a reentrant publish', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const s1: TestSnapshot = { moves: 1, status: 'playing' };
      const s2: TestSnapshot = { moves: 2, status: 'won' };
      const observedByB: Array<TestSnapshot | undefined> = [];

      bridge.subscribe((s) => {
        if (s === s1) {
          bridge.publish(s2);
        }
      });
      bridge.subscribe((s) => {
        observedByB.push(s);
      });

      bridge.publish(s1);
      expect(bridge.getSnapshot()).toBe(s2);
      expect(observedByB).toEqual([s2]);
    });

    it('handles event unsubscription and addition during emit cleanly', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const second = vi.fn();
      const addedDuringEmit = vi.fn();
      let unsubSecond: () => void = () => {};
      let added = false;

      bridge.subscribeEvent('tick', () => {
        unsubSecond();
        if (!added) {
          added = true;
          bridge.subscribeEvent('tick', addedDuringEmit);
        }
      });
      unsubSecond = bridge.subscribeEvent('tick', second);

      bridge.emit({ type: 'tick', second: 1 });
      expect(second).not.toHaveBeenCalled();
      expect(addedDuringEmit).not.toHaveBeenCalled();

      bridge.emit({ type: 'tick', second: 2 });
      expect(addedDuringEmit).toHaveBeenCalledTimes(1);
    });

    it('stops flushing buffered commands if handler replaces itself or disposes mid-flush', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge.send({ type: 'move', dir: 'U' });
      bridge.send({ type: 'move', dir: 'D' });
      bridge.send({ type: 'undo' });

      const seen: TestCommand[] = [];
      bridge.onCommand((cmd) => {
        seen.push(cmd);
        if (cmd.type === 'move' && cmd.dir === 'U') {
          bridge.dispose();
        }
      });

      expect(seen).toEqual([{ type: 'move', dir: 'U' }]);

      const bridge2 = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge2.send({ type: 'move', dir: 'U' });
      bridge2.send({ type: 'move', dir: 'D' });

      const seenFirst: TestCommand[] = [];
      const seenSecond: TestCommand[] = [];
      bridge2.onCommand((cmd) => {
        seenFirst.push(cmd);
        bridge2.onCommand((nextCmd) => seenSecond.push(nextCmd));
      });

      expect(seenFirst).toEqual([{ type: 'move', dir: 'U' }]);
      bridge2.send({ type: 'restart' });
      expect(seenSecond).toEqual([{ type: 'restart' }]);
    });
  });

  describe('disposal and lifecycle', () => {
    it('clears listeners and pending commands on dispose() and makes further operations no-ops', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const snapSub = vi.fn();
      const evtSub = vi.fn();
      const typedEvtSub = vi.fn();

      bridge.subscribe(snapSub);
      bridge.subscribeEvent(evtSub);
      bridge.subscribeEvent('died', typedEvtSub);
      bridge.send({ type: 'move', dir: 'L' });

      bridge.dispose();
      bridge.dispose(); // idempotent
      expect(bridge.disposed).toBe(true);

      // Post-dispose operations are no-ops
      const postSnapSub = vi.fn();
      const postEvtSub = vi.fn();
      const postCmdHandler = vi.fn();

      const u1 = bridge.subscribe(postSnapSub);
      const u2 = bridge.subscribeEvent(postEvtSub);
      const u3 = bridge.subscribeEvent('won', postEvtSub);
      const u4 = bridge.onCommand(postCmdHandler);

      bridge.publish({ moves: 10, status: 'won' });
      bridge.emit({ type: 'died', cause: 'fire' });
      bridge.send({ type: 'restart' });

      u1();
      u2();
      u3();
      u4();

      expect(snapSub).not.toHaveBeenCalled();
      expect(evtSub).not.toHaveBeenCalled();
      expect(typedEvtSub).not.toHaveBeenCalled();
      expect(postSnapSub).not.toHaveBeenCalled();
      expect(postEvtSub).not.toHaveBeenCalled();
      expect(postCmdHandler).not.toHaveBeenCalled();
      expect(bridge.getSnapshot()).toBeUndefined();
    });

    it('halts in-progress emit and publish immediately when dispose() is called', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const secondSnap = vi.fn();
      bridge.subscribe(() => bridge.dispose());
      bridge.subscribe(secondSnap);
      bridge.publish({ moves: 1, status: 'playing' });
      expect(secondSnap).not.toHaveBeenCalled();

      const bridge2 = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      const secondEvt = vi.fn();
      bridge2.subscribeEvent('tick', () => bridge2.dispose());
      bridge2.subscribeEvent(secondEvt);
      bridge2.emit({ type: 'tick', second: 1 });
      expect(secondEvt).not.toHaveBeenCalled();
    });
  });

  describe('type safety and game contracts', () => {
    it('preserves strict generics and narrows event types without any casts', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();

      expectTypeOf(bridge).toEqualTypeOf<GameBridge<TestSnapshot, TestEvent, TestCommand>>();
      expectTypeOf(bridge.getSnapshot()).toEqualTypeOf<TestSnapshot | undefined>();

      bridge.subscribeEvent('died', (event) => {
        expectTypeOf(event).toEqualTypeOf<{ readonly type: 'died'; readonly cause: string }>();
      });
      bridge.subscribeEvent('won', (event) => {
        expectTypeOf(event).toEqualTypeOf<{ readonly type: 'won'; readonly moves: number }>();
      });
      bridge.subscribeEvent((event) => {
        expectTypeOf(event).toEqualTypeOf<TestEvent>();
      });

      const opts: CreateGameBridgeOptions<TestSnapshot, TestCommand> = {
        maxPendingCommands: 16,
      };
      expect(opts.maxPendingCommands).toBe(16);
    });

    it('supports both Crypt Slide and Graveyard Dash bridge contracts cleanly', () => {
      interface CryptSnapshot {
        levelIndex: number;
        moves: number;
        status: 'loading' | 'playing' | 'dead' | 'won' | 'error';
        canUndo: boolean;
      }
      type CryptEvent = { type: 'died'; cause: string } | { type: 'won'; moves: number };
      type CryptCommand = { type: 'move'; dir: 'U' | 'D' | 'L' | 'R' } | { type: 'undo' };

      interface DashSnapshot {
        levelIndex: number;
        status: 'loading' | 'playing' | 'paused' | 'dead' | 'won' | 'error';
        deaths: number;
        elapsedSeconds: number;
      }
      type DashEvent = { type: 'died'; cause: string } | { type: 'level_complete'; seconds: number };
      type DashCommand =
        | { type: 'pause' }
        | { type: 'touch'; control: 'left' | 'right' | 'jump'; pressed: boolean };

      const cryptBridge = createGameBridge<CryptSnapshot, CryptEvent, CryptCommand>();
      const dashBridge = createGameBridge<DashSnapshot, DashEvent, DashCommand>();

      cryptBridge.publish({ levelIndex: 0, moves: 0, status: 'playing', canUndo: false });
      dashBridge.publish({ levelIndex: 0, status: 'playing', deaths: 0, elapsedSeconds: 0 });

      expect(cryptBridge.getSnapshot()?.canUndo).toBe(false);
      expect(dashBridge.getSnapshot()?.elapsedSeconds).toBe(0);

      // Default generic parameters work without explicit type args
      const genericBridge = createGameBridge<
        { ready: boolean },
        GameEvent,
        GameCommand
      >();
      genericBridge.publish({ ready: true });
      expect(genericBridge.getSnapshot()).toEqual({ ready: true });
    });
  });

  describe('reliability, observability and exception isolation', () => {
    it('observes pending and dropped command counts and clears pending queue', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>({
        maxPendingCommands: 2,
      });

      expect(bridge.pendingCommandCount).toBe(0);
      expect(bridge.droppedCommandCount).toBe(0);

      bridge.send({ type: 'move', dir: 'U' });
      bridge.send({ type: 'move', dir: 'D' });
      expect(bridge.pendingCommandCount).toBe(2);
      expect(bridge.droppedCommandCount).toBe(0);

      // Overflow drops oldest
      bridge.send({ type: 'move', dir: 'L' });
      expect(bridge.pendingCommandCount).toBe(2);
      expect(bridge.droppedCommandCount).toBe(1);

      bridge.clearPendingCommands();
      expect(bridge.pendingCommandCount).toBe(0);
      expect(bridge.droppedCommandCount).toBe(1);
    });

    it('ensures subscriber exceptions in publish do not block subsequent subscribers', () => {
      const bridge = createGameBridge<TestSnapshot>();
      const secondSubscriber = vi.fn();
      const thirdSubscriber = vi.fn();

      bridge.subscribe(() => {
        throw new Error('subscriber 1 error');
      });
      bridge.subscribe(secondSubscriber);
      bridge.subscribe(thirdSubscriber);

      expect(() => {
        bridge.publish({ moves: 1, status: 'playing' });
      }).toThrow('subscriber 1 error');

      expect(secondSubscriber).toHaveBeenCalledWith({ moves: 1, status: 'playing' });
      expect(thirdSubscriber).toHaveBeenCalledWith({ moves: 1, status: 'playing' });
    });

    it('ensures subscriber exceptions in emit do not block other event listeners', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent>();
      const secondListener = vi.fn();
      const allEventsListener = vi.fn();

      bridge.subscribeEvent('won', () => {
        throw new Error('listener 1 error');
      });
      bridge.subscribeEvent('won', secondListener);
      bridge.subscribeEvent(allEventsListener);

      expect(() => {
        bridge.emit({ type: 'won', moves: 5 });
      }).toThrow('listener 1 error');

      expect(secondListener).toHaveBeenCalledWith({ type: 'won', moves: 5 });
      expect(allEventsListener).toHaveBeenCalledWith({ type: 'won', moves: 5 });
    });

    it('preserves remaining buffered commands if handler throws midway during flush', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
      bridge.send({ type: 'move', dir: 'U' });
      bridge.send({ type: 'move', dir: 'D' });
      bridge.send({ type: 'undo' });

      // First handler throws on 'D'
      expect(() => {
        bridge.onCommand((cmd) => {
          if (cmd.type === 'move' && cmd.dir === 'D') {
            throw new Error('fail on D');
          }
        });
      }).toThrow('fail on D');

      // The unhandled command 'undo' is still preserved
      expect(bridge.pendingCommandCount).toBe(1);
      const remaining: TestCommand[] = [];
      bridge.onCommand((cmd) => remaining.push(cmd));
      expect(remaining).toEqual([{ type: 'undo' }]);
    });

    it('isolates onOverflow callback exceptions so send continues safely', () => {
      const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>({
        maxPendingCommands: 1,
        onOverflow: () => {
          throw new Error('bad onOverflow');
        },
      });

      bridge.send({ type: 'move', dir: 'U' });
      expect(() => {
        bridge.send({ type: 'move', dir: 'D' });
      }).not.toThrow();

      expect(bridge.droppedCommandCount).toBe(1);
      expect(bridge.pendingCommandCount).toBe(1);
    });
  });
});
