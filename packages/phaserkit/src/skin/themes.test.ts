import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Scene } from 'phaser';
import { kitThemes, themeIds, isThemeId, themedTextureKey } from './themes.js';
import { applyTheme, currentTheme } from './loader.js';
import { textureFrames, type SkinTexture } from './skin-data.js';

const assets = join(import.meta.dirname!, '..', '..', 'assets');
const defaults: Record<SkinTexture, string> = {
  'kit-elements': 'generated/elements.png',
  'kit-dungeon': 'default/tilesets/dungeon/tiny-dungeon-tilemap_packed.png',
  'kit-platformer': 'default/tilesets/platformer/pixel-platformer-tilemap_packed.png',
  'kit-chars': 'default/characters/platformer/pixel-platformer-tilemap-characters_packed.png',
  'kit-bg': 'default/backgrounds/platformer/pixel-platformer-tilemap-backgrounds_packed.png',
};
const size = (file: string) => { const b = readFileSync(join(assets, file)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('Feature: theme-packs', () => {
  it('Property 1: every theme ships every kit sheet at the default size (same frame layout)', () => {
    for (const theme of themeIds.filter((t) => t !== 'default')) for (const [key, file] of Object.entries(defaults) as [SkinTexture, string][]) {
      expect(size(`themes/${theme}/${key}.png`), `${theme}/${key}`).toEqual(size(file));
      const [w, h] = size(file); const f = textureFrames[key];
      expect(w! % f.frameWidth + h! % f.frameHeight, key).toBe(0);
    }
  });

  it('Property 2: isThemeId accepts exactly the registered ids', () => {
    for (const id of themeIds) expect(isThemeId(id)).toBe(true);
    for (const bad of ['', 'Halloween', 'toString', 'constructor', 'neon', null, 3]) expect(isThemeId(bad)).toBe(false);
    expect(themeIds).toEqual(expect.arrayContaining(['default', 'halloween', 'frost']));
    for (const t of Object.values(kitThemes)) expect(t.label.length).toBeGreaterThan(0);
  });

  it('Property 3: applyTheme swaps pixel sources in place, restores defaults and is a no-op on repeat', () => {
    const updates: string[] = [];
    const tex = new Map<string, { source: [{ source: object; updateSource(img: object): void }]; getSourceImage(): object }>();
    const add = (key: string) => {
      const src = { source: { key } as object, updateSource(img: object) { updates.push(`${key}<-${(img as { key: string }).key}`); this.source = img; } };
      tex.set(key, { source: [src], getSourceImage: () => src.source });
    };
    for (const k of Object.keys(defaults)) { add(k); add(themedTextureKey(k, 'halloween')); }
    const scene = { textures: { exists: (k: string) => tex.has(k), get: (k: string) => tex.get(k)! } } as unknown as Scene;

    expect(currentTheme(scene)).toBe('default');
    applyTheme(scene, 'halloween');
    expect(updates).toContain('kit-dungeon<-kit-dungeon@halloween');
    expect(currentTheme(scene)).toBe('halloween');
    const n = updates.length;
    applyTheme(scene, 'halloween');
    expect(updates.length).toBe(n);
    applyTheme(scene, 'frost'); // frost sheets not loaded in this stub: falls back to the default art
    expect(updates.slice(n)).toContain('kit-dungeon<-kit-dungeon');
    const m = updates.length;
    applyTheme(scene, 'default'); // already showing the originals: no re-upload
    expect(updates.length).toBe(m);
  });
});
