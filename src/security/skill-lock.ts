/**
 * The skill lock: a skill is part of DI only once DI's security scan has passed it.
 *
 * `skills.lock.json` (repo root) holds a SHA-256 of every skill folder in `skills/` and `skill-library/`. A folder
 * gets its line only through `lockSkills()`, which scans every text file first and refuses any folder with a high
 * finding. `checkSkillLock()` (run by `npm run audit:skills` in CI) fails on a skill folder that was added by hand,
 * or edited after its scan, until it is scanned again with `npm run skills:lock`.
 *
 *   npx tsx src/security/skill-lock.ts            check (exit 1 on unlocked, changed or missing skills)
 *   npx tsx src/security/skill-lock.ts --update   scan new or changed skills and lock the clean ones
 *   npx tsx src/security/skill-lock.ts --update --repair
 *                                                 also repair flagged skills (src/security/skill-repair.ts) and lock
 *                                                 the ones that come out clean
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { scanText, type Finding } from './skill-scan.js';
import { repairText, type Repair } from './skill-repair.js';

export const LOCK_FILE = 'skills.lock.json';
const ROOTS = ['skills', 'skill-library'];
const TEXT = /\.(md|mdx|txt|json|ya?ml|csv|toml|html?|css|svg|sha256)$/i;
/** DI's own skills may carry helper scripts (they run only with the owner's approval); they are scanned as text. */
const OWN_SCRIPT = /\.(py|sh|js|mjs|ts)$/i;

export interface SkillLock {
  version: 1;
  note: string;
  skills: Record<string, string>;
}

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

/** Every skill folder (a folder holding SKILL.md), as a repo-relative POSIX path. */
export function skillFolders(root: string): string[] {
  return ROOTS.flatMap((r) => walk(path.join(root, r)))
    .filter((f) => path.basename(f) === 'SKILL.md')
    .map((f) => path.relative(root, path.dirname(f)).split(path.sep).join('/'))
    .sort();
}

/** Files that belong to one skill: everything under its folder except nested skills (they have their own line). */
function filesOf(root: string, folder: string, all: string[]): string[] {
  const nested = all.filter((o) => o !== folder && o.startsWith(folder + '/'));
  return walk(path.join(root, folder))
    .map((f) => path.relative(path.join(root, folder), f).split(path.sep).join('/'))
    .filter((r) => !nested.some((n) => (folder + '/' + r).startsWith(n + '/')))
    .sort();
}

/** SHA-256 over every file's path and bytes (line endings normalised, so a checkout on Windows matches). */
export function hashSkill(root: string, folder: string, all = skillFolders(root)): string {
  const h = createHash('sha256');
  for (const r of filesOf(root, folder, all)) {
    const buf = fs.readFileSync(path.join(root, folder, r));
    h.update(r + '\0');
    h.update(TEXT.test(r) || OWN_SCRIPT.test(r) || r === 'SKILL.md' ? buf.toString('utf8').replace(/\r\n/g, '\n') : buf);
    h.update('\0');
  }
  return h.digest('hex');
}

/** DI's security scan over one skill folder: every text file, high and medium findings. */
export function scanSkill(root: string, folder: string, all = skillFolders(root)): Finding[] {
  const out: Finding[] = [];
  for (const r of filesOf(root, folder, all)) {
    const p = path.join(root, folder, r);
    const own = folder.startsWith('skills/') && OWN_SCRIPT.test(r);
    if (!own && !TEXT.test(r) && !/^(SKILL|LICEN[CS]E|NOTICE|COPYING)/i.test(path.basename(r))) {
      // Not text: never part of a skill DI ships (tests/skills.test.ts also refuses executables).
      out.push({ file: `${folder}/${r}`, line: 0, level: 'high', rule: 'not-text', text: 'Binary or executable file inside a skill' });
      continue;
    }
    out.push(...scanText(`${folder}/${r}`, fs.readFileSync(p, 'utf8')));
  }
  return out;
}

export function readLock(root: string): SkillLock {
  const p = path.join(root, LOCK_FILE);
  if (!fs.existsSync(p)) return { version: 1, note: '', skills: {} };
  return JSON.parse(fs.readFileSync(p, 'utf8')) as SkillLock;
}

function writeLock(root: string, lock: SkillLock) {
  const sorted = Object.fromEntries(Object.entries(lock.skills).sort(([a], [b]) => a.localeCompare(b)));
  const note = 'Written only by DI\'s security scan (npm run skills:lock). A skill folder enters DI when the scan finds nothing high; any later edit needs a new scan. CI fails on unlocked, changed or missing skills.';
  fs.writeFileSync(path.join(root, LOCK_FILE), JSON.stringify({ version: 1, note, skills: sorted }, null, 2) + '\n');
}

export interface LockCheck {
  unlocked: string[];
  changed: string[];
  missing: string[];
}

export function checkSkillLock(root: string): LockCheck {
  const lock = readLock(root);
  const all = skillFolders(root);
  const res: LockCheck = { unlocked: [], changed: [], missing: [] };
  for (const f of all) {
    const want = lock.skills[f];
    if (!want) res.unlocked.push(f);
    else if (want !== hashSkill(root, f, all)) res.changed.push(f);
  }
  res.missing = Object.keys(lock.skills).filter((f) => !all.includes(f));
  return res;
}

export interface LockResult {
  locked: string[];
  refused: Array<{ folder: string; findings: Finding[] }>;
  removed: string[];
  repaired: Array<{ folder: string; repairs: Repair[] }>;
}

/** Repairs every flagged text file of a skill in place. True when the whole folder then scans clean. */
function repairSkill(root: string, folder: string, findings: Finding[], all: string[]): Repair[] | null {
  if (findings.some((f) => f.rule === 'not-text')) return null;
  const repairs: Repair[] = [];
  const updates = new Map<string, string>();
  for (const file of new Set(findings.map((f) => f.file))) {
    const fix = repairText(file, fs.readFileSync(path.join(root, file), 'utf8'));
    if (!fix.clean) return null;
    updates.set(file, fix.text);
    repairs.push(...fix.repairs);
  }
  for (const [file, text] of updates) fs.writeFileSync(path.join(root, file), text);
  if (scanSkill(root, folder, all).some((x) => x.level === 'high')) return null;
  return repairs;
}

/**
 * Scans new or changed skills (or just `only`) and locks the ones with no high finding. Never locks a failing one.
 * With `repair`, a flagged skill is repaired first and locked only if it then scans clean.
 */
export function lockSkills(root: string, only?: string[], opts: { repair?: boolean } = {}): LockResult {
  const lock = readLock(root);
  const all = skillFolders(root);
  const res: LockResult = { locked: [], refused: [], removed: [], repaired: [] };
  const todo = (only ?? all).filter((f) => all.includes(f));
  for (const f of todo) {
    const hash = hashSkill(root, f, all);
    if (lock.skills[f] === hash) continue;
    const high = scanSkill(root, f, all).filter((x) => x.level === 'high');
    const repairs = high.length && opts.repair ? repairSkill(root, f, high, all) : null;
    if (repairs) {
      res.repaired.push({ folder: f, repairs });
      lock.skills[f] = hashSkill(root, f, all);
      res.locked.push(f);
      continue;
    }
    if (high.length) {
      res.refused.push({ folder: f, findings: high });
      delete lock.skills[f];
      continue;
    }
    lock.skills[f] = hash;
    res.locked.push(f);
  }
  if (!only) for (const f of Object.keys(lock.skills)) if (!all.includes(f)) { delete lock.skills[f]; res.removed.push(f); }
  writeLock(root, lock);
  return res;
}

if (process.argv[1] && /skill-lock\.(ts|js)$/.test(process.argv[1])) {
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
  if (process.argv.includes('--update')) {
    const r = lockSkills(root, undefined, { repair: process.argv.includes('--repair') });
    for (const x of r.repaired) for (const f of x.repairs) console.log(`REPAIRED ${x.folder}  ${f.rule}  ${f.file}:${f.line}  ${f.action}`);
    for (const x of r.refused) for (const f of x.findings) console.log(`REFUSED ${x.folder}  ${f.rule}  ${f.file}:${f.line}  ${f.text}`);
    console.log(`Locked ${r.locked.length} skill(s) (${r.repaired.length} repaired), refused ${r.refused.length}, dropped ${r.removed.length} that no longer exist.`);
    process.exit(r.refused.length ? 1 : 0);
  }
  const c = checkSkillLock(root);
  for (const f of c.unlocked) console.log(`UNLOCKED ${f}  (added without a scan: run npm run skills:lock)`);
  for (const f of c.changed) console.log(`CHANGED  ${f}  (edited after its scan: run npm run skills:lock)`);
  for (const f of c.missing) console.log(`MISSING  ${f}  (in the lock, not on disk: run npm run skills:lock)`);
  const bad = c.unlocked.length + c.changed.length + c.missing.length;
  console.log(bad ? `\n${bad} skill folder(s) not covered by a passing scan.` : `All ${skillFolders(root).length} skill folders passed DI's security scan and match the lock.`);
  process.exit(bad ? 1 : 0);
}
