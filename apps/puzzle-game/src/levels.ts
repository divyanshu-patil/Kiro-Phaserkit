/// <reference types="vite/client" />
// Elemental Escape campaign loader: every levels/*.json (v2 grid level), grouped into worlds.
import { parseGridLevel, type GridLevel } from 'phaserkit';

export interface LevelEntry { id: string; index: number; world: number; level: GridLevel }
export interface WorldEntry { id: string; name: string; theme: string; levels: LevelEntry[] }

const files = import.meta.glob('./levels/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

const THEMES: { name: string; theme: string }[] = [
  { name: 'Cinder Cellar', theme: 'warm brick' },
  { name: 'Frost Vault', theme: 'blue stone' },
  { name: 'Powder Foundry', theme: 'dark red' },
  { name: 'Arc Sanctum', theme: 'violet' },
];

const levels: LevelEntry[] = Object.keys(files).sort().map((path) => {
  const id = path.replace(/^.*\//, '').replace(/\.json$/, '');
  const m = /^w(\d+)-l(\d+)-/.exec(id);
  if (!m) throw new Error(`Bad level file name: ${id}`);
  return { id, index: Number(m[2]), world: Number(m[1]), level: parseGridLevel(files[path]) };
}).sort((a, b) => a.index - b.index);

const worlds: WorldEntry[] = THEMES.map((t, i) => ({
  id: `world-${i + 1}`, name: t.name, theme: t.theme, levels: levels.filter((l) => l.world === i + 1),
}));

export const campaign = { worlds, levels };
