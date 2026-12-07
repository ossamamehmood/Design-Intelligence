/**
 * DI Studio ships verbatim copies of a few pure modules (scripts/build-brain.mjs writes them). If one is edited here
 * and not re-copied, the Studio would scan skills or learn differently from the CLI. This catches that in CI.
 * Fix a failure with: cd apps/studio && npm run brain
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const COPIES: Array<[string, string, Array<[string, string]>]> = [
  ['src/learning/core.ts', 'apps/studio/lib/engine/learning.ts', []],
  ['src/security/scan-rules.ts', 'apps/studio/lib/engine/scanRules.ts', []],
  ['src/security/skill-lint.ts', 'apps/studio/lib/engine/skillLint.ts', [["'./scan-rules.js'", "'./scanRules'"]]],
  ['src/security/skill-repair.ts', 'apps/studio/lib/engine/skillRepair.ts', [["'./scan-rules.js'", "'./scanRules'"]]],
];

for (const [src, copy, swaps] of COPIES) {
  test(`${copy} matches ${src}`, () => {
    let want = fs.readFileSync(src, 'utf8');
    for (const [a, b] of swaps) want = want.replace(a, b);
    const have = fs.readFileSync(copy, 'utf8').replace(/^\/\/ Copied from .*\n/, '');
    assert.ok(have === want, `${copy} is out of date. Run: cd apps/studio && npm run brain`);
  });
}
