// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { createGameBridge } from 'phaserkit/bridge';
import { useGameSnapshot } from './use-game-snapshot.js';
import { useGameEvent, useGameEvents } from './use-game-event.js';
import { useGameCommand, useGameCommands } from './use-game-command.js';

interface TestSnapshot {
  score: number;
}

type TestEvent =
  | { type: 'died'; cause: string }
  | { type: 'level_won'; score: number };

type TestCommand =
  | { type: 'jump' }
  | { type: 'restart' };

describe('useGameSnapshot', () => {
  it('returns undefined before first snapshot when no initialSnapshot is provided', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const { result } = renderHook(() => useGameSnapshot(bridge));

    expect(result.current).toBeUndefined();
  });

  it('returns initialSnapshot if provided', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>({
      initialSnapshot: { score: 100 },
    });
    const { result } = renderHook(() => useGameSnapshot(bridge));

    expect(result.current).toEqual({ score: 100 });
  });

  it('updates when bridge publishes new snapshot', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const { result } = renderHook(() => useGameSnapshot(bridge));

    act(() => {
      bridge.publish({ score: 42 });
    });

    expect(result.current).toEqual({ score: 42 });
  });

  it('returns undefined when bridge is null or undefined', () => {
    const { result } = renderHook(() => useGameSnapshot(null));
    expect(result.current).toBeUndefined();
  });
});

describe('useGameEvent', () => {
  it('subscribes to specific event type and narrows event argument', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const handler = vi.fn();

    renderHook(() => useGameEvent(bridge, 'died', handler));

    act(() => {
      bridge.emit({ type: 'level_won', score: 99 });
    });
    expect(handler).not.toHaveBeenCalled();

    act(() => {
      bridge.emit({ type: 'died', cause: 'spikes' });
    });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ type: 'died', cause: 'spikes' });
  });

  it('subscribes to all events using all-events overload and useGameEvents alias', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const handler = vi.fn();

    renderHook(() => useGameEvents(bridge, handler));

    act(() => {
      bridge.emit({ type: 'died', cause: 'water' });
      bridge.emit({ type: 'level_won', score: 123 });
    });

    expect(handler).toHaveBeenCalledTimes(2);
  });

  it('unsubscribes on unmount', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const handler = vi.fn();

    const { unmount } = renderHook(() => useGameEvent(bridge, 'died', handler));

    unmount();

    act(() => {
      bridge.emit({ type: 'died', cause: 'fire' });
    });

    expect(handler).not.toHaveBeenCalled();
  });
});

describe('useGameCommand', () => {
  it('returns stable callback that sends commands to bridge', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const handler = vi.fn();
    bridge.onCommand(handler);

    const { result, rerender } = renderHook(() => useGameCommand(bridge));
    const firstSender = result.current;

    rerender();
    expect(result.current).toBe(firstSender);

    act(() => {
      result.current({ type: 'jump' });
    });

    expect(handler).toHaveBeenCalledWith({ type: 'jump' });
  });

  it('provides useGameCommands alias', () => {
    const bridge = createGameBridge<TestSnapshot, TestEvent, TestCommand>();
    const handler = vi.fn();
    bridge.onCommand(handler);

    const { result } = renderHook(() => useGameCommands(bridge));

    act(() => {
      result.current({ type: 'restart' });
    });

    expect(handler).toHaveBeenCalledWith({ type: 'restart' });
  });
});
