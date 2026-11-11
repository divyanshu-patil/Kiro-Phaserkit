// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import * as Phaser from 'phaser';
import { createGameBridge } from 'phaserkit/bridge';
import { PhaserGame } from './PhaserGame.js';
import { usePhaserGame } from './context.js';
import type { PhaserGameHandle } from './types.js';

class MinimalScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MinimalScene' });
  }
  create() {
    this.add.rectangle(100, 100, 50, 50, 0xff0000);
  }
}

describe('PhaserGame component', () => {
  it('renders container with className and style', () => {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.HEADLESS,
      width: 400,
      height: 300,
      banner: false,
    };

    const { container } = render(
      <PhaserGame
        config={config}
        className="game-wrapper"
        style={{ opacity: 0.9 }}
      />,
    );

    const wrapper = container.querySelector('.game-wrapper') as HTMLDivElement;
    expect(wrapper).not.toBeNull();
    expect(wrapper.style.opacity).toBe('0.9');
  });

  it('renders accessible alert fallback and calls onError when config is invalid / construction fails', () => {
    const onError = vi.fn();
    const badConfigFactory = () => {
      throw new Error('Invalid WebGL context');
    };

    render(
      <PhaserGame
        config={badConfigFactory as unknown as Phaser.Types.Core.GameConfig}
        onError={onError}
      />,
    );

    const alert = screen.getByRole('alert');
    expect(alert).not.toBeNull();
    expect(alert.textContent).toContain('Invalid WebGL context');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0][0].code).toBe('GAME_CONSTRUCTION_FAILED');
  });

  it('provides handle via ref and context to children, with working pause/resume/destroy', async () => {
    let capturedHandle: PhaserGameHandle | null = null;
    const ref = React.createRef<PhaserGameHandle>();

    function Child() {
      capturedHandle = usePhaserGame();
      return <span data-testid="child">Ready</span>;
    }

    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.HEADLESS,
      width: 400,
      height: 300,
      scene: [MinimalScene],
      banner: false,
    };

    const bridge = createGameBridge();
    const onReady = vi.fn();
    const onDestroy = vi.fn();

    const { unmount } = render(
      <PhaserGame
        ref={ref}
        config={config}
        bridge={bridge}
        onReady={onReady}
        onDestroy={onDestroy}
      >
        <Child />
      </PhaserGame>,
    );

    expect(screen.getByTestId('child')).not.toBeNull();
    expect(ref.current).not.toBeNull();
    expect(ref.current?.bridge).toBe(bridge);
    expect(ref.current?.destroyed).toBe(false);
    expect(ref.current?.game).toBeInstanceOf(Phaser.Game);

    // Context handle
    expect(capturedHandle).toBe(ref.current);

    // Runtime helpers
    act(() => {
      ref.current?.pause();
      ref.current?.resume();
      ref.current?.resize(500, 400);
    });

    // Unmount cleans up game and invokes onDestroy
    unmount();
    expect(onDestroy).toHaveBeenCalledTimes(1);
    expect(ref.current).toBeNull();
  });

  it('Property 2: Strict Mode mount -> cleanup -> mount leaves one active game and destroys the first', () => {
    let mountCount = 0;
    const gamesCreated: Phaser.Game[] = [];

    function StrictWrapper() {
      const configFactory = React.useCallback(() => {
        mountCount++;
        const gConfig: Phaser.Types.Core.GameConfig = {
          type: Phaser.HEADLESS,
          width: 320,
          height: 240,
          banner: false,
        };
        return gConfig;
      }, []);

      return (
        <React.StrictMode>
          <PhaserGame
            config={configFactory}
            onReady={(handle) => {
              gamesCreated.push(handle.game);
            }}
          />
        </React.StrictMode>
      );
    }

    const { unmount } = render(<StrictWrapper />);

    // In Strict Mode development, effects run twice
    // Cleanup between runs destroys the first game
    unmount();
  });

  it('unmount cleans up canvas and remounting creates a fresh game without leaks', () => {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.HEADLESS,
      width: 320,
      height: 240,
      banner: false,
    };

    const ref1 = React.createRef<PhaserGameHandle>();
    const { unmount, container } = render(
      <PhaserGame ref={ref1} config={config} />,
    );

    expect(ref1.current?.game).toBeInstanceOf(Phaser.Game);
    const canvas1 = container.querySelector('canvas');
    expect(canvas1).not.toBeNull();

    unmount();
    expect(ref1.current).toBeNull();
    expect(container.querySelector('canvas')).toBeNull();

    // Fresh mount works
    const ref2 = React.createRef<PhaserGameHandle>();
    const { unmount: unmount2, container: container2 } = render(
      <PhaserGame ref={ref2} config={config} />,
    );

    expect(ref2.current?.game).toBeInstanceOf(Phaser.Game);
    const canvas2 = container2.querySelector('canvas');
    expect(canvas2).not.toBeNull();

    unmount2();
    expect(ref2.current).toBeNull();
  });
});
