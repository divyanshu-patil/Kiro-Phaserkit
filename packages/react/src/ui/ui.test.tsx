// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Button, LevelCard, PauseMenu, SettingsPanel, StarRating, TouchPad, UiSoundContext, VictoryCard, WorldTabs } from './index.js';

afterEach(cleanup);
const prefs = { master: 0.8, music: 0.5, sfx: 0.8, muted: false };

describe('@phaserkit/react/ui', () => {
  it('SettingsPanel reports slider, mute and close changes', () => {
    const onChange = vi.fn(), onClose = vi.fn();
    render(<SettingsPanel audio={prefs} onChange={onChange} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('Music volume'), { target: { value: '20' } });
    expect(onChange).toHaveBeenLastCalledWith({ music: 0.2 });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onChange).toHaveBeenLastCalledWith({ muted: true });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });
  it('Escape closes settings and the dialog autofocuses its action (keyboard access)', () => {
    const onClose = vi.fn();
    render(<SettingsPanel audio={prefs} onChange={() => undefined} onClose={onClose} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Done' }));
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
  it('PauseMenu focuses Resume and fires each action', () => {
    const f = { r: vi.fn(), s: vi.fn(), q: vi.fn(), x: vi.fn() };
    render(<PauseMenu onResume={f.r} onSettings={f.s} onQuit={f.q} onRestart={f.x} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resume' }));
    for (const n of ['Resume', 'Restart', 'Settings', 'Quit to Menu']) fireEvent.click(screen.getByRole('button', { name: n }));
    Object.values(f).forEach((fn) => expect(fn).toHaveBeenCalledTimes(1));
  });
  it('VictoryCard shows stars and Next/Finish by hasNext', () => {
    const { rerender } = render(<VictoryCard stars={[true, false, true]} notes={['a', 'b', 'c']} hasNext onNext={() => undefined} onReplay={() => undefined} onMenu={() => undefined} />);
    expect(screen.getByLabelText('2 of 3 stars')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    rerender(<VictoryCard stars={[true, true, true]} hasNext={false} onNext={() => undefined} onReplay={() => undefined} onMenu={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Finish' })).toBeTruthy();
  });
  it('LevelCard is disabled when locked; WorldTabs select by click', () => {
    const open = vi.fn(), pick = vi.fn();
    render(<><LevelCard number={2} name="Locked" locked onClick={open} /><LevelCard number={1} name="Open" stars={2} onClick={open} />
      <WorldTabs tabs={[{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }]} selected={0} onSelect={pick} /></>);
    fireEvent.click(screen.getByRole('button', { name: /Level 2: Locked/ }));
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Level 1: Open/ }));
    expect(open).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('tab', { name: 'B' }));
    expect(pick).toHaveBeenCalledWith(1);
    expect(screen.getByRole('tab', { name: 'A' }).getAttribute('aria-selected')).toBe('true');
  });
  it('TouchPad sends directions and honours disabled', () => {
    const onMove = vi.fn();
    const { rerender } = render(<TouchPad onMove={onMove} />);
    fireEvent.click(screen.getByTestId('btn-left'));
    expect(onMove).toHaveBeenCalledWith('L');
    rerender(<TouchPad onMove={onMove} disabled />);
    fireEvent.click(screen.getByTestId('btn-up'));
    expect(onMove).toHaveBeenCalledTimes(1);
  });
  it('Button plays UI sounds through the context unless silent; StarRating labels itself', () => {
    const sound = vi.fn();
    render(<UiSoundContext.Provider value={sound}><Button>Go</Button><Button silent>Quiet</Button></UiSoundContext.Provider>);
    fireEvent.click(screen.getByRole('button', { name: 'Go' })); fireEvent.click(screen.getByRole('button', { name: 'Quiet' }));
    expect(sound).toHaveBeenCalledTimes(1); expect(sound).toHaveBeenCalledWith('click');
    render(<StarRating flags={[true, false, false]} />);
    expect(screen.getByLabelText('1 of 3 stars')).toBeTruthy();
  });
});
