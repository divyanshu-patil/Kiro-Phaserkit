// The ONLY app file that knows component ids: presentation overrides and the player-facing wording for causes.
import type { SkinEntry } from 'phaserkit/skin';

/** Per-component skin overrides on top of the kit's defaultSkin (exit hatch tile and so on). */
export const escapeSkin: Record<string, SkinEntry> = {};

const CAUSES: Record<string, string> = {
  fire: 'You walked into the flames.',
  spikes: 'Those spikes were sharper than they looked.',
  explosion: 'Caught in the blast.',
  hazard: 'Something nasty got you.',
};
export const causeMessage = (cause?: string): string => (cause && CAUSES[cause]) || 'Ember did not make it out.';
