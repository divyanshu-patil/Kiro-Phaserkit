// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import * as Phaser from 'phaser';
import { createGameBridge } from 'phaserkit/bridge';
import { PhaserGame } from './PhaserGame.js';

describe('<PhaserGame> with a function-based scene config', () => {
  it('mounts a plain scene config object (no class) and unmounts cleanly', async () => {
    const bridge = createGameBridge<{ n: number }>();
    let created = 0;
    const scene = { key: 'Fn', create(this: Phaser.Scene) { created += 1; (this.game.registry.get('bridge') as typeof bridge).publish({ n: 1 }); } };
    const { unmount } = render(<PhaserGame config={{ type: Phaser.HEADLESS, scene: [scene] }} bridge={bridge} />);
    await waitFor(() => expect(bridge.getSnapshot()).toEqual({ n: 1 }));
    expect(created).toBe(1);
    unmount();
    expect(document.querySelectorAll('canvas').length).toBe(0);
  });
});
