// Test that ensures core/, effects/, and interactions/ don't import phaser
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const srcDir = join(import.meta.dirname!, '..');
const dirsToCheck = ['core', 'effects', 'interactions'];

describe('No phaser imports in pure core', () => {
  for (const dir of dirsToCheck) {
    const dirPath = join(srcDir, dir);
    it(`${dir}/ should not import phaser`, () => {
      let files: string[] = [];
      try {
        files = readdirSync(dirPath);
      } catch {
        // Directory might not exist yet
        return;
      }

      for (const file of files) {
        if (!file.endsWith('.ts') || file.endsWith('.test.ts')) continue;
        const filePath = join(dirPath, file);
        const content = readFileSync(filePath, 'utf-8');
        
        // Check for phaser import
        expect(content).not.toMatch(/import\s+.*\s+from\s+['"]phaser['"]/);
        expect(content).not.toMatch(/import\s+['"]phaser['"]/);
        
        // Check for Phaser (capitalized) import
        expect(content).not.toMatch(/import\s+.*\s+from\s+['"]phaser-kit['"]/);
      }
    });
  }
});