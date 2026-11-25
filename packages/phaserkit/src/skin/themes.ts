// Theme packs (pure data). A theme only changes pixels: every theme ships each kit sheet with the default frame layout,
// so skins, animation keys, frames, components and levels are shared by all themes. Spec: .kiro/specs/12-theme-packs.
export const kitThemes = {
  default: { label: 'Classic', description: 'The original Kenney dungeon and platformer art.', swatch: '#c9983f' },
  halloween: { label: 'Halloween', description: 'Night purple, pumpkins, jack-o\'-lanterns, candles and gravestones.', swatch: '#ff8a1f' },
  frost: { label: 'Frost', description: 'Frozen slate stone, frosted grass and icy skies.', swatch: '#8fd3ff' },
} as const satisfies Record<string, { label: string; description: string; swatch: string }>;

export type ThemeId = keyof typeof kitThemes;
export const themeIds = Object.keys(kitThemes) as ThemeId[];
export const isThemeId = (x: unknown): x is ThemeId => typeof x === 'string' && Object.hasOwn(kitThemes, x);
/** Texture key under which a theme's copy of a kit sheet is loaded (the live sheet keeps its plain key). */
export const themedTextureKey = (key: string, theme: ThemeId) => `${key}@${theme}`;
