import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { defaultSounds } from 'phaserkit/audio';
import { DASH_AUDIO_MAP, DASH_EVENTS } from '../src/game/audio.js';
import { BOSS_MUSIC, MENU_MUSIC, WORLD_MUSIC } from '../src/skin.js';

const sounds = new Set(defaultSounds.map((s) => s.id));

describe('Graveyard Dash audio map', () => {
  it('maps every gameplay/UI event to a registered sound', () => {
    for (const ev of DASH_EVENTS) {
      const hit = DASH_AUDIO_MAP[ev];
      expect(hit, `event ${ev} is unmapped`).toBeTruthy();
      for (const id of [hit!].flat()) expect(sounds.has(id), `${ev} -> ${id}`).toBe(true);
    }
  });
  it('every mapped sound exists and every scene signal() name is a known event', () => {
    for (const [ev, v] of Object.entries(DASH_AUDIO_MAP)) for (const id of [v].flat()) expect(sounds.has(id), `${ev} -> ${id}`).toBe(true);
    const known = new Set<string>(DASH_EVENTS);
    const dir = new URL('../src/game/', import.meta.url);
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      const src = readFileSync(new URL(f, dir), 'utf8');
      for (const m of src.matchAll(/signal\('(\w+)'\)/g)) expect(known.has(m[1]!), `${f}: signal('${m[1]}')`).toBe(true);
    }
  });
  it('has music for the menu, every world and the boss', () => {
    for (const id of [MENU_MUSIC, BOSS_MUSIC, ...Object.values(WORLD_MUSIC)]) expect(sounds.has(id), id).toBe(true);
    expect(Object.keys(WORLD_MUSIC)).toHaveLength(4);
  });
});
