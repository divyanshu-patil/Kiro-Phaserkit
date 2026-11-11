// Crypt Slide — Spooky Crypt Visual Skin.
// This is the ONLY file in apps/puzzle-game permitted to reference block IDs.
// Every other file in the application is generic and consumes block definitions
// through PhaserKit registry, schemas, and grid adapter state.

export interface BlockVisual {
  readonly color: number;
  readonly strokeColor: number;
  readonly glyph: string;
  readonly label: string;
}

export const ACTOR_VISUAL = {
  color: 0xf8fafc,
  strokeColor: 0x94a3b8,
  glyph: '👻',
  label: 'Ghost',
};

export const GOAL_VISUAL = {
  color: 0x38bdf8,
  strokeColor: 0x0284c7,
  glyph: '🚪',
  label: 'Crypt Exit',
};

export const FALLBACK_VISUAL: BlockVisual = {
  color: 0x334155,
  strokeColor: 0x64748b,
  glyph: '❓',
  label: 'Unknown',
};

const warnedBlocks = new Set<string>();

const CRYPT_SKIN: Record<string, BlockVisual> = {
  empty: {
    color: 0x1e293b,
    strokeColor: 0x0f172a,
    glyph: '',
    label: 'Stone Floor',
  },
  wall: {
    color: 0x0f172a,
    strokeColor: 0x334155,
    glyph: '🧱',
    label: 'Crypt Wall',
  },
  ice: {
    color: 0x0284c7,
    strokeColor: 0x38bdf8,
    glyph: '🧊',
    label: 'Frozen Mist',
  },
  spring: {
    color: 0x059669,
    strokeColor: 0x34d399,
    glyph: '🌀',
    label: 'Spectral Spring',
  },
  spikes: {
    color: 0x881337,
    strokeColor: 0xf43f5e,
    glyph: '☠️',
    label: 'Cursed Spikes',
  },
  'conveyor-right': {
    color: 0x581c87,
    strokeColor: 0xa855f7,
    glyph: '⏩',
    label: 'Phantom Flow East',
  },
  'conveyor-left': {
    color: 0x581c87,
    strokeColor: 0xa855f7,
    glyph: '⏪',
    label: 'Phantom Flow West',
  },
  fire: {
    color: 0x9a3412,
    strokeColor: 0xf97316,
    glyph: '🔥',
    label: 'Hellfire',
  },
  water: {
    color: 0x1e3a8a,
    strokeColor: 0x60a5fa,
    glyph: '💧',
    label: 'Holy Water',
  },
};

export function getBlockVisual(blockId: string): BlockVisual {
  const visual = CRYPT_SKIN[blockId];
  if (visual) {
    return visual;
  }
  if (!warnedBlocks.has(blockId)) {
    warnedBlocks.add(blockId);
    console.warn(`[CryptSkin] Unknown block id '${blockId}', using fallback visual`);
  }
  return FALLBACK_VISUAL;
}
