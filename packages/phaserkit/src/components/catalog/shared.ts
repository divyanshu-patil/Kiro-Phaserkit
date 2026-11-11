// Shared component catalog: one definition per component, interpreted by every adapter.
// `visual.asset` is a LOGICAL id resolved by the default kit skin or a game skin.
import type { ComponentDef } from '../types.js';

const D = (id: string, name: string, category: ComponentDef['category'], kind: ComponentDef['kind'], rest: Omit<ComponentDef, 'id' | 'name' | 'category' | 'kind'>): ComponentDef => ({ id, name, category, kind, ...rest });
const anim = (frames: number[], fps: number) => ({ frames, fps, loop: true });
const channel = { channel: { type: 'string' as const, default: 'A' } };
const dir = (def: string) => ({ dir: { type: 'string' as const, values: ['U', 'D', 'L', 'R'], default: def } });

export const sharedComponents: ComponentDef[] = [
  D('floor', 'Floor', 'surface', 'tile', { tags: ['floor'], visual: { asset: 'floor' }, collision: { solid: false }, behaviors: [] }),
  D('wall', 'Wall', 'surface', 'tile', { tags: ['wall'], visual: { asset: 'wall' }, collision: { solid: true }, behaviors: [] }),
  D('cracked-wall', 'Cracked Wall', 'surface', 'tile', { tags: ['wall', 'breakable'], visual: { asset: 'cracked-wall' }, collision: { solid: true }, behaviors: [] }),
  D('fire', 'Fire', 'element', 'tile', {
    tags: ['fire', 'hot'], visual: { asset: 'fire', animations: { idle: anim([0, 1, 2, 3], 8) } }, collision: { solid: false },
    behaviors: [{ kind: 'hazard', params: { cause: 'fire' } }, { kind: 'reacts', params: { adjacentTag: 'water', into: 'floor' } }], events: ['ignited', 'extinguished'],
  }),
  D('water', 'Water', 'element', 'tile', {
    tags: ['water'], visual: { asset: 'water', animations: { idle: anim([0, 1, 2, 3], 4) } }, collision: { solid: false },
    behaviors: [{ kind: 'liquid', params: { fillInto: 'floor', drag: 0.4, buoyancy: 0.6 } }, { kind: 'reacts', params: { adjacentTag: 'freezer', into: 'ice' } }],
  }),
  D('ice', 'Ice', 'element', 'tile', {
    tags: ['ice', 'cold'], visual: { asset: 'ice', animations: { idle: anim([0, 1, 2, 3], 3) } }, collision: { solid: true, solidIn: { grid: false }, friction: 0.05 },
    behaviors: [{ kind: 'slide', params: { friction: 0.05 } }, { kind: 'reacts', params: { adjacentTag: 'fire', into: 'water' } }],
  }),
  D('brush', 'Dry Brush', 'surface', 'tile', {
    tags: ['flammable', 'brush'], visual: { asset: 'brush' }, collision: { solid: false },
    behaviors: [{ kind: 'reacts', params: { adjacentTag: 'fire', into: 'fire' } }],
  }),
  D('frost-vent', 'Frost Vent', 'element', 'tile', { tags: ['freezer', 'cold'], visual: { asset: 'frost-vent', animations: { idle: anim([0, 1], 3) } }, collision: { solid: true }, behaviors: [] }),
  D('spikes', 'Spikes', 'hazard', 'tile', { tags: ['hazard'], visual: { asset: 'spikes' }, collision: { solid: false }, behaviors: [{ kind: 'hazard', params: { cause: 'spikes' } }] }),

  D('crate', 'Crate', 'object', 'object', {
    tags: ['wood', 'flammable', 'weight', 'breakable'], visual: { asset: 'crate' }, collision: { solid: true, pushable: true, mass: 1, friction: 0.8 },
    behaviors: [{ kind: 'fills' }, { kind: 'reacts', params: { adjacentTag: 'fire', remove: true, into: 'fire' } }], events: ['pushed', 'burned', 'filled'],
  }),
  D('explosive-barrel', 'Explosive Barrel', 'object', 'object', {
    tags: ['explosive', 'weight'], visual: { asset: 'barrel' }, collision: { solid: true, pushable: true, mass: 1.4, friction: 0.7 },
    behaviors: [{ kind: 'explosive', params: { radius: 1, ignitedBy: ['laser'] } }, { kind: 'reacts', params: { adjacentTag: 'fire', ignite: true } }], events: ['ignited', 'exploded'],
  }),
  D('magnetic-object', 'Metal Crate', 'object', 'object', {
    tags: ['metal', 'weight'], visual: { asset: 'metal-crate' }, collision: { solid: true, pushable: true, mass: 1.6, friction: 0.8 },
    behaviors: [{ kind: 'magnetic' }, { kind: 'fills' }],
  }),
  D('magnet-block', 'Magnet', 'field', 'object', {
    tags: ['magnet'], visual: { asset: 'magnet', animations: { idle: anim([0, 1], 3) } }, collision: { solid: true },
    behaviors: [{ kind: 'magnet', params: { range: 3, polarity: 'attract' } }],
    properties: { polarity: { type: 'string', values: ['attract', 'repel'], default: 'attract' } },
  }),
  D('spring', 'Spring', 'mechanism', 'object', {
    tags: ['spring'], visual: { asset: 'spring', animations: { launch: { frames: [1, 0], fps: 12 } } }, collision: { solid: true, solidIn: { grid: false }, bounce: 1 },
    behaviors: [{ kind: 'launch', params: { power: 3 } }], properties: { ...dir('U') }, events: ['launched'],
  }),
  D('conveyor', 'Conveyor', 'mechanism', 'object', {
    tags: ['conveyor'], visual: { asset: 'conveyor', animations: { run: anim([0, 1, 2, 3], 10) } }, collision: { solid: true, solidIn: { grid: false } },
    behaviors: [{ kind: 'conveyor' }], properties: { ...dir('R'), speed: { type: 'number', default: 2, min: 1, max: 4 } },
  }),
  D('pressure-plate', 'Pressure Plate', 'mechanism', 'object', {
    tags: ['switch'], visual: { asset: 'plate' }, collision: { solid: false },
    behaviors: [{ kind: 'plate' }], properties: { ...channel }, events: ['plate_pressed', 'plate_released'],
  }),
  D('door', 'Door', 'mechanism', 'object', {
    tags: ['door'], visual: { asset: 'door' }, collision: { solid: true },
    behaviors: [{ kind: 'gate' }], properties: { ...channel }, events: ['door_opened', 'door_closed'],
  }),
  D('portal', 'Portal', 'mechanism', 'object', {
    tags: ['portal'], visual: { asset: 'portal', animations: { idle: anim([0, 1, 2, 3], 8) } }, collision: { solid: false },
    behaviors: [{ kind: 'teleports' }], properties: { ...channel }, events: ['teleported'],
  }),
  D('hazard', 'Hazard', 'hazard', 'object', {
    tags: ['hazard'], visual: { asset: 'spikes' }, collision: { solid: false },
    behaviors: [{ kind: 'hazard', params: { cause: 'hazard' } }],
  }),
  D('spark', 'Spark', 'collectible', 'object', {
    tags: ['collectible'], visual: { asset: 'spark', animations: { idle: anim([0, 1, 2, 3], 6) } }, collision: { solid: false },
    behaviors: [{ kind: 'collectible' }], events: ['collected'],
  }),
  // Grid-only energy components (platformer declares 'none' with a reason).
  D('laser-emitter', 'Laser Emitter', 'field', 'object', {
    tags: ['laser'], visual: { asset: 'emitter' }, collision: { solid: true }, behaviors: [{ kind: 'emits-beam' }], properties: { ...dir('R') },
    adapters: { platformer: 'none', reason: 'beam tracing is a discrete grid mechanic' },
  }),
  D('mirror', 'Mirror', 'field', 'object', {
    tags: ['mirror'], visual: { asset: 'mirror' }, collision: { solid: false }, behaviors: [{ kind: 'reflects' }],
    properties: { orient: { type: 'string', values: ['/', '\\'], default: '/' } },
    adapters: { platformer: 'none', reason: 'beam tracing is a discrete grid mechanic' },
  }),
  D('receiver', 'Receiver', 'mechanism', 'object', {
    tags: ['receiver'], visual: { asset: 'receiver' }, collision: { solid: true }, behaviors: [{ kind: 'receives' }], properties: { ...channel },
    adapters: { platformer: 'none', reason: 'beam tracing is a discrete grid mechanic' },
  }),
];
