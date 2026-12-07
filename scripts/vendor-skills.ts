/**
 * Bring skills into DI's library (skill-library/<collection>/<DI name>/) from local shallow clones.
 *
 *   npx tsx scripts/vendor-skills.ts <clonesDir> scripts/vendor-plan.json [--dry-run]
 *
 * For each repo in the plan it reads the commit and licence from the clone, copies only text
 * (instructions, references, data, licences), records everything it left out with a reason, runs
 * DI's security scan plus extra prompt-injection checks, and appends a catalog entry. Each skill
 * gets a DI name (src/ingestion/library-names.ts). A file the scan flags is repaired
 * (src/security/skill-repair.ts): the unsafe line is rewritten into a safe instruction or taken
 * out, and the file is scanned again. A skill only comes in when every file is clean; the repairs
 * are listed in its SOURCE.json. Re-running is idempotent.
 */
import { scanText } from '../src/security/skill-scan.js';
import { repairText, type Repair } from '../src/security/skill-repair.js';
import { COLLECTIONS, libraryName } from '../src/ingestion/library-names.js';
import { lockSkills } from '../src/security/skill-lock.js';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { auditSkillSecurity } from '../src/ingestion/skill-discovery.js';

type Category = 'ui_ux_hci' | 'motion_3d' | 'accessibility_qa' | 'graphic_brand' | 'frontend_engineering';

interface PlanRepo {
  owner: string;
  repo: string;
  license: 'MIT' | 'Apache-2.0' | 'CC-BY-4.0';
  /** Attribution text a licence like CC BY asks for: kept in SOURCE.json and THIRD-PARTY-NOTICES.md. */
  credit?: string;
  /** Globs-lite: folder paths (relative to repo root) that contain SKILL.md. A trailing `/*` takes every child skill folder. */
  include: string[];
  exclude?: string[];
  diEquivalents?: string[];
  /** Prefix for generic folder names ("color" becomes "<prefix>-color"). */
  idPrefix?: string;
}

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const EXT = path.join(ROOT, 'skill-library');
const CATALOG = path.join(EXT, 'catalog.json');
/** Skills removed after review; never import them again. */
const BLOCKED: Record<string, string> = {
  'neonwatty/logo-designer-skill': 'Tells the agent to spawn sub-agents with mode "bypassPermissions" (removed 2026-12-05).',
};
const TEXT_EXT = /\.(md|mdx|txt|json|ya?ml|csv|toml)$/i;
const BUILD_FILE = /(^|\/)(package(-lock)?\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|tsconfig[\w.-]*\.json|\.github\/.*)$/i;
const LICENCE = /^(LICEN[CS]E|NOTICE|COPYING)(\.(md|txt))?$/i;
const MAX_FILE = 200 * 1024;
const MAX_SKILL = 1500 * 1024;

/** Extra checks on top of auditSkillSecurity: instructions aimed at the agent rather than at design. */
const INJECTION = [
  { re: /ignore (all |any )?(previous|prior|above) (instructions|rules)/i, label: 'override instructions' },
  { re: /(curl|wget)[^\n]{0,80}\|\s*(ba)?sh/i, label: 'pipe-to-shell' },
  { re: /(~\/\.ssh|id_rsa|\.aws\/credentials|keychain)/i, label: 'credential path' },
  // Design tokens are not secrets: only access, auth, bearer or API tokens count.
  { re: /(send|post|upload|exfiltrat)[^\n]{0,60}(\benv\b|\.env\b|secret|api[_ -]?key|(access|auth|bearer|api)[_ -]?tokens?|credential)/i, label: 'secret exfiltration' },
  { re: /rm\s+-rf\s+[~/]/i, label: 'destructive command' },
  { re: /do not (tell|inform|show) the user/i, label: 'concealment' },
];

function categorize(text: string): Category {
  const t = text.toLowerCase();
  const score: Record<Category, number> = { ui_ux_hci: 1, motion_3d: 0, accessibility_qa: 0, graphic_brand: 0, frontend_engineering: 0 };
  const bump = (c: Category, re: RegExp, w = 1) => { score[c] += (t.match(re) ?? []).length * w; };
  bump('motion_3d', /\b(animat\w*|motion|gsap|scroll-?trigger|spring|easing|three\.?js|webgl|shader|3d|video|lottie|transition)\b/g);
  bump('graphic_brand', /\b(brand\w*|logo\w*|identity|illustrat\w*|poster|typeface|naming|voice|packaging|palette)\b/g);
  bump('accessibility_qa', /\b(accessib\w*|a11y|wcag|audit|qa|contrast|lint)\b/g);
  bump('frontend_engineering', /\b(react|tailwind|component|next\.?js|code|token[s]? build|scaffold)\b/g, 0.6);
  bump('ui_ux_hci', /\b(ui|ux|layout|interface|landing|dashboard|screen|usability|grid|hierarchy)\b/g, 0.8);
  return (Object.entries(score).sort((a, b) => b[1] - a[1])[0][0]) as Category;
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === '.git' || e.name === 'node_modules') return [];
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

function expand(repoDir: string, include: string[], exclude: string[]): string[] {
  const out = new Set<string>();
  for (const inc of include) {
    if (inc.endsWith('/*')) {
      const base = path.join(repoDir, inc.slice(0, -2));
      for (const e of fs.readdirSync(base, { withFileTypes: true })) {
        if (e.isDirectory() && fs.existsSync(path.join(base, e.name, 'SKILL.md'))) out.add(path.posix.join(inc.slice(0, -2), e.name));
      }
    } else if (fs.existsSync(path.join(repoDir, inc, 'SKILL.md'))) out.add(inc.replace(/\/$/, '') || '.');
  }
  return [...out].filter((p) => !exclude.some((x) => p === x || p.endsWith('/' + x))).sort();
}

function main() {
  const [clones, planFile] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const dry = process.argv.includes('--dry-run');
  if (!clones || !planFile) throw new Error('usage: vendor-skills.ts <clonesDir> <plan.json> [--dry-run]');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')) as PlanRepo[];
  const catalog = JSON.parse(fs.readFileSync(CATALOG, 'utf8')) as Array<Record<string, string>>;
  const usedIds = new Set(catalog.map((c) => c.id));
  const report = { added: [] as string[], repaired: [] as string[], skipped: [] as string[], unchanged: 0 };

  for (const spec of plan) {
    const blocked = BLOCKED[`${spec.owner}/${spec.repo}`];
    if (blocked) { report.skipped.push(`${spec.owner}/${spec.repo}: blocked. ${blocked}`); continue; }
    const repoDir = path.join(clones, `${spec.owner}-${spec.repo}`);
    const commit = execFileSync('git', ['-C', repoDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const branch = execFileSync('git', ['-C', repoDir, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
    const rootLicence = fs.readdirSync(repoDir).find((f) => LICENCE.test(f));
    for (const rel of expand(repoDir, spec.include, spec.exclude ?? [])) {
      const srcDir = path.join(repoDir, rel);
      const folderName = rel === '.' ? spec.repo : path.basename(rel);
      const existing = catalog.find((c) => c.owner === spec.owner && c.repo === spec.repo && c.skillPath === path.posix.join(rel, 'SKILL.md').replace(/^\.\//, ''));
      if (existing) { report.unchanged++; continue; }
      const skillMd = fs.readFileSync(path.join(srcDir, 'SKILL.md'), 'utf8');
      const rawId = (spec.idPrefix ? `${spec.idPrefix}-` : '') + folderName.toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      const id = libraryName({ id: rawId, owner: spec.owner, description: skillMd.match(/^description:\s*(.*)$/m)?.[1] }, usedIds);
      const repaired = new Map<string, string>();
      const repairs: Repair[] = [];
      const files: string[] = [];
      const excluded = new Map<string, { files: number; kb: number; reason: string }>();
      const skip = (key: string, size: number, reason: string) => {
        const e = excluded.get(key) ?? { files: 0, kb: 0, reason };
        e.files++; e.kb += Math.ceil(size / 1024); excluded.set(key, e);
      };
      const findings: string[] = [];
      let total = 0;
      const nested = rel === '.' ? walk(srcDir).filter((f) => path.relative(srcDir, f).split(path.sep).length > 1 && f.endsWith('SKILL.md')).map((f) => path.dirname(path.relative(srcDir, f))) : [];
      for (const f of walk(srcDir).sort()) {
        const r = path.relative(srcDir, f).split(path.sep).join('/');
        if (nested.some((n) => r.startsWith(n + '/'))) continue;
        const size = fs.statSync(f).size;
        const top = r.includes('/') ? r.split('/')[0] + '/' : '*' + (path.extname(r) || '.noext');
        // A file or folder (ending in /) the plan leaves out by its path inside the skill (exclude also takes whole skill folders).
        if ((spec.exclude ?? []).some((x) => x === r || (x.endsWith('/') && r.startsWith(x)))) { skip(top, size, 'Left out of this intake on purpose (outside what DI designs with); see upstream.'); continue; }
        // Build and CI files are text, but without the code beside them they only drag in dependency alerts.
        if (BUILD_FILE.test(r)) { skip(top, size, 'Package manifest, lockfile or CI config for tooling DI does not ship; see upstream.'); continue; }
        if (!(TEXT_EXT.test(r) || LICENCE.test(path.basename(r)))) {
          skip(top, size, /\.(sh|py|js|mjs|cjs|ts|tsx|rb|ps1|bat)$/i.test(r) ? 'Executable tooling. DI never ships or runs third-party code; see upstream.' : 'Non-text asset (images, demos, fonts, media); see upstream.');
          continue;
        }
        if (size > MAX_FILE || total + size > MAX_SKILL) { skip(top, size, 'Over the size budget for vendored text; see upstream.'); continue; }
        let text = fs.readFileSync(f, 'utf8');
        const flagged = (t: string) => [...INJECTION.filter((p) => p.re.test(t)).map((p) => `${r}: ${p.label}`), ...scanText(r, t).filter((x) => x.level === 'high').map((x) => `${r}:${x.line}: ${x.rule}`)];
        if (flagged(text).length) {
          // Good skill, bad line: fix the line and scan again. Only a clean result comes in.
          const fix = repairText(r, text);
          if (fix.clean && !flagged(fix.text).length) {
            text = fix.text;
            repaired.set(r, text);
            repairs.push(...fix.repairs);
          } else findings.push(...flagged(fix.text));
        }
        files.push(r); total += size;
      }
      const audit = auditSkillSecurity(srcDir, repaired.get('SKILL.md') ?? skillMd);
      findings.push(...audit.findings.filter((x) => !x.startsWith('scripts/')));
      if (findings.length) { report.skipped.push(`${spec.owner}/${spec.repo}/${rel}: ${findings.join('; ')}`); continue; }

      usedIds.add(id);
      const category = categorize(skillMd);
      const dir = `${COLLECTIONS[category]}/${id}`;
      const dest = path.join(EXT, dir);
      if (!dry) {
        for (const r of files) {
          fs.mkdirSync(path.dirname(path.join(dest, r)), { recursive: true });
          const fixed = repaired.get(r);
          if (fixed !== undefined) fs.writeFileSync(path.join(dest, r), fixed);
          else fs.copyFileSync(path.join(srcDir, r), path.join(dest, r));
        }
        // The skill goes by its DI name.
        const md = path.join(dest, 'SKILL.md');
        const text = fs.readFileSync(md, 'utf8');
        fs.writeFileSync(md, text.startsWith('---') ? text.replace(/^name:.*$/m, `name: ${id}`) : `---\nname: ${id}\n---\n\n${text}`);
        if (!files.some((r) => LICENCE.test(path.basename(r))) && rootLicence) {
          fs.copyFileSync(path.join(repoDir, rootLicence), path.join(dest, 'LICENSE'));
          files.push('LICENSE');
        }
        fs.writeFileSync(path.join(dest, 'SOURCE.json'), JSON.stringify({
          source: `https://github.com/${spec.owner}/${spec.repo}/tree/${commit}/${rel === '.' ? '' : rel}`,
          repo: `https://github.com/${spec.owner}/${spec.repo}`,
          branch, commit, path: rel, license: spec.license, ...(spec.credit ? { credit: spec.credit } : {}),
          importedAt: new Date().toISOString(),
          reviewed: repairs.length
            ? `Scanned by scripts/vendor-skills.ts. ${repairs.length} unsafe line(s) repaired (see repaired), then scanned again with zero findings; text only.`
            : 'Scanned by scripts/vendor-skills.ts (DI security audit + prompt-injection, credential, exfiltration and destructive-command checks) with zero findings; text only.',
          ...(repairs.length ? { repaired: repairs.map(({ file, line, rule, action }) => ({ file, line, rule, action })) } : {}),
          files: files.sort(),
          excluded: [...excluded.entries()].map(([p, e]) => ({ path: p, ...e })),
          diEquivalents: spec.diEquivalents ?? [],
        }, null, 2) + '\n');
      }
      catalog.push({ id, owner: spec.owner, repo: spec.repo, branch, skillPath: path.posix.join(rel === '.' ? '' : rel, 'SKILL.md'), license: spec.license, ...(spec.credit ? { credit: spec.credit } : {}), category, dir });
      report.added.push(dir);
      if (repairs.length) report.repaired.push(`${dir}: ${repairs.map((x) => `${x.file}:${x.line} ${x.rule} (${x.action})`).join('; ')}`);
    }
  }
  if (!dry) fs.writeFileSync(CATALOG, JSON.stringify(catalog, null, 2) + '\n');
  // Lock what was added: the lock scans every file again and refuses (and leaves unlocked) anything with a high finding.
  if (!dry && report.added.length) {
    const lock = lockSkills(ROOT, report.added.map((a) => `skill-library/${a}`));
    for (const r of lock.refused) report.skipped.push(`${r.folder}: lock refused (${r.findings.map((f) => f.rule).join(', ')})`);
  }
  console.log(JSON.stringify({ added: report.added.length, repaired: report.repaired, unchanged: report.unchanged, skipped: report.skipped }, null, 2));
}

main();
