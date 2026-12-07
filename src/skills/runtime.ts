/**
 * Skill Runtime — makes the indexed skill library usable by any agent or model.
 *
 * Agent Skills are instructions + resources + optional scripts. DI executes them the way modern
 * agents do: retrieve the right skill, load its full SKILL.md progressively, read referenced
 * resources on demand, and (only after explicit local approval of each script's exact content) run its
 * scripts in a separate child process with a minimal environment (no API keys/tokens), a temp working dir and a
 * timeout. That is not OS isolation: an approved script can read what your user account can and use the network,
 * so approve only scripts you have read.
 * Each skill is also classified honestly: native (DI implements it), instructional, scripted, external.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import type { DIRuntime, Caller } from '../core/runtime.js';
import type { SkillRecord } from '../types.js';
import { searchKnowledge } from '../knowledge/search.js';

export type Executability = 'native' | 'scripted' | 'instructional' | 'external';

const NATIVE_MAP: Array<{ re: RegExp; tool: string }> = [
  { re: /\b(three\.?js|threejs|webgl|3d|r3f|react-three-fiber|shaders?|glsl)\b/i, tool: 'di_3d_scene / di_design_project(hero_visual=3d|shader)' },
  { re: /\b(spring|easing|cubic-bezier|linear\(\))\b/i, tool: 'di_spring_easing' },
  { re: /\b(video|mp4|motion graphics?|kinetic typography|logo (sting|reveal|animation)|reels?|stories)\b/i, tool: 'di_motion_video / di_design_project(motion)' },
  // Review/quality skills often also mention animation; the job is the review, so this precedes the motion entry.
  { re: /\b(a11y|accessib\w*|audit|visual qa|layout qa|usability|slop|generic design|polish|critique|harden|interface guidelines)\b/i, tool: 'di_audit_design / di_fix_design / di_critique_design' },
  { re: /\b(motion|animation|animate|gsap|scroll[- ]?(trigger|driven)|micro-?interactions?|view transitions?|parallax|lottie)\b/i, tool: 'di_motion_system / di_design_project(motion)' },
  { re: /\b(color|colour|palette|oklch|contrast|wcag)\b/i, tool: 'di_color_palette / di_check_contrast' },
  { re: /\b(typograph\w*|font|type scale)\b/i, tool: 'di_type_system' },
  { re: /\b(design[- ]tokens?|tokens|design[- ]system|style ?guide)\b/i, tool: 'di_design_tokens / di_design_project(design-system)' },
  { re: /\b(logo|brand(ing)?|identity|favicon)\b/i, tool: 'di_logo_concepts / di_design_project(brand-identity)' },
  { re: /\b(landing|website|web ?page|portfolio|e-?commerce|dashboard|ui design|frontend design|frontend)\b/i, tool: 'di_design_project' },
  { re: /\b(social|poster|presentation|deck|slides|email|newsletter)\b/i, tool: 'di_design_project' },
  { re: /\b(generative|canvas)\b/i, tool: 'di_design_project(generative-art)' },
];

const EXTERNAL = /\b(blender|figma|after effects|photoshop|illustrator|premiere|davinci|ffmpeg|remotion|unity|unreal|spline|sketch app|cinema ?4d|houdini|canva)\b/i;

export function classifySkill(rec: SkillRecord): { executability: Executability; nativeTool?: string; dependency?: string } {
  const hay = `${rec.name} ${rec.description}`;
  // The name states the skill's job ("anti-ui-slop", "review-animations"); descriptions mention many side topics.
  const nameHay = rec.name.replace(/[-_]+/g, ' ');
  const native = NATIVE_MAP.find((m) => m.re.test(nameHay)) ?? NATIVE_MAP.find((m) => m.re.test(hay));
  const ext = hay.match(EXTERNAL)?.[1];
  if (rec.hasScripts) return { executability: 'scripted', nativeTool: native?.tool, dependency: ext };
  if (ext) return { executability: 'external', dependency: ext, nativeTool: native?.tool };
  if (native) return { executability: 'native', nativeTool: native.tool };
  return { executability: 'instructional' };
}

export interface SkillHit {
  name: string;
  description: string;
  category: string;
  security: string;
  executability: Executability;
  nativeTool?: string;
  dependency?: string;
  quality?: number;
  score: number;
}

export function searchSkills(rt: DIRuntime, query: string, limit = 8, category?: string): SkillHit[] {
  const registry = rt.skills.loadRegistry();
  const byName = new Map(registry.map((r) => [r.name.toLowerCase(), r]));
  const scores = new Map<string, number>();
  // Full-text BM25 over ingested skill bodies (not just names/descriptions).
  for (const hit of searchKnowledge(rt.store, query, { domains: ['technical'], limit: 60 })) {
    if (!hit.entry.id.startsWith('skill-')) continue;
    const name = hit.entry.id.slice('skill-'.length).toLowerCase();
    scores.set(name, (scores.get(name) ?? 0) + hit.score);
  }
  const terms = query.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 2);
  for (const r of registry) {
    const hay = `${r.name} ${r.description}`.toLowerCase();
    let s = 0;
    for (const t of terms) {
      if (r.name.toLowerCase().includes(t)) s += 3;
      else if (hay.includes(t)) s += 1;
    }
    if (s > 0) scores.set(r.name.toLowerCase(), (scores.get(r.name.toLowerCase()) ?? 0) + s);
  }
  return [...scores.entries()]
    .map(([name, score]) => ({ rec: byName.get(name), score }))
    .filter((x): x is { rec: SkillRecord; score: number } => Boolean(x.rec) && (!category || x.rec!.category === category))
    // Relevance first, quality as a multiplier (a well-specified, clean skill outranks a stub with the same keywords).
    .map((x) => ({ ...x, score: x.score * (0.7 + 0.3 * ((x.rec.quality ?? 50) / 100)) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ rec, score }) => {
      const c = classifySkill(rec);
      return { name: rec.name, description: rec.description.slice(0, 300), category: rec.category, security: rec.securityStatus, executability: c.executability, nativeTool: c.nativeTool, dependency: c.dependency, quality: rec.quality, score: Number(score.toFixed(2)) };
    });
}

function findSkill(rt: DIRuntime, name: string): SkillRecord {
  const rec = rt.skills.loadRegistry().find((r) => r.name.toLowerCase() === name.toLowerCase());
  if (!rec) throw new Error(`Unknown skill "${name}". Use di_search_skills to find skill names.`);
  return rec;
}

function listFiles(dir: string, max = 200): Array<{ path: string; bytes: number }> {
  const out: Array<{ path: string; bytes: number }> = [];
  const walk = (d: string, depth: number) => {
    if (depth > 3 || out.length >= max) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (out.length >= max) return;
      if (['node_modules', '.git', '__pycache__'].includes(e.name)) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (e.isFile()) out.push({ path: path.relative(dir, p).replace(/\\/g, '/'), bytes: fs.statSync(p).size });
    }
  };
  walk(dir, 0);
  return out;
}

export function loadSkill(rt: DIRuntime, name: string, opts: { maxChars?: number; allowUnreviewed?: boolean } = {}) {
  const rec = findSkill(rt, name);
  if (rec.securityStatus !== 'clean' && !opts.allowUnreviewed) {
    throw new Error(`Skill "${rec.name}" is flagged for security review (${(rec.securityFindings ?? []).join('; ')}). Inspect it manually before use.`);
  }
  const dir = path.dirname(rec.path);
  const body = fs.readFileSync(rec.path, 'utf8');
  const max = opts.maxChars ?? 40000;
  // Vendored third-party skills carry provenance: licence, pinned commit, and what was deliberately left out.
  let provenance: { repo?: string; commit?: string; license?: string; excluded?: Array<{ path: string; reason: string }>; diEquivalents?: string[]; note?: string } | undefined;
  try {
    const src = JSON.parse(fs.readFileSync(path.join(dir, 'SOURCE.json'), 'utf8')) as { repo?: string; source?: string; commit?: string; license?: string; excluded?: Array<{ path: string; reason: string }>; diEquivalents?: string[] };
    provenance = {
      repo: src.repo ?? src.source,
      commit: src.commit,
      license: src.license,
      excluded: src.excluded?.map((e) => ({ path: e.path, reason: e.reason })),
      diEquivalents: src.diEquivalents,
      ...(src.excluded?.length ? { note: `Some upstream files were not vendored (see excluded). Where these instructions call those scripts or assets, use the DI tools in diEquivalents instead${src.repo ? `, or install the full pack from ${src.repo}` : ''}.` } : {}),
    };
  } catch {
    // not a vendored skill
  }
  return {
    name: rec.name,
    description: rec.description,
    category: rec.category,
    security: rec.securityStatus,
    ...classifySkill(rec),
    instructions: body.length > max ? `${body.slice(0, max)}\n\n[truncated — ${body.length - max} more characters; request a larger max_chars]` : body,
    resources: listFiles(dir).filter((f) => f.path !== 'SKILL.md' && f.path !== 'SOURCE.json'),
    source: rec.sourceRepo ?? provenance?.repo ?? 'local',
    ...(provenance ? { provenance } : {}),
  };
}

export function readSkillResource(rt: DIRuntime, name: string, relPath: string, maxBytes = 200_000): { path: string; content: string; truncated: boolean } {
  const rec = findSkill(rt, name);
  if (rec.securityStatus !== 'clean') throw new Error(`Skill "${rec.name}" is flagged for security review.`);
  const dir = fs.realpathSync(path.dirname(rec.path));
  const target = path.resolve(dir, relPath);
  const real = fs.existsSync(target) ? fs.realpathSync(target) : target;
  const rel = path.relative(dir, real);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.existsSync(real)) throw new Error('Resource path must stay inside the skill folder and exist.');
  const buf = fs.readFileSync(real);
  if (buf.subarray(0, 8000).includes(0)) throw new Error('Binary resources are not returned as text.');
  return { path: rel.replace(/\\/g, '/'), content: buf.subarray(0, maxBytes).toString('utf8'), truncated: buf.length > maxBytes };
}

function approvalsPath(rt: DIRuntime) {
  return path.join(rt.config.privateDataDir, 'skill-approvals.json');
}

/** One approved skill: its scripts by name, with the SHA-256 of each script's content at approval time. */
export interface SkillApproval { approvedAt: string; scripts: string[]; hashes?: Record<string, string> }

const sha256 = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

export function listApprovals(rt: DIRuntime): Record<string, SkillApproval> {
  const p = approvalsPath(rt);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, SkillApproval>) : {};
}

/** Local, explicit approval (CLI only) — agents cannot approve skills for themselves. */
export function approveSkill(rt: DIRuntime, name: string, force = false): { name: string; scripts: string[]; findings: string[] } {
  const rec = findSkill(rt, name);
  if (rec.securityStatus !== 'clean' && !force) throw new Error(`"${rec.name}" has security findings: ${(rec.securityFindings ?? []).join('; ')}. Re-run with --force only after reading the scripts.`);
  const scriptsDir = path.join(path.dirname(rec.path), 'scripts');
  const scripts = fs.existsSync(scriptsDir) ? fs.readdirSync(scriptsDir).filter((f) => fs.statSync(path.join(scriptsDir, f)).isFile()) : [];
  const approvals = listApprovals(rt);
  // The approval is for these exact files: a script changed later (a re-sync, an edit) has to be approved again.
  const hashes = Object.fromEntries(scripts.map((f) => [f, sha256(path.join(scriptsDir, f))]));
  approvals[rec.name] = { approvedAt: new Date().toISOString(), scripts, hashes };
  fs.writeFileSync(approvalsPath(rt), JSON.stringify(approvals, null, 2));
  return { name: rec.name, scripts, findings: rec.securityFindings ?? [] };
}

let pythonCache: string | null | undefined;
function realPython(): string | null {
  if (pythonCache !== undefined) return pythonCache;
  for (const bin of ['python3', 'python', 'py']) {
    try {
      const v = execFileSync(bin, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 4000 });
      if (/Python 3/.test(v)) return (pythonCache = bin);
    } catch {
      // Windows store stubs exit non-zero; keep looking.
    }
  }
  return (pythonCache = null);
}

export function runtimeAvailability(): Record<string, boolean | string> {
  const has = (bin: string, args = ['--version']) => {
    try {
      execFileSync(bin, args, { stdio: 'ignore', timeout: 4000 });
      return true;
    } catch {
      return false;
    }
  };
  return { node: process.version, python: realPython() ?? false, bash: process.platform !== 'win32' ? has('bash') : has('bash', ['--version']), ffmpeg: has('ffmpeg', ['-version']), blender: has('blender', ['--version']) };
}

export async function runSkillScript(rt: DIRuntime, caller: Caller, name: string, script: string, args: string[] = [], timeoutMs = 60000): Promise<{ exitCode: number | null; stdout: string; stderr: string; cwd: string; timedOut: boolean }> {
  if (caller.remote && process.env.DI_ALLOW_REMOTE_SKILL_EXEC !== '1') throw new Error('Skill scripts can only be run by local callers (set DI_ALLOW_REMOTE_SKILL_EXEC=1 to change this).');
  const rec = findSkill(rt, name);
  const approval = listApprovals(rt)[rec.name];
  if (!approval) throw new Error(`Skill "${rec.name}" is not approved for execution. A person must run: di skills approve "${rec.name}"`);
  const scriptsDir = fs.realpathSync(path.join(path.dirname(rec.path), 'scripts'));
  // Approval covers files directly in scripts/, by name and content. A nested sub/x.js is never "the approved x.js".
  if (/[\\/]/.test(script) || script === '.' || script === '..') throw new Error('Name a script directly inside the skill\'s scripts/ folder, with no sub-folder.');
  const target = path.resolve(scriptsDir, script);
  if (!fs.existsSync(target)) throw new Error('Script must be a file inside the skill\'s scripts/ folder.');
  const real = fs.realpathSync(target);
  const rel = path.relative(scriptsDir, real);
  if (rel.startsWith('..') || path.isAbsolute(rel) || !fs.statSync(real).isFile()) throw new Error('Script must be a file inside the skill\'s scripts/ folder.');
  if (!approval.scripts.includes(script)) throw new Error('This script was added after approval; re-approve the skill.');
  const approvedHash = approval.hashes?.[script];
  if (!approvedHash) throw new Error(`This approval predates content checks. Read the scripts, then run: di skills approve "${rec.name}"`);
  if (sha256(real) !== approvedHash) throw new Error(`"${script}" changed since it was approved. Read it again, then run: di skills approve "${rec.name}"`);
  const ext = path.extname(target).toLowerCase();
  let cmd: string;
  let cmdArgs: string[];
  if (['.js', '.mjs', '.cjs'].includes(ext)) [cmd, cmdArgs] = [process.execPath, [real, ...args]];
  else if (ext === '.py') {
    const py = realPython();
    if (!py) throw new Error('This skill needs Python 3, which is not installed on this machine.');
    [cmd, cmdArgs] = [py, [real, ...args]];
  } else if (ext === '.sh') [cmd, cmdArgs] = ['bash', [real, ...args]];
  else throw new Error(`Unsupported script type ${ext}. Supported: .js .mjs .cjs .py .sh`);

  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'di-skill-'));
  const env: NodeJS.ProcessEnv = { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, TEMP: cwd, TMP: cwd, HOME: cwd, USERPROFILE: cwd, DI_SKILL_DIR: path.dirname(rec.path) };
  return new Promise((resolve) => {
    const child = spawn(cmd, cmdArgs, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    const cap = 200_000;
    child.stdout.on('data', (d) => (stdout = (stdout + d).slice(0, cap)));
    child.stderr.on('data', (d) => (stderr = (stderr + d).slice(0, cap)));
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ exitCode: code, stdout, stderr, cwd, timedOut });
    });
  });
}

export function skillsDoctor(rt: DIRuntime) {
  const registry = rt.skills.loadRegistry();
  const byExec: Record<Executability, number> = { native: 0, scripted: 0, instructional: 0, external: 0 };
  const deps: Record<string, number> = {};
  for (const r of registry) {
    const c = classifySkill(r);
    byExec[c.executability]++;
    if (c.dependency) deps[c.dependency.toLowerCase()] = (deps[c.dependency.toLowerCase()] ?? 0) + 1;
  }
  const approvals = listApprovals(rt);
  return {
    total: registry.length,
    active: registry.filter((r) => r.integrationStatus === 'active').length,
    securityReviewNeeded: registry.filter((r) => r.securityStatus === 'review_needed').length,
    executability: byExec,
    externalDependencies: deps,
    approvedForExecution: Object.keys(approvals),
    runtimes: runtimeAvailability(),
    howToUse: 'Any agent: di_search_skills → di_load_skill → follow instructions (read resources with di_read_skill_resource). Scripts run only after `di skills approve <name>`.',
  };
}
