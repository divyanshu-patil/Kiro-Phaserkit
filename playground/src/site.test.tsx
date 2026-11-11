// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as core from 'phaserkit';
import * as components from 'phaserkit/components';
import * as platformer from 'phaserkit/platformer';
import * as gridView from 'phaserkit/grid-view';
import * as skin from 'phaserkit/skin';
import * as audio from 'phaserkit/audio';
import * as audioWeb from 'phaserkit/audio/web';
import * as bridge from 'phaserkit/bridge';
import * as reactPkg from '@phaserkit/react';
import { api } from './lib/api.js';
import { pages } from './pages.js';
import { PageContext } from './ui/kit.js';
import { sourcePaths, src } from './sources.js';
import { tutorials } from './tutorials/index.js';
import { build as buildKiro } from '../scripts/gen-kiro.mjs';
import { build as buildHeadings } from '../scripts/gen-headings.mjs';
import kiroJson from './generated/kiro.json';
import headingsJson from './generated/headings.json';

const modules: Record<string, Record<string, unknown>> = {
  phaserkit: core, 'phaserkit/components': components, 'phaserkit/platformer': platformer, 'phaserkit/grid-view': gridView,
  'phaserkit/skin': skin, 'phaserkit/audio': audio, 'phaserkit/audio/web': audioWeb, 'phaserkit/bridge': bridge, '@phaserkit/react': reactPkg,
};

describe('API reference vs real exports', () => {
  it('every function/const entry exists in its module (with the right runtime kind)', () => {
    for (const e of api.filter((a) => a.kind !== 'type')) {
      const v = modules[e.module]?.[e.name];
      expect(v, `${e.module}.${e.name}`).toBeDefined();
      if (e.kind === 'function') expect(['function', 'object'].includes(typeof v), `${e.name} callable`).toBe(true);
    }
  });
  it('every type entry is imported by the typechecked snippets/api-types.ts', () => {
    const types = src('snippets/api-types.ts');
    for (const e of api.filter((a) => a.kind === 'type')) expect(types, `${e.module}.${e.name}`).toMatch(new RegExp(`\\b${e.name}\\b`));
  });
  it('has no duplicate entries', () => { const k = api.map((a) => `${a.module}#${a.name}`); expect(new Set(k).size).toBe(k.length); });
});

describe('snippet harness (every displayed snippet is a real, typechecked file)', () => {
  const tsconfig = JSON.parse(readFileSync(join(__dirname, '..', 'tsconfig.json'), 'utf8')) as { include: string[] };
  it('tsconfig includes the snippet and tutorial folders', () => { expect(tsconfig.include).toContain('src/**/*'); });
  it('contains no typecheck escapes', () => {
    for (const p of sourcePaths().filter((x) => /\.tsx?$/.test(x))) {
      const s = src(p);
      expect(s, p).not.toMatch(/@ts-(ignore|nocheck|expect-error)/);
      expect(s, p).not.toMatch(/:\s*any\b|\bas any\b|<any>/);
    }
  });
  it('every tutorial file and compare snippet referenced exists', () => {
    for (const t of tutorials) for (const f of t.files) expect(() => src(`tutorials/${f.path}`)).not.toThrow();
    for (const n of ['barrel', 'plate-door', 'spring', 'conveyor', 'custom']) for (const k of ['traditional', 'phaserkit']) expect(() => src(`snippets/compare/${n}.${k}.ts`)).not.toThrow();
  });
  it('traditional snippets are real Phaser (no PhaserKit imports) and PhaserKit ones use the kit', () => {
    for (const n of ['barrel', 'plate-door', 'spring', 'conveyor', 'custom']) {
      expect(src(`snippets/compare/${n}.traditional.ts`)).not.toMatch(/phaserkit/);
      expect(src(`snippets/compare/${n}.phaserkit.ts`)).toMatch(/createPlatformerRuntime/);
    }
    expect(src('snippets/compare/reuse.phaserkit.ts')).toMatch(/createGridView[\s\S]*createPlatformerRuntime|createPlatformerRuntime[\s\S]*createGridView/);
  });
  it('has 9 tutorials', () => { expect(tutorials.map((t) => t.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]); });
});

describe('pages', () => {
  it('generated files are fresh (re-run node playground/scripts/gen-*.mjs if this fails)', () => {
    expect(JSON.parse(JSON.stringify(buildKiro()))).toEqual(kiroJson);
    expect(JSON.parse(JSON.stringify(buildHeadings()))).toEqual(headingsJson);
  });
  it('page paths are unique and every page renders with exactly the headings in the search index', async () => {
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    for (const p of pages) {
      const Comp = (await p.load()).default;
      const html = renderToStaticMarkup(<PageContext.Provider value={p.path}><Comp /></PageContext.Provider>);
      const ids = [...html.matchAll(/<h[23] id="([^"]+)"/g)].map((m) => m[1]);
      const expected = p.headings.map((h) => h.id).filter((id) => !(p.path === '/' && id === 'built-with-kiro'));
      expect(ids, p.path).toEqual(expected);
      expect(html, p.path).toContain('<h1');
    }
  });
});
