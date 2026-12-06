/**
 * Builds design-intelligence.mcpb: DI's local MCP server as a one-click desktop extension (MCP Bundle).
 *
 *   npm run build && npm run mcpb            -> output/mcpb/design-intelligence.mcpb
 *   node scripts/build-mcpb.mjs --check      -> exit 1 if the manifest or server.json is out of step with package.json
 *
 * A bundle is a zip with manifest.json at its root. This stages the built server (dist/), the skill packs and
 * library, the public data, the licences and the production dependencies, fills the manifest's version and tool
 * list from the package and the tool registry, and zips it. Installing it never asks for a key.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const manifestPath = path.join(root, 'integrations', 'mcpb', 'manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const serverJson = JSON.parse(fs.readFileSync(path.join(root, 'server.json'), 'utf8'));

const stale = [
  manifest.version !== pkg.version && `integrations/mcpb/manifest.json is ${manifest.version}`,
  serverJson.version !== pkg.version && `server.json is ${serverJson.version}`,
].filter(Boolean);
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error(`Out of step with package.json (${pkg.version}): ${stale.join('; ')}.`);
    process.exit(1);
  }
  console.log(`MCP registry entry and bundle manifest are at ${pkg.version}.`);
  process.exit(0);
}
if (stale.length) throw new Error(`Bump these to ${pkg.version} first: ${stale.join('; ')}.`);
if (!fs.existsSync(path.join(root, 'dist', 'mcp.js'))) throw new Error('Run npm run build first: dist/mcp.js is missing.');

const out = path.join(root, 'output', 'mcpb');
const stage = path.join(out, 'stage');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

const copy = (rel) => fs.cpSync(path.join(root, rel), path.join(stage, rel), { recursive: true, filter: (src) => !/\.map$/.test(src) });
for (const rel of ['dist', 'skills', 'skill-library', 'data/public', 'data/design-refs', 'LICENSE', 'THIRD-PARTY-NOTICES.md', 'README.md', 'skills.lock.json']) copy(rel);
fs.copyFileSync(path.join(root, 'assets', 'brand', 'icon-512.png'), path.join(stage, 'icon.png'));

// Production dependencies only, from the lockfile.
fs.writeFileSync(path.join(stage, 'package.json'), JSON.stringify({ name: pkg.name, version: pkg.version, type: pkg.type, license: pkg.license, dependencies: pkg.dependencies, engines: pkg.engines }, null, 2));
fs.copyFileSync(path.join(root, 'package-lock.json'), path.join(stage, 'package-lock.json'));
execFileSync('npm', ['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: stage, stdio: 'inherit' });

// The tool list, from the registry the server itself serves.
const { TOOLS } = await import(path.join(root, 'dist', 'core', 'tools.js'));
const firstSentence = (s) => (String(s).match(/^.*?[.!?](\s|$)/)?.[0] ?? String(s)).trim().slice(0, 200);
const full = { ...manifest, tools: TOOLS.map((t) => ({ name: t.name, description: firstSentence(t.description) })) };
fs.writeFileSync(path.join(stage, 'manifest.json'), JSON.stringify(full, null, 2) + '\n');

const file = path.join(out, `${pkg.name}.mcpb`);
execFileSync('zip', ['-qr', '-X', file, '.'], { cwd: stage });
const mb = (fs.statSync(file).size / 1e6).toFixed(1);
console.log(`${path.relative(root, file)}: ${full.tools.length} tools, ${mb} MB.`);
