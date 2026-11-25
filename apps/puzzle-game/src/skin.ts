// The ONLY app file that knows component ids: presentation overrides and the player-facing wording for causes.
import type { SkinEntry } from 'phaserkit/skin';
import { defaultIntros, mergeIntros } from 'phaserkit/intros';

/** Per-component skin overrides on top of the kit's defaultSkin (exit hatch tile and so on). */
export const escapeSkin: Record<string, SkinEntry> = {};

const CAUSES: Record<string, string> = {
  fire: 'You walked into the flames.',
  spikes: 'Those spikes were sharper than they looked.',
  explosion: 'Caught in the blast.',
  hazard: 'Something nasty got you.',
};
export const causeMessage = (cause?: string): string => (cause && CAUSES[cause]) || 'Ember did not make it out.';

/** Intro id for the exit stairs (not a component: the view's goal sprite). */
export const GOAL_INTRO = 'exit';
/** Object intro cards: the kit's defaults plus the exit. Levels list what they introduce in `meta.introduces`. */
export const ESCAPE_INTROS = mergeIntros(defaultIntros, {
  [GOAL_INTRO]: { name: 'Exit Stairs', asset: 'exit', demo: 'pulse', what: 'The way out of the room.', how: 'Walk onto it to finish the level.', watch: 'Grab the sparks first if you want every star.' },
});
