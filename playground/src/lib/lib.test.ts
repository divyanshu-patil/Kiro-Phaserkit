import { describe, expect, it } from 'vitest';
import { createScene, parseGridLevel, resolveTurn } from 'phaserkit';
import { createDefaultComponentRegistry } from 'phaserkit/components';
import { buildCatalog, reactionRows } from './catalog.js';
import { createConfiguredRegistry, generateRegistryCode, generateScene, inspectableParams } from './configure.js';
import { countCodeLines, extractBalanced } from './extract.js';
import { tokenize } from './highlight.js';
import { COLS, ROWS, defaultLayout, paint, parseLayout, setInstanceProps, toGridLevel, toPlatformerArgs } from './layout.js';
import { toolNames } from './mcp.js';
import { gridSkin, initialSkin, platformerSkin, generateSkinCode } from './skin.js';
import { searchPages, type PageMeta } from './search.js';
import { parseHash } from './router.js';
import { changedLines } from '../playground/LiveCode.js';
import { turboBehavior } from '../snippets/custom-behavior.js';

const registry = createDefaultComponentRegistry();

describe('catalog generation', () => {
  const catalog = buildCatalog(registry);
  it('has exactly one entry per registered component', () => {
    expect(catalog.map((c) => c.id)).toEqual(registry.list().map((c) => c.id));
  });
  it('resolves a real skin sprite for every component that has a visual in the default skin', () => {
    for (const c of catalog.filter((x) => x.adapters.grid && x.adapters.platformer)) expect(c.sprites.length, c.id).toBeGreaterThan(0);
  });
  it('reports adapter support and behaviors from the registry', () => {
    const laser = catalog.find((c) => c.id === 'laser-emitter')!;
    expect(laser.adapters).toMatchObject({ grid: true, platformer: false });
    expect(laser.adapters.reason).toBeTruthy();
    expect(catalog.find((c) => c.id === 'spring')!.behaviors[0].resolved).toEqual({ power: 3 });
  });
  it('lists reacts rules', () => { expect(reactionRows(registry).some((r) => r.component === 'fire' && r.adjacentTag === 'water')).toBe(true); });
});

describe('search index', () => {
  const pages: PageMeta[] = [
    { path: '/a', title: 'Grid adapter', group: 'Adapters', headings: [{ id: 'turn', text: 'Turn resolution' }] },
    { path: '/b', title: 'Audio', group: 'Guides', summary: 'sounds', headings: [{ id: 'turn-sounds', text: 'Turn sounds' }] },
  ];
  it('ranks title matches over heading matches and returns anchors', () => {
    const hits = searchPages(pages, 'grid');
    expect(hits[0]).toMatchObject({ path: '/a', title: 'Grid adapter' });
    expect(searchPages(pages, 'turn res')[0]).toMatchObject({ path: '/a', anchor: 'turn' });
  });
  it('requires all terms and handles empty queries', () => { expect(searchPages(pages, 'grid sounds')).toEqual([]); expect(searchPages(pages, '  ')).toEqual([]); });
});

describe('small pure helpers', () => {
  it('extractBalanced returns the full braced block', () => {
    expect(extractBalanced('a = { x: { y: 1 }, z: 2 }; b', 'a =')).toBe('a = { x: { y: 1 }, z: 2 }');
    expect(extractBalanced('nothing', 'a')).toBeUndefined();
  });
  it('countCodeLines ignores blanks and comments', () => { expect(countCodeLines('// c\n\nconst a = 1;\n/* x\n y */\nconst b = 2;')).toBe(2); });
  it('tokenizer classifies', () => { expect(tokenize("const a = 'x'; // hi").map((t) => t.type)).toEqual(expect.arrayContaining(['keyword', 'string', 'comment'])); });
  it('parses hash routes', () => { expect(parseHash('#/x#y')).toEqual({ path: '/x', anchor: 'y' }); expect(parseHash('')).toEqual({ path: '/', anchor: undefined }); });
  it('mcp tool names are read from registerTool calls', () => { expect(toolNames(["server.registerTool(\n 'list_blocks', {})", "x.registerTool('check_block',"])).toEqual(['list_blocks', 'check_block']); });
  it('changedLines flags only new lines', () => { expect([...changedLines('a\nb', 'a\nc')]).toEqual([1]); });
});

describe('shared layout', () => {
  it('default layout is 16x10 and loads in BOTH adapters from the same data', () => {
    const l = defaultLayout();
    expect(l.tiles).toHaveLength(ROWS); expect(l.tiles.every((r) => r.length === COLS)).toBe(true);
    const scene = createScene(toGridLevel(l, registry), registry);
    expect(scene.objects.length).toBe(l.objects.length);
    expect(toPlatformerArgs(l, registry).objects.length).toBe(l.objects.length);
    expect(() => parseGridLevel(toGridLevel(l, registry))).not.toThrow();
    expect(resolveTurn(scene, 'R', registry).scene.turn).toBe(1);
  });
  it('platformer export drops components without a platformer handler, grid keeps them', () => {
    const l = paint(defaultLayout(), 2, 2, registry.require('laser-emitter'), { dir: 'R' });
    expect(toPlatformerArgs(l, registry).objects.some((o) => o.comp === 'laser-emitter')).toBe(false);
    expect(createScene(toGridLevel(l, registry), registry).objects.some((o) => o.c === 'laser-emitter')).toBe(true);
  });
  it('paint places terrain, objects and erases; spawn/goal cells keep their marker', () => {
    let l = paint(defaultLayout(), 4, 4, registry.require('ice'));
    expect(l.tiles[4][4]).toBe('I');
    l = paint(l, 5, 5, registry.require('crate'));
    expect(l.objects.some((o) => o.c === 'crate' && o.x === 5 && o.y === 5)).toBe(true);
    l = paint(l, 5, 5, null);
    expect(l.objects.some((o) => o.x === 5 && o.y === 5)).toBe(false);
    expect(paint(l, l.spawn.x, l.spawn.y, registry.require('crate'))).toBe(l);
    expect(setInstanceProps(l, 'conveyor', { speed: 4 }).objects.filter((o) => o.c === 'conveyor').every((o) => o.props.speed === 4)).toBe(true);
  });
  it('parseLayout validates', () => { expect(() => parseLayout({ tiles: [] })).toThrow(); expect(parseLayout(JSON.parse(JSON.stringify(defaultLayout())))).toBeTruthy(); });
});

describe('configured registry and generated code', () => {
  it('param overrides change resolved params without mutating the base', () => {
    const { registry: r, errors } = createConfiguredRegistry(registry, { spring: { launch: { power: 6 } } });
    expect(errors).toEqual([]);
    expect(r.params('spring', 'launch').power).toBe(6);
    expect(registry.params('spring', 'launch').power).toBe(3);
  });
  it('behavior edits: add a custom behavior at runtime; invalid edits fall back and are reported', () => {
    const base = createDefaultComponentRegistry({ crystal: false });
    base.defineBehavior(turboBehavior);
    const ok = createConfiguredRegistry(base, {}, { conveyor: { add: [{ kind: 'turbo' }] } });
    expect(ok.registry.require('conveyor').behaviors.map((b) => b.kind)).toEqual(['conveyor', 'turbo']);
    const bad = createConfiguredRegistry(base, {}, { spring: { add: [{ kind: 'does-not-exist' }] } });
    expect(bad.errors[0]).toMatch(/spring.*does-not-exist/);
    expect(bad.registry.require('spring').behaviors.map((b) => b.kind)).toEqual(['launch']);
  });
  it('inspector only offers params the adapter handler reads', () => {
    const names = (a: 'grid' | 'platformer') => inspectableParams(registry, 'explosive-barrel', a).map((p) => p.spec.name);
    expect(names('grid')).toContain('ignitedBy');
    expect(names('platformer')).not.toContain('ignitedBy');
    expect(names('platformer')).toContain('radius');
  });
  it('generated code embeds the live state', () => {
    const s = { layout: defaultLayout(), overrides: { spring: { launch: { power: 5 } } }, crystal: true, turbo: true, adapter: 'platformer' as const };
    const reg = generateRegistryCode(s);
    expect(reg).toContain('chargedCrystalPlugin'); expect(reg).toContain('"power": 5'); expect(reg).toContain('turboBehavior');
    expect(generateScene(s, registry)).toContain('createPlatformerRuntime');
    expect(generateScene({ ...s, adapter: 'grid' }, registry)).toContain('createGridView');
  });
  it('skin state becomes real override shapes for both adapters, and code', () => {
    const s = { ...initialSkin(), overrides: { crate: { texture: 'kit-dungeon' as const, frame: 75, tint: 0xffcc88 } } };
    expect(platformerSkin(s).crate).toMatchObject({ texture: 'kit-dungeon', frame: 75, anims: {}, states: {} });
    expect(gridSkin(s, registry).crate.texture).toBe('kit-dungeon');
    expect(generateSkinCode(s, 'platformer')).toContain("frame: 75");
    expect(generateSkinCode(initialSkin(), 'grid')).toContain('no overrides');
  });
});
