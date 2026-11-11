// @vitest-environment jsdom
// One real-Phaser smoke test (see .kiro/steering/testing.md): mount EscapeScene, receive a snapshot, send a move, unmount, assert cleanup.
import * as React from 'react';
import { describe, it, expect } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';
import * as Phaser from 'phaser';
import { PhaserGame, type PhaserGameHandle } from '@phaserkit/react';
import { createEscapeBridge, type EscapeBridge, type EscapeCommand, type EscapeEvent, type EscapeSnapshot } from '../src/game/bridge.js';
import { createEscapeGameConfig } from '../src/game/config.js';
import type { EscapeHandle } from '../src/game/EscapeScene.js';
import { campaign } from '../src/levels.js';

describe('EscapeScene (real Phaser)', () => {
  it('boots, publishes a snapshot, applies a move command and cleans up on unmount', async () => {
    const bridge: EscapeBridge = createEscapeBridge();
    const ref = React.createRef<PhaserGameHandle<EscapeSnapshot, EscapeEvent, EscapeCommand>>();
    let publishes = 0;
    bridge.subscribe(() => { publishes += 1; });
    const config = createEscapeGameConfig({ type: Phaser.HEADLESS });
    const { unmount } = render(<PhaserGame ref={ref} config={config} bridge={bridge} />);

    await waitFor(() => expect(bridge.getSnapshot()?.levelName).toBe(campaign.levels[0].level.name), { timeout: 8000 });
    const scene = ref.current!.getScene('EscapeScene')!;
    const h = () => scene.data.get('escape') as EscapeHandle | undefined;
    expect(h()!.view!.sprites.has('p')).toBe(true);
    expect(bridge.getSnapshot()?.moves).toBe(0);

    bridge.send({ type: 'load-level', index: 0 });
    await waitFor(() => expect(bridge.getSnapshot()?.mode).toBe('play'));
    const before = publishes;
    bridge.send({ type: 'move', dir: campaign.levels[0].level.solution![0] as 'U' | 'D' | 'L' | 'R' });
    await waitFor(() => expect(bridge.getSnapshot()?.moves).toBe(1), { timeout: 4000 });
    // snapshots only at turn boundaries: one publish for the whole animated turn, never per frame
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
    expect(publishes - before).toBeLessThanOrEqual(2);

    const game = ref.current!.game;
    const view = h()!.view!;
    unmount();
    await waitFor(() => expect(document.querySelectorAll('canvas').length).toBe(0));
    expect(game.isRunning && game.scene.getScenes(true).length > 0 && !ref.current).toBe(false);
    expect(h()).toBeUndefined();
    expect(view.container.active).toBe(false);
  }, 30000);
});
