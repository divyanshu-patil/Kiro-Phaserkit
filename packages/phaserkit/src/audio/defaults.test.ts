import { describe, it, expect } from 'vitest';
import { defaultAudioMap, defaultSounds } from './index.js';
import { musicPatterns, synthRecipes, kenneyFiles } from './synth-recipes.js';

describe('default audio data', () => {
  const ids = new Set(defaultSounds.map((s) => s.id));
  it('every mapped sound id exists', () => {
    for (const [ev, v] of Object.entries(defaultAudioMap)) for (const id of [v].flat()) expect(ids.has(id), `${ev} -> ${id}`).toBe(true);
  });
  it('every synth/file source resolves', () => {
    const recipes = new Set(synthRecipes.map((r) => r.id)), pats = new Set(musicPatterns.map((p) => p.id)), files = new Set<string>(kenneyFiles);
    for (const s of defaultSounds) {
      if ('synth' in s.source) expect(recipes.has(s.source.synth) || pats.has(s.source.synth), s.id).toBe(true);
      else expect(files.has(s.source.file), s.id).toBe(true);
    }
  });
  it('has the required sfx and music ids', () => {
    for (const id of ['step', 'push', 'slide', 'ignite', 'water', 'freeze', 'ice-break', 'explosion', 'plate', 'door', 'portal', 'collect', 'puzzle-complete', 'victory', 'fail', 'ui-hover', 'ui-click', 'land', 'damage', 'enemy-defeat', 'crate-scrape', 'spring', 'hazard-sizzle', 'checkpoint', 'death', 'respawn', 'menu', 'cellar', 'frost', 'foundry', 'sanctum', 'graveyard-1', 'graveyard-2', 'graveyard-3', 'graveyard-4', 'boss']) expect(ids.has(id), id).toBe(true);
  });
  it('music patterns have equal lane lengths and music is on the music bus', () => {
    for (const p of musicPatterns) { expect(p.bass.length).toBe(p.lead.length); expect(p.arp.length).toBe(p.lead.length); expect(defaultSounds.find((s) => s.id === p.id)?.bus).toBe('music'); }
  });
});
