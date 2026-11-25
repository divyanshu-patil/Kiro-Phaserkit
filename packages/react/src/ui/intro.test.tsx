// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, act, renderHook } from '@testing-library/react';
import { defaultIntros } from 'phaserkit/intros';
import { IntroCard, ObjectGuide, useSeenIntros } from './index.js';

afterEach(() => { cleanup(); localStorage.clear(); });
const spring = defaultIntros.spring!, barrel = defaultIntros['explosive-barrel']!;

describe('Feature: object-intros, cards', () => {
  it('IntroCard shows the sections, focuses Next and steps / skips', () => {
    const next = vi.fn(), skip = vi.fn();
    render(<IntroCard intro={barrel} step={1} total={2} onNext={next} onSkip={skip} />);
    expect(screen.getByRole('dialog', { name: 'New: Explosive Barrel' })).toBeTruthy();
    for (const t of ['What it is', 'How to use it', 'Watch out']) expect(screen.getByText(t)).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' })); expect(next).toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'Escape' }); expect(skip).toHaveBeenCalled();
    expect(screen.getByText('1 / 2')).toBeTruthy();
  });
  it('last card says Got it and has no skip button', () => {
    render(<IntroCard intro={spring} step={2} total={2} onNext={() => undefined} onSkip={() => undefined} />);
    expect(screen.getByRole('button', { name: 'Got it' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Skip intros' })).toBeNull();
  });
  it('ObjectGuide reopens a seen card', () => {
    render(<ObjectGuide intros={[spring, barrel]} onClose={() => undefined} />);
    fireEvent.click(screen.getByRole('button', { name: 'Spring' }));
    expect(screen.getByRole('dialog', { name: 'New: Spring' })).toBeTruthy();
  });
  it('useSeenIntros persists and survives bad storage data', () => {
    const { result, unmount } = renderHook(() => useSeenIntros('t:seen'));
    act(() => result.current[1](['spring', 'door']));
    expect([...result.current[0]]).toEqual(['spring', 'door']);
    unmount();
    expect(JSON.parse(localStorage.getItem('t:seen')!)).toEqual(['spring', 'door']);
    localStorage.setItem('t:seen', '{oops');
    const again = renderHook(() => useSeenIntros('t:seen'));
    expect(again.result.current[0].size).toBe(0);
  });
});
