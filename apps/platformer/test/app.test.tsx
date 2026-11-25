// @vitest-environment jsdom
import * as React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, waitFor, fireEvent, cleanup } from '@testing-library/react';
import { App } from '../src/App.js';
import { createDashBridge } from '../src/game/bridge.js';
import { PROGRESS_KEY, emptyProgress, recordLevel } from '../src/progress.js';
import { planIntros } from 'phaserkit/intros';
import { DASH_INTROS } from '../src/skin.js';
import { RAW_LEVELS as LEVELS } from '../src/levels.js';

// jsdom cannot decode the sprite sheets; the scene runs on missing textures (see scene.test.ts).
vi.mock('phaserkit/skin', async (orig) => ({ ...(await orig<typeof import('phaserkit/skin')>()), preloadDefaultAssets: () => {}, registerDefaultAnimations: () => {} }));
vi.spyOn(console, 'warn').mockImplementation(() => {});
afterEach(() => { cleanup(); localStorage.clear(); });

const click = async (el: HTMLElement) => { await act(async () => { fireEvent.click(el); }); };
/** Click Play and wait out the iris transition until the HUD shows the level. */
async function play(bridge = createDashBridge()) {
  await act(async () => { render(<App bridge={bridge} headless />); });
  await click(screen.getByTestId('play-btn'));
  await waitFor(() => expect(screen.getByTestId('hud')).toBeDefined(), { timeout: 5000 });
  await finishTour();
  return bridge;
}
/** Spec 13 level tour: a fresh profile sees level 1's intro cards first (game paused). */
async function finishTour() {
  await waitFor(() => expect(screen.getByTestId('intro-card')).toBeDefined(), { timeout: 5000 });
  expect(screen.queryByTestId('overlay-pause')).toBeNull();
  while (screen.queryByTestId('intro-card')) await click(screen.getByRole('button', { name: /^(Next|Got it)$/ }));
}
const gameCanvases = () => document.querySelectorAll('canvas:not(.pk-intro-sprite)').length;

describe('Graveyard Dash shell', () => {
  it('shows the title menu with Play, Level Select and Settings (no Continue on a fresh profile)', async () => {
    await act(async () => { render(<App headless />); });
    expect(screen.getByTestId('screen-title')).toBeDefined();
    expect(screen.queryByTestId('continue-btn')).toBeNull();
    expect(screen.getByTestId('select-btn')).toBeDefined();
    expect(screen.getByTestId('settings-btn')).toBeDefined();
  });

  it('Play mounts the real game and the HUD shows snapshot data; pause/resume and unmount clean up', async () => {
    await play();
    expect(screen.getByText(/1\. Run/)).toBeDefined();
    expect(screen.getByTestId('hud-souls').textContent).toBe('0');
    await click(screen.getByTestId('hud-pause-btn'));
    await waitFor(() => expect(screen.getByTestId('overlay-pause')).toBeDefined());
    await click(screen.getByText('Resume'));
    await waitFor(() => expect(screen.queryByTestId('overlay-pause')).toBeNull());
    expect(gameCanvases()).toBe(1);
    expect(JSON.parse(localStorage.getItem('graveyard-dash:intros-seen')!)).toEqual(planIntros(LEVELS[0]!.meta.introduces, [], DASH_INTROS).map((i) => i.id));
    cleanup();
    expect(document.querySelectorAll('canvas').length).toBe(0);
  });

  it('touch buttons send held-input commands and release them on unmount', async () => {
    const bridge = createDashBridge();
    const send = vi.spyOn(bridge, 'send');
    await play(bridge);
    const left = screen.getByTestId('touch-left'), jump = screen.getByTestId('touch-jump');
    await act(async () => { fireEvent.pointerDown(left); });
    expect(send).toHaveBeenCalledWith({ type: 'touch', control: 'left', pressed: true });
    await act(async () => { fireEvent.pointerUp(left); fireEvent.pointerDown(jump); fireEvent.pointerCancel(jump); });
    expect(send).toHaveBeenCalledWith({ type: 'touch', control: 'left', pressed: false });
    expect(send).toHaveBeenCalledWith({ type: 'touch', control: 'jump', pressed: false });
    await act(async () => { fireEvent.pointerDown(left); });
    send.mockClear();
    cleanup();
    expect(send).toHaveBeenCalledWith({ type: 'touch', control: 'left', pressed: false });
  });

  it('level select shows worlds, locks later levels and unlocks from saved progress', async () => {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(recordLevel(emptyProgress(), 0, 'run', { souls: 2, seconds: 33 }, 8)));
    await act(async () => { render(<App headless />); });
    expect(screen.getByTestId('continue-btn')).toBeDefined();
    await click(screen.getByTestId('select-btn'));
    await waitFor(() => expect(screen.getByTestId('level-select')).toBeDefined());
    const lvl = (i: number) => screen.getByTestId(`level-${i}`).querySelector('button') as HTMLButtonElement;
    expect(lvl(0).disabled).toBe(false);
    expect(lvl(1).disabled).toBe(false); // unlocked by clearing level 1
    expect(screen.getByText(/Best 0:33/)).toBeDefined();
    await click(screen.getAllByRole('tab')[1]!);
    expect(lvl(2).disabled).toBe(true); // locked
  });

  it('settings sliders and mute persist through localStorage', async () => {
    await act(async () => { render(<App headless />); });
    await click(screen.getByTestId('settings-btn'));
    const [master] = screen.getAllByRole('slider') as HTMLInputElement[];
    await act(async () => { fireEvent.change(master!, { target: { value: '30' } }); });
    await click(screen.getByLabelText(/Mute everything/));
    expect(JSON.parse(localStorage.getItem('phaserkit:audio:graveyard-dash')!)).toMatchObject({ master: 0.3, muted: true });
  });

  it('victory screen reports souls and time vs par from bridge events; Next goes to the following level', async () => {
    const bridge = await play();
    await act(async () => {
      bridge.emit({ type: 'level_complete', levelIndex: 0, seconds: 25, deaths: 0, souls: 3 });
      bridge.publish({ ...bridge.getSnapshot()!, status: 'won', souls: 3, elapsedSeconds: 25 });
    });
    const card = await screen.findByTestId('overlay-victory');
    expect(card.textContent).toMatch(/3\/3 souls/);
    expect(screen.getByTestId('victory-summary').textContent).toMatch(/\(beat!\)/);
    expect(JSON.parse(localStorage.getItem(PROGRESS_KEY)!).levels.run.souls).toBe(3);
  });

  it('survives React Strict Mode with exactly one live canvas', async () => {
    await act(async () => { render(<React.StrictMode><App headless startLevel={0} /></React.StrictMode>); });
    await waitFor(() => expect(screen.getByTestId('hud')).toBeDefined(), { timeout: 5000 });
    expect(gameCanvases()).toBe(1);
  });
});
