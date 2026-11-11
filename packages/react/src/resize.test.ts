// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { setupResponsiveResize } from './resize.js';
import type * as Phaser from 'phaser';

describe('setupResponsiveResize', () => {
  it('measures container and resizes game scale', () => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'getBoundingClientRect', {
      value: () => ({ width: 640.7, height: 480.2 }),
    });

    const resizeMock = vi.fn();
    const mockGame = {
      scale: {
        resize: resizeMock,
      },
    } as unknown as Phaser.Game;

    const controller = setupResponsiveResize(container, mockGame);
    controller.applyNow();

    expect(resizeMock).toHaveBeenCalledWith(640, 480);
    controller.disconnect();
  });

  it('honors minWidth and minHeight constraints', () => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'getBoundingClientRect', {
      value: () => ({ width: 150, height: 100 }),
    });

    const resizeMock = vi.fn();
    const mockGame = {
      scale: {
        resize: resizeMock,
      },
    } as unknown as Phaser.Game;

    const controller = setupResponsiveResize(container, mockGame, {
      minWidth: 320,
      minHeight: 240,
    });
    controller.applyNow();

    expect(resizeMock).toHaveBeenCalledWith(320, 240);
    controller.disconnect();
  });

  it('skips zero or negative dimensions (hidden container)', () => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'getBoundingClientRect', {
      value: () => ({ width: 0, height: 0 }),
    });

    const resizeMock = vi.fn();
    const mockGame = {
      scale: {
        resize: resizeMock,
      },
    } as unknown as Phaser.Game;

    const controller = setupResponsiveResize(container, mockGame);
    controller.applyNow();

    expect(resizeMock).not.toHaveBeenCalled();
    controller.disconnect();
  });

  it('avoids duplicate calls for identical dimensions', () => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'getBoundingClientRect', {
      value: () => ({ width: 800, height: 600 }),
    });

    const resizeMock = vi.fn();
    const mockGame = {
      scale: {
        resize: resizeMock,
      },
    } as unknown as Phaser.Game;

    const controller = setupResponsiveResize(container, mockGame);
    controller.applyNow();
    controller.applyNow();

    expect(resizeMock).toHaveBeenCalledTimes(1);
    controller.disconnect();
  });

  it('dynamically updates minWidth/minHeight thresholds via updateOptions', () => {
    const container = document.createElement('div');
    Object.defineProperty(container, 'getBoundingClientRect', {
      value: () => ({ width: 200, height: 150 }),
    });

    const resizeMock = vi.fn();
    const mockGame = {
      scale: {
        resize: resizeMock,
      },
    } as unknown as Phaser.Game;

    const controller = setupResponsiveResize(container, mockGame, {
      minWidth: 100,
      minHeight: 100,
    });
    controller.applyNow();
    expect(resizeMock).toHaveBeenLastCalledWith(200, 150);

    // Update minimums to exceed container size
    controller.updateOptions({ minWidth: 400, minHeight: 300 });
    controller.applyNow();
    expect(resizeMock).toHaveBeenLastCalledWith(400, 300);

    controller.disconnect();
  });
});
