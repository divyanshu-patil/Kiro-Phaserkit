// Boundary check: pure core/grid/bridge/testing dirs must not import Phaser or
// React. These boundaries are enforced by the PhaserKit three-layer architecture:
//   Core      — no Phaser, no React, no DOM
//   Grid      — no Phaser, no React, no DOM
//   Bridge    — no Phaser, no React, no DOM (framework-agnostic typed bridge)
//   Testing   — no Phaser, no React (kinematic simulator is pure)
//
// The Phaser runtime boundary (packages/phaserkit/src/platformer/) imports Phaser
// but must never import React. That check is handled by CI and the boundary-check
// script added in Spec 11, task 1.3.
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const srcDir = join(import.meta.dirname!, '..');

// Pure dirs: must not import Phaser OR React.
const pureCoreDirs = ['core', 'effects', 'interactions', 'grid', 'bridge', 'testing', 'components', 'audio'];

function collectFiles(dir: string): string[] {
  let files: string[] = [];
  try {
    files = readdirSync(dir);
  } catch {
    // Directory may not exist yet (e.g. bridge/).
    return [];
  }
  return files.filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
}

describe('Pure-core boundary: no Phaser imports', () => {
  for (const dirName of pureCoreDirs) {
    const dirPath = join(srcDir, dirName);
    it(`${dirName}/ must not import phaser`, () => {
      for (const file of collectFiles(dirPath)) {
        const content = readFileSync(join(dirPath, file), 'utf-8');
        expect(content, `${dirName}/${file} imports phaser`).not.toMatch(
          /import\s+.*\s+from\s+['"]phaser['"]/
        );
        expect(content, `${dirName}/${file} imports phaser (bare)`).not.toMatch(
          /import\s+['"]phaser['"]/
        );
      }
    });
  }
});

describe('Pure-core boundary: no React imports', () => {
  for (const dirName of pureCoreDirs) {
    const dirPath = join(srcDir, dirName);
    it(`${dirName}/ must not import react or react-dom`, () => {
      for (const file of collectFiles(dirPath)) {
        const content = readFileSync(join(dirPath, file), 'utf-8');
        expect(content, `${dirName}/${file} imports react`).not.toMatch(
          /import\s+.*\s+from\s+['"]react(-dom)?['"]/
        );
        expect(content, `${dirName}/${file} imports react (bare)`).not.toMatch(
          /import\s+['"]react(-dom)?['"]/
        );
      }
    });
  }
});

describe('Phaser runtime boundary: no React imports', () => {
  const dirPath = join(srcDir, 'platformer');
  it('platformer/ must not import react or react-dom', () => {
    for (const file of collectFiles(dirPath)) {
      const content = readFileSync(join(dirPath, file), 'utf-8');
      expect(content, `platformer/${file} imports react`).not.toMatch(
        /import\s+.*\s+from\s+['"]react(-dom)?['"]/
      );
      expect(content, `platformer/${file} imports react (bare)`).not.toMatch(
        /import\s+['"]react(-dom)?['"]/
      );
    }
  });
});

describe('Bridge boundary: no DOM or browser globals', () => {
  const dirPath = join(srcDir, 'bridge');
  it('bridge/ must contain at least one non-test module and zero DOM references', () => {
    const files = collectFiles(dirPath);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const raw = readFileSync(join(dirPath, file), 'utf-8');
      // Strip single-line and block comments before checking identifier usage.
      const code = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      expect(code, `bridge/${file} references DOM globals`).not.toMatch(
        /\b(window|document|HTMLElement|ResizeObserver|requestAnimationFrame|cancelAnimationFrame)\b/
      );
      expect(code, `bridge/${file} imports react/phaser`).not.toMatch(
        /['"](react|react-dom|phaser)['"]/
      );
    }
  });
});

describe('React package boundary: no deep imports from phaserkit/src', () => {
  const reactSrcDir = join(srcDir, '../../react/src');
  it('packages/react/src must only import public phaserkit entry points', () => {
    const files = collectFiles(reactSrcDir);
    expect(files.length).toBeGreaterThan(0);

    for (const file of files) {
      const content = readFileSync(join(reactSrcDir, file), 'utf-8');
      expect(
        content,
        `packages/react/src/${file} deep-imports phaserkit/src`
      ).not.toMatch(/from\s+['"][^'"]*phaserkit\/src/);
    }
  });
});