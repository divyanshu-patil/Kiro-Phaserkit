// Object intros (pure data + planning). The first time a level introduces an object, a game can show its card and highlight
// it in the world. Games add or reword entries with `mergeIntros`. Spec: .kiro/specs/13-object-intros.

export type IntroDemo = 'bounce' | 'burst' | 'teleport' | 'pull' | 'slide' | 'press' | 'open' | 'flicker' | 'pulse' | 'push' | 'float' | 'none';

export interface IntroSprite { texture: string; frame: number; frames?: number[]; fps?: number }
export interface IntroDef {
  /** Component id (or a game-specific id such as an enemy kind) as listed in a level's `introduces`. */
  id: string;
  name: string;
  /** Logical skin asset id for the preview sprite (resolved by the default skin). */
  asset?: string;
  /** Explicit sprite (texture key + frame) for objects without a skin asset, e.g. enemies. */
  sprite?: IntroSprite;
  what: string;
  how: string;
  watch?: string;
  demo: IntroDemo;
}

const d = (id: string, name: string, asset: string, demo: IntroDemo, what: string, how: string, watch?: string): IntroDef => ({ id, name, asset, demo, what, how, ...(watch ? { watch } : {}) });

/** Default cards for the shared component catalog (plain, player-facing language). */
export const defaultIntros: Record<string, IntroDef> = Object.fromEntries([
  d('floor', 'Floor', 'floor', 'none', 'Plain ground.', 'Walk on it.'),
  d('wall', 'Wall', 'wall', 'none', 'Solid stone.', 'Nothing gets through. Use it to stop sliding things.'),
  d('cracked-wall', 'Cracked Wall', 'cracked-wall', 'burst', 'A weak wall.', 'An explosion next to it breaks it open.', 'Only blasts break it; pushing does nothing.'),
  d('fire', 'Fire', 'fire', 'flicker', 'Burning flames.', 'Put it out with water, or use it to melt ice and light fuses.', 'Touching it hurts. It spreads to dry brush and wooden crates.'),
  d('water', 'Water', 'water', 'float', 'A pool of water.', 'Push a crate in to fill it. It puts out fire.', 'Frost turns it into ice.'),
  d('ice', 'Ice', 'ice', 'slide', 'Slippery ice.', 'Step on it and you slide until something stops you.', 'Plan where you will stop before you step on.'),
  d('brush', 'Dry Brush', 'brush', 'flicker', 'Dry, flammable plants.', 'Fire spreads through it quickly.', 'A spark can turn it into a wall of flame.'),
  d('frost-vent', 'Frost Vent', 'frost-vent', 'pulse', 'A vent breathing cold air.', 'It freezes the water next to it into ice.', 'Fresh ice means a new slide path.'),
  d('spikes', 'Spikes', 'spikes', 'pulse', 'Sharp spikes.', 'Go around or over them.', 'Touching them is deadly.'),
  d('hazard', 'Hazard', 'spikes', 'pulse', 'Something dangerous.', 'Avoid it.', 'Touching it is deadly.'),
  d('crate', 'Crate', 'crate', 'push', 'A wooden crate.', 'Walk into it to push it. It can hold a plate down or fill water.', 'It burns, and it cannot be pulled back.'),
  d('explosive-barrel', 'Explosive Barrel', 'barrel', 'burst', 'A barrel full of powder.', 'Push it, then light it with fire. The blast breaks cracked walls.', 'Stand clear: the blast hurts you too and sets off other barrels.'),
  d('magnetic-object', 'Metal Crate', 'metal-crate', 'pull', 'A heavy metal crate.', 'Push it like a crate. Magnets pull it.', 'It does not burn.'),
  d('magnet-block', 'Magnet', 'magnet', 'pull', 'A strong magnet.', 'It pulls metal crates toward it in a line.', 'Metal moves on its own when the magnet can reach it.'),
  d('spring', 'Spring', 'spring', 'bounce', 'A coiled spring.', 'Step on it to be launched upward.', 'Look where you will land before you jump on.'),
  d('conveyor', 'Conveyor', 'conveyor', 'slide', 'A moving belt.', 'It carries you and objects along its arrows.', 'It keeps moving even when you stand still.'),
  d('pressure-plate', 'Pressure Plate', 'plate', 'press', 'A switch in the floor.', 'Stand on it or leave a crate on it to power its door.', 'Step off and the door closes again.'),
  d('door', 'Door', 'door', 'open', 'A locked door.', 'It opens while its pressure plate (or receiver) is powered.', 'It closes when the power stops.'),
  d('portal', 'Portal', 'portal', 'teleport', 'A pair of linked portals.', 'Enter one and come out of the other, still moving the same way.', 'Crates and barrels travel through too.'),
  d('spark', 'Spark', 'spark', 'float', 'A glowing collectible.', 'Touch it to collect it.', 'Collect them all for a better rating.'),
  d('laser-emitter', 'Laser Emitter', 'emitter', 'flicker', 'A machine that fires a beam.', 'Aim the beam at a receiver using mirrors.', 'Crates block the beam.'),
  d('mirror', 'Mirror', 'mirror', 'pulse', 'An angled mirror.', 'It turns a laser beam by 90 degrees. Push it to re-aim.', 'Which way it turns depends on its angle.'),
  d('receiver', 'Receiver', 'receiver', 'pulse', 'A beam target.', 'Hit it with a laser to power its door.', 'It turns off when the beam is blocked.'),
  d('charged-crystal', 'Charged Crystal', 'crystal', 'pulse', 'A crystal full of charge.', 'It powers plates near it, or attracts or repels metal.', 'Its effect reaches a few tiles in every direction.'),
].map((i) => [i.id, i]));

/** Shallow-merge per id: override fields win, new ids are added (a game's own enemies, props, wording). */
export function mergeIntros(base: Record<string, IntroDef>, overrides: Record<string, Partial<IntroDef> & { name?: string }>): Record<string, IntroDef> {
  const out: Record<string, IntroDef> = { ...base };
  for (const [id, o] of Object.entries(overrides)) {
    const merged = { ...out[id], ...o, id } as IntroDef;
    if (merged.name && merged.what && merged.how && merged.demo) out[id] = merged;
  }
  return out;
}

/** Intros to show for a level: defined, not yet seen, in `introduces` order, no duplicates. */
export function planIntros(introduces: readonly string[], seen: Iterable<string>, intros: Record<string, IntroDef> = defaultIntros): IntroDef[] {
  const skip = new Set(seen), out: IntroDef[] = [];
  for (const id of introduces) {
    const def = Object.hasOwn(intros, id) ? intros[id] : undefined;
    if (!def || skip.has(id)) continue;
    skip.add(id); out.push(def);
  }
  return out;
}
