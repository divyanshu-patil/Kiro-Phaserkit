// Live skin selection: per-component overrides go through the real skin override APIs (createPlatformerRuntime `skin`, createGridView `skin`).
import type { ComponentRegistry } from 'phaserkit/components';
import { defaultSkin, type SkinEntry, type SkinTexture } from 'phaserkit/skin';

export interface SkinChoice { texture?: SkinTexture; frame?: number; tint?: number; scale?: number }
export interface SkinState { overrides: Record<string, SkinChoice> }

export const initialSkin = (): SkinState => ({ overrides: {} });

const merged = (s: SkinState): Record<string, SkinChoice> => {
  const out: Record<string, SkinChoice> = {};
  for (const [k, v] of Object.entries(s.overrides)) if (Object.keys(v).length) out[k] = v;
  return out;
};
const clears = (c: SkinChoice) => c.texture !== undefined || c.frame !== undefined;

/** Partial entries for `createPlatformerRuntime(scene, { skin })`. Changing the frame clears anims/states that point at the old frames. */
export function platformerSkin(s: SkinState): Record<string, Partial<SkinEntry>> {
  return Object.fromEntries(Object.entries(merged(s)).map(([id, c]) => [id, { ...c, ...(clears(c) ? { anims: {}, states: {} } : {}) }]));
}

/** Full entries for `createGridView(scene, state, { skin })`. */
export function gridSkin(s: SkinState, registry: ComponentRegistry): Record<string, SkinEntry> {
  const out: Record<string, SkinEntry> = {};
  for (const [id, c] of Object.entries(merged(s))) {
    const base = defaultSkin.grid[id] ?? defaultSkin.grid[registry.get(id)?.visual.asset ?? ''] ?? defaultSkin.grid.crate;
    out[id] = { ...base, ...c, ...(clears(c) ? { anims: {}, states: {} } : {}) };
  }
  return out;
}

const hex = (n: number) => `0x${n.toString(16).padStart(6, '0')}`;
const fmt = (c: SkinChoice & { anims?: object; states?: object }) => `{ ${Object.entries(c).map(([k, v]) => `${k}: ${k === 'tint' ? hex(v as number) : typeof v === 'string' ? `'${v}'` : JSON.stringify(v)}`).join(', ')} }`;

export function generateSkinCode(s: SkinState, adapter: 'grid' | 'platformer'): string {
  const entries = Object.entries(platformerSkin(s));
  if (!entries.length) return '// no overrides: the default skin is used\n';
  if (adapter === 'platformer') {
    return `createPlatformerRuntime(this, {\n  registry,\n  skin: {\n${entries.map(([id, c]) => `    '${id}': ${fmt(c)},`).join('\n')}\n  },\n});`;
  }
  return `import { defaultSkin } from 'phaserkit/skin';\n\ncreateGridView(this, state, {\n  registry,\n  skin: {\n${entries.map(([id, c]) => `    '${id}': { ...defaultSkin.grid['${id}'], ...${fmt(c)} },`).join('\n')}\n  },\n});`;
}

/** The sprite a component is drawn with under a skin state (for the painter and previews): override first, then the default platformer entry. */
export function spriteOf(registry: ComponentRegistry, id: string, s: SkinState): { texture: SkinTexture; frame: number; tint?: number } | undefined {
  const def = registry.get(id);
  if (!def) return undefined;
  const base = defaultSkin.platformer[id] ?? defaultSkin.platformer[def.visual.asset];
  const o = merged(s)[id];
  const texture = o?.texture ?? base?.texture;
  const frame = o?.frame ?? base?.frame;
  return texture !== undefined && frame !== undefined ? { texture, frame, tint: o?.tint } : undefined;
}
