/**
 * Security scan for every piece of text DI can hand to a model: vendored third-party skills, DI's own skills and the
 * DESIGN.md references. Skills are prompts, so the threat is a prompt that steers an agent into harm: overriding its
 * rules, hiding things from the user, running remote code, touching credentials, sending data out, or wiping files.
 * Hidden Unicode (zero-width and bidi controls) is flagged because it can carry instructions a reviewer can't see.
 *
 *   npm run audit:skills            (or: npx tsx src/security/skill-scan.ts [--json])
 * Exits 1 on any high finding. Medium findings are listed for a person to read. A line a person has read and judged
 * safe goes in REVIEWED with the reason, so the exception is visible and narrow.
 */
import fs from 'node:fs';
import path from 'node:path';

import { scanText, type Finding } from './scan-rules.js';

export { scanText, RULES, type Finding } from './scan-rules.js';

const ROOTS = ['external-skills', 'skills', 'data/design-refs'];
const TEXT = /\.(md|mdx|txt|json|ya?ml|csv|toml)$/i;

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(p, out); }
    else if (TEXT.test(e.name) || /^SKILL$/i.test(e.name)) out.push(p);
  }
  return out;
}

export function scanRepo(root: string): Finding[] {
  const out: Finding[] = [];
  for (const r of ROOTS) for (const f of walk(path.join(root, r))) out.push(...scanText(path.relative(root, f), fs.readFileSync(f, 'utf8')));
  return out;
}

if (process.argv[1] && /skill-scan\.(ts|js)$/.test(process.argv[1])) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  const found = scanRepo(root);
  if (process.argv.includes('--json')) console.log(JSON.stringify(found, null, 2));
  else {
    for (const f of found) console.log(`${f.level.toUpperCase().padEnd(6)} ${f.rule.padEnd(22)} ${f.file}:${f.line}  ${f.text}`);
    const high = found.filter((f) => f.level === 'high').length;
    console.log(`\n${found.length} finding(s), ${high} high`);
  }
  process.exit(found.some((f) => f.level === 'high') ? 1 : 0);
}
