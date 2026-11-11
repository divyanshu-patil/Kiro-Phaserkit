// Platformer adapter entry point.
// The pure resolver and Phaser glue arrive with spec 04; the interaction tick
// that the glue will consume is already exported here.

export { createInteractionTicker } from './interaction.js';
export type { InteractionTicker } from './interaction.js';
