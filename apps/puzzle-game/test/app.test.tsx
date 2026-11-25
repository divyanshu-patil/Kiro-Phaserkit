// @vitest-environment jsdom
import * as React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { cleanup, render, screen, act, waitFor, fireEvent } from '@testing-library/react';
import * as Phaser from 'phaser';
import { App } from '../src/App.js';
import { Failure, Victory } from '../src/ui/Play.js';
import { Send } from '../src/ui/kit.js';
import { campaign } from '../src/levels.js';
import { planIntros } from 'phaserkit/intros';
import { ESCAPE_INTROS } from '../src/skin.js';
import type { EscapeSnapshot } from '../src/game/bridge.js';

afterEach(() => cleanup());
const headless = { type: Phaser.HEADLESS };
const BTN = { U: 'btn-up', D: 'btn-down', L: 'btn-left', R: 'btn-right' } as const;
const mount = (strict = false) => {
  const ui = <App configOverrides={headless} transitionMs={0} />;
  return render(strict ? <React.StrictMode>{ui}</React.StrictMode> : ui);
};
const play = async () => {
  await screen.findByTestId('screen-title');
  fireEvent.click(await screen.findByRole('button', { name: /^(Play|Continue)$/ }));
  await waitFor(() => expect(screen.getByTestId('hud-level-name').textContent).toContain(campaign.levels[0].level.name), { timeout: 8000 });
  await finishTour();
};
/** Spec 13 level tour: the first visit to a level with new objects pauses and shows their intro cards. */
const finishTour = async () => {
  await screen.findByTestId('intro-card', {}, { timeout: 4000 });
  expect(screen.queryByTestId('overlay-pause')).toBeNull(); // the pause behind the tour shows no pause menu
  while (screen.queryByTestId('intro-card')) fireEvent.click(screen.getByRole('button', { name: /^(Next|Got it)$/ }));
};
const stepKey = async (k: keyof typeof BTN, moves: number) => {
  fireEvent.click(screen.getByTestId(BTN[k]));
  await waitFor(() => expect(screen.getByTestId('hud-moves').textContent).toBe(String(moves)), { timeout: 4000 });
};

describe('Elemental Escape shell', () => {
  it('title -> play -> move -> pause/resume -> undo -> menu, then unmounts cleanly', async () => {
    localStorage.clear();
    const { unmount } = mount();
    await play();
    expect(screen.getByTestId('hud-moves').textContent).toBe('0');
    expect(JSON.parse(localStorage.getItem('elemental-escape:intros-seen')!)).toEqual(planIntros(campaign.levels[0].level.meta!.introduces, [], ESCAPE_INTROS).map((i) => i.id));

    const first = campaign.levels[0].level.solution![0] as keyof typeof BTN;
    await stepKey(first, 1);
    expect((screen.getByTestId('btn-undo') as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByTestId('btn-pause'));
    expect(await screen.findByTestId('overlay-pause')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(screen.queryByTestId('overlay-pause')).toBeNull());

    fireEvent.click(screen.getByTestId('btn-undo'));
    await waitFor(() => expect(screen.getByTestId('hud-moves').textContent).toBe('0'));

    fireEvent.click(screen.getByTestId('btn-pause'));
    fireEvent.click(await screen.findByRole('button', { name: 'Object Guide' }));
    expect(await screen.findByRole('button', { name: 'Spark' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Quit to Menu' }));
    expect(await screen.findByTestId('screen-title')).toBeTruthy();

    // Seen objects are not explained again.
    fireEvent.click(await screen.findByRole('button', { name: /^(Play|Continue)$/ }));
    await waitFor(() => expect(screen.getByTestId('hud-level-name').textContent).toContain(campaign.levels[0].level.name), { timeout: 8000 });
    await new Promise((r) => setTimeout(r, 300));
    expect(screen.queryByTestId('intro-card')).toBeNull();

    unmount();
    expect(document.querySelectorAll('canvas').length).toBe(0);
  }, 30000);

  it('plays the first level to victory with its recorded solution and unlocks level 2', async () => {
    localStorage.clear();
    const { unmount } = mount();
    await play();
    const sol = campaign.levels[0].level.solution!;
    for (let i = 0; i < sol.length; i++) await stepKey(sol[i] as keyof typeof BTN, i + 1);
    expect(await screen.findByTestId('overlay-victory', {}, { timeout: 4000 })).toBeTruthy();
    expect(screen.getByTestId('victory-moves').textContent).toBe(String(sol.length));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() => expect(screen.getByTestId('hud-level-name').textContent).toContain(campaign.levels[1].level.name), { timeout: 4000 });
    expect(JSON.parse(localStorage.getItem('elemental-escape:progress:v1')!).best[0].stars).toBeGreaterThanOrEqual(1);
    unmount();
  }, 40000);

  it('level select shows 4 worlds and locks rooms that are not reached yet', async () => {
    localStorage.clear();
    const { unmount } = mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Level Select' }));
    expect(await screen.findAllByRole('tab')).toHaveLength(campaign.worlds.length);
    expect(screen.getAllByRole('button', { name: /Level \d+: .*\(locked\)/ }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    expect(await screen.findByTestId('screen-title')).toBeTruthy();
    unmount();
  }, 20000);

  it('settings sliders send audio preferences through the bridge', async () => {
    localStorage.clear();
    const { unmount } = mount();
    fireEvent.click(await screen.findByRole('button', { name: 'Settings' }));
    const music = await screen.findByLabelText('Music volume');
    fireEvent.change(music, { target: { value: '20' } });
    await waitFor(() => expect((screen.getByLabelText('Music volume') as HTMLInputElement).value).toBe('20'));
    fireEvent.click(screen.getByRole('checkbox'));
    await waitFor(() => expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true));
    expect(JSON.parse(localStorage.getItem('elemental-escape:audio')!).music).toBeCloseTo(0.2);
    unmount();
  }, 20000);

  it('survives React Strict Mode with exactly one canvas', async () => {
    const { unmount } = mount(true);
    await screen.findByTestId('screen-title');
    await waitFor(() => expect(document.querySelectorAll('canvas').length).toBe(1), { timeout: 5000 });
    await act(async () => { unmount(); });
    expect(document.querySelectorAll('canvas').length).toBe(0);
  }, 20000);
});

describe('overlays', () => {
  const base: EscapeSnapshot = {
    mode: 'play', status: 'won', paused: false, levelIndex: 0, levelName: 'Room', worldIndex: 0, worldName: 'World', moves: 5, par: 6, sparks: 3, sparksTotal: 3,
    stars: 3, starFlags: [true, true, true], canUndo: true, audio: { master: 1, music: 1, sfx: 1, muted: false },
  };
  it('victory shows moves versus par and the three stars; actions fire', () => {
    const onNext = vi.fn(), onReplay = vi.fn();
    render(<Victory s={base} hasNext onNext={onNext} onReplay={onReplay} onMenu={() => undefined} />);
    expect(screen.getByLabelText('3 of 3 stars')).toBeTruthy();
    expect(screen.getByTestId('victory-moves').textContent).toBe('5');
    fireEvent.click(screen.getByRole('button', { name: 'Next' })); fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    expect(onNext).toHaveBeenCalled(); expect(onReplay).toHaveBeenCalled();
  });
  it('failure explains the cause and offers undo and restart', () => {
    const onUndo = vi.fn(), onRestart = vi.fn(), sent = vi.fn();
    render(<Send.Provider value={sent}><Failure cause="explosion" canUndo onUndo={onUndo} onRestart={onRestart} /></Send.Provider>);
    expect(screen.getByTestId('failure-cause').textContent).toMatch(/blast/i);
    fireEvent.click(screen.getByRole('button', { name: /Undo/ })); fireEvent.click(screen.getByRole('button', { name: /Restart/ }));
    expect(onUndo).toHaveBeenCalled(); expect(onRestart).toHaveBeenCalled();
  });
});
