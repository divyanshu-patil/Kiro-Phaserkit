// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import * as Phaser from 'phaser';
import { createGameBridge, type GameBridge } from 'phaserkit/bridge';
import { PhaserGame } from './PhaserGame.js';
import { useGameSnapshot } from './use-game-snapshot.js';
import { useGameCommand } from './use-game-command.js';
import type { PhaserGameHandle } from './types.js';

interface DemoSnapshot {
  readonly color: string;
  readonly turn: number;
}

type DemoEvent = { readonly type: 'color_changed'; readonly color: string };

type DemoCommand =
  | { readonly type: 'set_color'; readonly color: string }
  | { readonly type: 'step' };

class RealDemoScene extends Phaser.Scene {
  private bridge?: GameBridge<DemoSnapshot, DemoEvent, DemoCommand>;
  private color = 'red';
  private turn = 0;
  private unsubCommand?: () => void;

  constructor() {
    super({ key: 'RealDemoScene' });
  }

  init(data: { bridge?: GameBridge<DemoSnapshot, DemoEvent, DemoCommand> }) {
    this.bridge = data.bridge;
  }

  create() {
    if (!this.bridge) {
      this.bridge = this.game.registry.get('bridge') as GameBridge<DemoSnapshot, DemoEvent, DemoCommand>;
    }
    this.add.rectangle(100, 100, 64, 64, 0xff0000);

    if (this.bridge) {
      // Publish initial boundary state
      this.bridge.publish({ color: this.color, turn: this.turn });

      // Handle bridge commands
      this.unsubCommand = this.bridge.onCommand((cmd) => {
        if (cmd.type === 'set_color') {
          this.color = cmd.color;
          this.bridge?.publish({ color: this.color, turn: this.turn });
          this.bridge?.emit({ type: 'color_changed', color: this.color });
        } else if (cmd.type === 'step') {
          this.turn++;
          this.bridge?.publish({ color: this.color, turn: this.turn });
        }
      });
    }
  }

  // update runs on every animation frame at 60fps!
  // Note: scenes MUST NOT publish on every animation frame!
  update() {
    // High frequency logic remains in Phaser
  }

  shutdown() {
    this.unsubCommand?.();
  }
}

describe('Real Phaser 4 Integration with Bridge', () => {
  it('mounts real Phaser.Game instance, delivers commands, and publishes snapshots', async () => {
    const bridge = createGameBridge<DemoSnapshot, DemoEvent, DemoCommand>();
    let renderCount = 0;

    function TestApp({ activeBridge }: { activeBridge: GameBridge<DemoSnapshot, DemoEvent, DemoCommand> }) {
      const snapshot = useGameSnapshot(activeBridge);
      const send = useGameCommand(activeBridge);
      renderCount++;

      return (
        <div>
          <span data-testid="status">
            {snapshot ? `${snapshot.color}:${snapshot.turn}` : 'loading'}
          </span>
          <button data-testid="blue-btn" onClick={() => send({ type: 'set_color', color: 'blue' })}>
            Set Blue
          </button>
          <button data-testid="step-btn" onClick={() => send({ type: 'step' })}>
            Step
          </button>
        </div>
      );
    }

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.HEADLESS,
      width: 400,
      height: 300,
      scene: [RealDemoScene],
      banner: false,
    };

    const ref = React.createRef<PhaserGameHandle<DemoSnapshot, DemoEvent, DemoCommand>>();
    const { unmount } = render(
      <div>
        <PhaserGame
          ref={ref}
          config={config}
          bridge={bridge}
          onReady={(handle) => {
            const scene = handle.getScene<RealDemoScene>('RealDemoScene');
            expect(scene).toBeDefined();
          }}
        />
        <TestApp activeBridge={bridge} />
      </div>,
    );

    // Initial publish from scene
    expect(ref.current).not.toBeNull();
    expect(ref.current?.game).toBeInstanceOf(Phaser.Game);

    // Wait for onReady and initial publish to register
    await waitFor(() => {
      expect(screen.getByTestId('status').textContent).toBe('red:0');
    });

    const initialRenders = renderCount;

    // Send command via React button
    act(() => {
      screen.getByTestId('blue-btn').click();
    });

    expect(screen.getByTestId('status').textContent).toBe('blue:0');

    // Send step command
    act(() => {
      screen.getByTestId('step-btn').click();
    });

    expect(screen.getByTestId('status').textContent).toBe('blue:1');

    // High-frequency guard: renders occurred only on deliberate publishes, NOT per frame!
    // React in dev mode invokes render twice per state update; verify renders are bounded (2 updates = 2-4 renders, not 60fps)
    expect(renderCount - initialRenders).toBeLessThanOrEqual(4);
    expect(renderCount - initialRenders).toBeGreaterThanOrEqual(2);

    // Unmount and verify destruction
    const gameInstance = ref.current?.game;
    expect(gameInstance).toBeDefined();

    unmount();
    expect(ref.current).toBeNull();
  });
});
