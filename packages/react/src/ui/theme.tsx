// Theme switching for the UI kit (React only). The choice persists in localStorage and is mirrored on
// <html data-pk-theme>, which ui.css uses to override the --pk-* tokens. Games forward it to Phaser over their bridge.
import * as React from 'react';
import { kitThemes, themeIds, isThemeId, type ThemeId } from 'phaserkit/skin';

export const THEME_STORAGE_KEY = 'phaserkit:theme';

function readTheme(fallback: ThemeId): ThemeId {
  try { const v = globalThis.localStorage?.getItem(THEME_STORAGE_KEY); return isThemeId(v) ? v : fallback; } catch { return fallback; }
}

/** `[theme, setTheme]`, persisted and reflected on the document root. */
export function useKitTheme(fallback: ThemeId = 'default'): [ThemeId, (t: ThemeId) => void] {
  const [theme, setTheme] = React.useState<ThemeId>(() => readTheme(fallback));
  React.useEffect(() => {
    const root = globalThis.document?.documentElement;
    if (root) root.dataset.pkTheme = theme;
    try { globalThis.localStorage?.setItem(THEME_STORAGE_KEY, theme); } catch { /* storage blocked: keep the in-memory choice */ }
  }, [theme]);
  return [theme, setTheme];
}

/** Labelled radio group of the kit themes (arrow keys move between options natively). */
export function ThemeSwitcher({ value, onChange, compact }: { value: ThemeId; onChange: (t: ThemeId) => void; compact?: boolean }) {
  const name = React.useId();
  return (
    <fieldset className={`pk-themes ${compact ? 'pk-themes-compact' : ''}`} data-testid="theme-switcher">
      <legend>Theme</legend>
      {themeIds.map((id) => (
        <label key={id} className="pk-theme" title={kitThemes[id].description}>
          <input type="radio" name={name} value={id} checked={value === id} onChange={() => onChange(id)} />
          <span className="pk-theme-swatch" style={{ background: kitThemes[id].swatch }} aria-hidden="true" />
          <span>{kitThemes[id].label}</span>
        </label>
      ))}
    </fieldset>
  );
}
