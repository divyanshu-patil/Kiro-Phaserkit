// React <-> Phaser protocol for the playground previews. Pure types and data (no Phaser import), so the page shell stays light.
import type { ComponentRegistry } from 'phaserkit/components';
import type { Layout } from '../lib/layout.js';
import type { SkinState } from '../lib/skin.js';
import type { ThemeId } from 'phaserkit/skin';

export type Dir = 'U' | 'D' | 'L' | 'R';
export type TriggerId =
  | 'barrel-explode' | 'spring-launch' | 'plate-press' | 'plate-release' | 'plate-hold'
  | 'conveyor-drop' | 'conveyor-reverse' | 'crystal-power' | 'crystal-attract' | 'crystal-repel';

export interface TriggerDef { id: TriggerId; comp: string; label: string; adapters: Array<'grid' | 'platformer'>; hint: string }
export const triggers: TriggerDef[] = [
  { id: 'barrel-explode', comp: 'explosive-barrel', label: 'Explode barrel', adapters: ['grid', 'platformer'], hint: 'sets props.ignited; the explosive behavior does the rest' },
  { id: 'spring-launch', comp: 'spring', label: 'Launch spring', adapters: ['grid', 'platformer'], hint: 'platformer: drops a crate on it; grid: steps the hero onto it' },
  { id: 'plate-press', comp: 'pressure-plate', label: 'Press plate', adapters: ['grid', 'platformer'], hint: 'puts a crate on the first plate' },
  { id: 'plate-release', comp: 'pressure-plate', label: 'Release plate', adapters: ['grid', 'platformer'], hint: 'removes the crates this panel added' },
  { id: 'plate-hold', comp: 'pressure-plate', label: 'Hold channel (toggle)', adapters: ['platformer'], hint: 'rt.setPower(channel, on): game-level power, platformer runtime only' },
  { id: 'conveyor-drop', comp: 'conveyor', label: 'Drop crate on belt', adapters: ['grid', 'platformer'], hint: 'spawns a crate on the first belt' },
  { id: 'conveyor-reverse', comp: 'conveyor', label: 'Reverse belt', adapters: ['grid', 'platformer'], hint: 'flips props.dir on every conveyor, live' },
  { id: 'crystal-power', comp: 'charged-crystal', label: 'Power mode', adapters: ['grid', 'platformer'], hint: 'polarity = power: plates inside the radius are energised' },
  { id: 'crystal-attract', comp: 'charged-crystal', label: 'Attract metal', adapters: ['grid', 'platformer'], hint: 'polarity = attract, drops a metal crate inside the radius' },
  { id: 'crystal-repel', comp: 'charged-crystal', label: 'Repel metal', adapters: ['grid', 'platformer'], hint: 'polarity = repel, drops a metal crate inside the radius' },
];

export type PreviewCommand =
  | { type: 'load'; layout: Layout; registry: ComponentRegistry; skin: SkinState }
  | { type: 'trigger'; id: TriggerId }
  | { type: 'props'; comp: string; props: Record<string, unknown> }
  | { type: 'move'; dir: Dir }
  | { type: 'wait' }
  /** Kit theme pack: swaps the sheets in place (no rebuild). */
  | { type: 'theme'; theme: ThemeId };
export type PreviewEvent = { type: 'log'; text: string } | { type: 'ready' };
export interface PreviewSnapshot { adapter: 'grid' | 'platformer'; objects: number; status: string; turn?: number }
export const PREVIEW = { width: 512, height: 320, tile: 32 } as const;

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
