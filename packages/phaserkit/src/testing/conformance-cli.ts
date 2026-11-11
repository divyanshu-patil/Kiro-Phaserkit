// Command-line runner for the conformance suite.
// It checks every built-in block and the built-in interaction rules, writes
// docs/conformance.md, and exits non-zero if anything fails.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRegistry } from '../core/registry.js';
import { PhaserKitError } from '../core/errors.js';
import { builtinRules, validateRules } from '../interactions/rules.js';
import { runAll } from './conformance.js';
import { toMarkdownTable } from './report.js';

const registry = createRegistry();

let rulesPassed = true;
let rulesDetail = 'built-in interaction rules are valid and acyclic';

try {
  validateRules(builtinRules, registry);
} catch (error) {
  rulesPassed = false;
  rulesDetail =
    error instanceof PhaserKitError
      ? `${error.code}: ${error.message}`
      : error instanceof Error
        ? error.message
        : String(error);
}

const reports = runAll(registry);
const failed = reports.filter((report) => !report.passed);
const docsPath = resolve(
  fileURLToPath(new URL('../../../../docs/conformance.md', import.meta.url))
);

mkdirSync(dirname(docsPath), { recursive: true });
writeFileSync(docsPath, toMarkdownTable(reports), 'utf8');

console.log(
  `Conformance: ${reports.length - failed.length}/${reports.length} blocks passed`
);
console.log(`Interaction rules: ${rulesPassed ? 'pass' : 'FAIL'} — ${rulesDetail}`);
console.log(`Wrote ${docsPath}`);

for (const report of failed) {
  console.log(`\nFAIL ${report.id}`);
  for (const check of report.checks.filter((entry) => !entry.passed)) {
    console.log(`  ${check.name}: ${check.detail}`);
  }
}

if (!rulesPassed || failed.length > 0) {
  process.exitCode = 1;
}
