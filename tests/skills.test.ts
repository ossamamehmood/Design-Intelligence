import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { frontmatterValue } from '../src/ingestion/skill-discovery.js';
import { VETTED_EXTERNAL_SKILLS } from '../src/ingestion/external-skills.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'external-skills');

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

test('frontmatter parser reads plain, quoted and block-scalar (>- and |) values', () => {
  const block = ['name: design-taste-frontend', 'description: >-', '  tasteskill 2.5.1, the anti-slop', '  frontend skill.', 'other: x', "quoted: 'It''s fine'", 'dq: "Say \\"hi\\""', 'lit: |', '  line one', '  line two'].join('\n');
  assert.equal(frontmatterValue(block, 'name'), 'design-taste-frontend');
  assert.equal(frontmatterValue(block, 'description'), 'tasteskill 2.5.1, the anti-slop frontend skill.');
  assert.equal(frontmatterValue(block, 'quoted'), "It's fine");
  assert.equal(frontmatterValue(block, 'dq'), 'Say "hi"');
  assert.equal(frontmatterValue(block, 'lit'), 'line one\nline two');
  assert.equal(frontmatterValue(block, 'missing'), undefined);
});

test('every vetted external skill is vendored locally with provenance and its licence', () => {
  for (const spec of VETTED_EXTERNAL_SKILLS) {
    const dir = path.join(EXT, `${spec.owner}-${spec.repo}`, spec.id);
    assert.ok(fs.existsSync(path.join(dir, 'SKILL.md')), `${spec.id}: SKILL.md vendored (works offline)`);
    assert.ok(fs.existsSync(path.join(dir, 'SOURCE.json')), `${spec.id}: SOURCE.json provenance`);
    const src = JSON.parse(fs.readFileSync(path.join(dir, 'SOURCE.json'), 'utf8')) as { license?: string; commit?: string; files?: string[] };
    assert.ok(src.license && /MIT|Apache/.test(src.license), `${spec.id}: permissive licence recorded (${src.license})`);
    // Skills vendored with full provenance (commit-pinned) must also carry the upstream licence/notice text.
    if (src.commit) {
      assert.match(src.commit, /^[0-9a-f]{40}$/, `${spec.id}: pinned commit`);
      const hasLicenceFile = fs.readdirSync(dir).some((f) => /^(LICEN[CS]E|NOTICE|COPYING)/i.test(f));
      assert.ok(hasLicenceFile || /README/.test(src.license ?? ''), `${spec.id}: licence text shipped`);
      for (const f of src.files ?? []) assert.ok(fs.existsSync(path.join(dir, f)), `${spec.id}: listed file ${f} exists`);
    }
  }
});

test('vendoring policy: no third-party executables or binaries inside external-skills/', () => {
  const offenders = walk(EXT).filter((f) => /\.(sh|bash|zsh|ps1|psm1|bat|cmd|exe|dll|so|dylib|js|mjs|cjs|ts|tsx|py|rb|pl|jar|wasm)$/i.test(f));
  assert.deepEqual(offenders.map((f) => path.relative(ROOT, f)), [], 'third-party scripts are excluded and listed in SOURCE.json instead');
  const huge = walk(EXT).filter((f) => fs.statSync(f).size > 600 * 1024);
  assert.deepEqual(huge.map((f) => path.relative(ROOT, f)), [], 'no large assets vendored');
});
