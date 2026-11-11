// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, act, waitFor, fireEvent } from '@testing-library/react';
import * as Phaser from 'phaser';
import { App } from '../src/App.js';

describe('Crypt Slide App (Task 4.4)', () => {
  it('renders application shell, boots Phaser game, and updates HUD on move/undo', async () => {
    let unmountFn: () => void = () => {};

    await act(async () => {
      const res = render(
        <App configOverrides={{ type: Phaser.HEADLESS }} />
      );
      unmountFn = res.unmount;
    });

    // Wait for level name to appear in HUD
    await waitFor(
      () => {
        const levelNameEl = screen.getByTestId('hud-level-name');
        expect(levelNameEl.textContent).toBe('Frozen Tomb');
      },
      { timeout: 5000 }
    );

    // Initial moves count is 0
    const movesEl = screen.getByTestId('hud-moves');
    expect(movesEl.textContent).toBe('0');

    // Click right move button
    const btnRight = screen.getByTestId('btn-right');
    await act(async () => {
      fireEvent.click(btnRight);
    });

    // HUD moves should update to 1
    await waitFor(() => {
      expect(screen.getByTestId('hud-moves').textContent).toBe('1');
    });

    // Click undo button
    const btnUndo = screen.getByTestId('btn-undo');
    await act(async () => {
      fireEvent.click(btnUndo);
    });

    // HUD moves should return to 0
    await waitFor(() => {
      expect(screen.getByTestId('hud-moves').textContent).toBe('0');
    });

    // Clean unmount
    await act(async () => {
      unmountFn();
    });

    expect(document.querySelector('canvas')).toBeNull();
  });

  it('survives React Strict Mode with exactly one live game and canvas', async () => {
    let unmountFn: () => void = () => {};

    await act(async () => {
      const res = render(
        <React.StrictMode>
          <App configOverrides={{ type: Phaser.HEADLESS }} />
        </React.StrictMode>
      );
      unmountFn = res.unmount;
    });

    await waitFor(
      () => {
        expect(screen.getByTestId('hud-level-name').textContent).toBe('Frozen Tomb');
      },
      { timeout: 5000 }
    );

    // Exactly one canvas element
    const canvases = document.querySelectorAll('canvas');
    expect(canvases.length).toBe(1);

    // Clean unmount removes canvas
    await act(async () => {
      unmountFn();
    });

    expect(document.querySelectorAll('canvas').length).toBe(0);
  });
});
