// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ThemeSwitcher, useKitTheme, THEME_STORAGE_KEY } from './index.js';

afterEach(() => { cleanup(); localStorage.clear(); delete document.documentElement.dataset.pkTheme; });

function Harness({ onTheme }: { onTheme?: (t: string) => void }) {
  const [theme, setTheme] = useKitTheme();
  return <ThemeSwitcher value={theme} onChange={(t) => { setTheme(t); onTheme?.(t); }} />;
}

describe('Feature: theme-packs, theme switcher', () => {
  it('lists every theme as a labelled radio and marks the current one', () => {
    render(<Harness />);
    expect(screen.getByRole('group', { name: 'Theme' })).toBeTruthy();
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['default', 'halloween', 'frost']);
    expect((screen.getByRole('radio', { name: 'Classic' }) as HTMLInputElement).checked).toBe(true);
    expect(document.documentElement.dataset.pkTheme).toBe('default');
  });

  it('switching sets data-pk-theme, persists and reports the choice', () => {
    const seen: string[] = [];
    render(<Harness onTheme={(t) => seen.push(t)} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Halloween' }));
    expect(document.documentElement.dataset.pkTheme).toBe('halloween');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('halloween');
    expect(seen).toEqual(['halloween']);
  });

  it('restores a saved theme and ignores an unknown saved value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'frost');
    const { unmount } = render(<Harness />);
    expect((screen.getByRole('radio', { name: 'Frost' }) as HTMLInputElement).checked).toBe(true);
    unmount();
    localStorage.setItem(THEME_STORAGE_KEY, 'neon');
    render(<Harness />);
    expect((screen.getByRole('radio', { name: 'Classic' }) as HTMLInputElement).checked).toBe(true);
  });
});
