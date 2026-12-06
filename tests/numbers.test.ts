/** The numbers people read (README, docs, plugin files, website) must match what DI actually ships. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { TOOLS } from '../src/core/tools.js';

const root = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');

test('tool counts in the docs and on the website match the registry', () => {
  const all = TOOLS.length;
  const remote = TOOLS.filter((t) => !t.localOnly).length;
  const readme = read('README.md');
  assert.match(readme, new RegExp(`MCP-${all}%20tools`), 'README MCP badge');
  assert.match(readme, new RegExp(`full toolset \\(${all} tools\\)`), 'README full toolset');
  assert.match(readme, new RegExp(`<b>All ${all} tools</b>`), 'README tool list');
  assert.match(readme, new RegExp(`OpenAPI 3\\.1 \\(${remote} operations\\)`), 'README OpenAPI operations');
  assert.match(read('docs/INTEGRATIONS.md'), new RegExp(`one tool registry \\(${all} tools\\)`));
  assert.match(read('docs/INTEGRATIONS.md'), new RegExp(`\\(${remote} operations, within the 30-action limit`));
  assert.ok(remote <= 30, 'GPT actions allow 30 operations at most');
  assert.match(read('AGENTS.md'), new RegExp(`exposed as ${all} tools`));
  assert.match(read('apps/studio/app/connect/page.tsx'), new RegExp(`Want all ${all} tools`));
});

test('skill counts in the README and plugin files match the vetted catalog', () => {
  const vetted = JSON.parse(read('skill-library/catalog.json')).length;
  const readme = read('README.md');
  assert.match(readme, new RegExp(`skills-${vetted}%20vetted`), 'README badge');
  assert.match(readme, new RegExp(`25 packs and ${vetted} vetted skills`));
  assert.match(readme, new RegExp(`DI skill library:\\*\\* ${vetted} vetted`));
  assert.match(read('.claude-plugin/plugin.json'), new RegExp(`plus ${vetted} vetted`));
  assert.match(read('.claude-plugin/marketplace.json'), new RegExp(`plus ${vetted} vetted`));
  const lock = JSON.parse(read('skills.lock.json'));
  const brain = JSON.parse(read('apps/studio/lib/brain.json'));
  assert.equal(brain.skillCount, Object.keys(lock.skills).length, 'run npm run brain in apps/studio');
});

test('THIRD-PARTY-NOTICES.md lists every library skill (run npm run notices)', async () => {
  const { buildNotices } = await import('../scripts/third-party-notices.js');
  const catalog = JSON.parse(read('skill-library/catalog.json'));
  assert.equal(read('THIRD-PARTY-NOTICES.md'), buildNotices(catalog));
});

test('the MCP registry entry and the desktop bundle manifest carry the package version', () => {
  const version = JSON.parse(read('package.json')).version;
  const server = JSON.parse(read('server.json'));
  const bundle = JSON.parse(read('integrations/mcpb/manifest.json'));
  assert.equal(server.version, version, 'server.json');
  assert.equal(bundle.version, version, 'integrations/mcpb/manifest.json');
  assert.equal(server.remotes[0].url, 'https://di-studio.vercel.app/api/mcp');
  assert.equal(bundle.server.entry_point, 'dist/mcp.js');
});
