// Copied from src/security/skill-lint.ts by scripts/build-brain.mjs. Do not edit here.
/**
 * The skill checker: Agent Skills authoring rules plus DI's security scan. Pure (no Node imports, no network), so the
 * same code runs in the di_check_skill tool and in DI Studio's skill builder, in the browser too
 * (scripts/build-brain.mjs copies it into apps/studio/lib/engine/skillLint.ts).
 */
import { scanText, type Finding } from './scanRules';

export type { Finding };

export interface ParsedSkill {
  frontmatter: boolean;
  fields: Record<string, string>;
  body: string;
}

/** Reads the YAML frontmatter fields a skill uses (plain, quoted, and folded or literal blocks). */
export function parseSkill(md: string): ParsedSkill {
  const text = md.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---[ \t]*(\n|$)/);
  if (!m) return { frontmatter: false, fields: {}, body: text };
  const fields: Record<string, string> = {};
  const lines = m[1].split('\n');
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^[>|][-+]?$/.test(v)) {
      const block: string[] = [];
      while (i + 1 < lines.length && (/^\s+\S/.test(lines[i + 1]) || !lines[i + 1].trim())) block.push(lines[++i].trim());
      v = block.join(v.startsWith('|') ? '\n' : ' ').trim();
    } else v = v.replace(/^(["'])([\s\S]*)\1$/, '$2');
    fields[kv[1]] = v;
  }
  return { frontmatter: true, fields, body: text.slice(m[0].length) };
}

export interface SkillCheck {
  id: string;
  level: 'must' | 'should';
  ok: boolean;
  label: string; // what is checked, phrased as the goal
  fix?: string; // what to do when it fails
}

export interface SkillReport {
  score: number; // 0-100
  name: string;
  description: string;
  lines: number;
  checks: SkillCheck[];
  findings: Finding[];
  safe: boolean; // no high security finding
}

const TIME_SENSITIVE = /\b(as of (january|february|march|april|may|june|july|august|september|october|november|december|q[1-4] |early |late )?(19|20)\d\d|(before|after|until) (january|february|march|april|may|june|july|august|september|october|november|december) (19|20)\d\d|latest version|recently released|new this year)\b/i;
const HEDGES = /\b(maybe|perhaps|you might want to|you could|try to|if possible|consider (using|adding)|it may be (good|nice))\b/gi;

/** Checks a SKILL.md against the authoring rules (Agent Skills spec and best practice) and DI's security scan. */
export function lintSkill(md: string, file = 'SKILL.md'): SkillReport {
  const s = parseSkill(md);
  const name = s.fields.name ?? '';
  const desc = s.fields.description ?? '';
  const body = s.body;
  const lines = md.split('\n').length;
  const bodyLines = body.split('\n').filter((l) => l.trim());
  const findings = scanText(file, md);
  const safe = !findings.some((f) => f.level === 'high');
  const list = body.split('\n').filter((l) => /^\s*([-*+]|\d+[.)])\s+\S/.test(l)).length;
  const headings = (body.match(/^#{2,4}\s+\S/gm) ?? []).length;
  const hedges = (body.match(HEDGES) ?? []).length;
  const c = (id: string, level: SkillCheck['level'], ok: boolean, label: string, fix: string): SkillCheck => ({ id, level, ok, label, ...(ok ? {} : { fix }) });
  const checks: SkillCheck[] = [
    c('frontmatter', 'must', s.frontmatter, 'Starts with YAML frontmatter between --- lines', 'Open the file with ---, then name: and description:, then ---.'),
    c('name', 'must', /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) && name.length <= 64 && !/anthropic|claude/.test(name), 'Name is lowercase words joined by hyphens, 64 characters or fewer', name ? 'Use lowercase letters, numbers and hyphens only (for example "poster-layout"), 64 characters at most, without "claude" or "anthropic".' : 'Add a name: field, for example "poster-layout".'),
    c('description', 'must', desc.length > 0 && desc.length <= 1024 && !/<\/?[a-z][^>]*>/i.test(desc), 'Description is present, 1024 characters or fewer, no XML tags', desc ? 'Keep the description under 1024 characters and remove any <tags>.' : 'Add a description: field that says what the skill does and when to use it.'),
    c('body', 'must', bodyLines.length >= 8, 'Has real instructions (at least 8 lines)', 'Write the instructions: the steps, the rules and a check at the end.'),
    c('safe', 'must', safe, "Passes DI's security scan", 'Remove the lines the scan flagged. A skill must never tell an agent to hide things, run downloaded code, touch credentials or skip safety checks.'),
    c('when', 'should', /\b(use (it |this |this skill )?(when|for|before|after|whenever|to)|when (the )?(user|you|someone|asked)|trigger)/i.test(desc), 'Description says when to use it', 'End the description with "Use when ..." and the words a user would actually say.'),
    c('specific', 'should', desc.length >= 80, 'Description is specific (80+ characters)', 'Say exactly what the skill produces or checks, with the key terms an agent would match on.'),
    c('person', 'should', !/^(i |i'm |you |you can |let me |we )/i.test(desc) && !/\bI can\b/.test(desc), 'Description is written in the third person', 'Write "Designs poster layouts..." rather than "I can help you..." or "You can use this to...".'),
    c('sections', 'should', headings >= 2, 'Organised into sections (## headings)', 'Split the body into sections such as Workflow, Rules, Examples and Checklist.'),
    c('steps', 'should', list >= 5, 'Gives concrete steps or rules as a list', 'Turn the guidance into numbered steps and short imperative rules with real numbers (sizes, ratios, limits).'),
    c('examples', 'should', /```|^#{2,4}\s+.*example|\bexample[s]?:|\b(good|do):|\b(bad|don't):/im.test(body), 'Shows an example', 'Add a short example, ideally a good and a bad version side by side.'),
    c('avoid', 'should', /\b(avoid|don't|do not|never|anti-?patterns?|common mistakes)\b/i.test(body), 'Names what to avoid', 'Add an "Avoid" or "Common mistakes" list so the agent knows the failure modes.'),
    c('check', 'should', /^\s*[-*]\s+\[[ x]\]|^#{2,4}\s+.*(check|verify|review|qa|before you)/im.test(body), 'Ends with a check the agent runs', 'Finish with a short checklist ("- [ ] ...") the agent runs before it answers.'),
    c('length', 'should', lines <= 500, 'Under 500 lines (long detail goes in linked reference files)', 'Move long reference material into separate files (one level deep) and link to them from SKILL.md.'),
    c('timeless', 'should', !TIME_SENSITIVE.test(md), 'Nothing that goes stale ("as of 2025", "latest version")', 'Remove dated statements, or move them to an "Old patterns" note.'),
    c('direct', 'should', hedges <= Math.max(3, Math.round(bodyLines.length / 25)), 'Direct, not hedged ("use", not "you might want to")', 'Replace "you might want to / try to / consider" with direct instructions.'),
    c('paths', 'should', !/\b\w+\\\w+\.\w{1,5}\b/.test(body), 'File paths use forward slashes', 'Write paths as reference/guide.md, never reference\\guide.md.'),
  ];
  const should = checks.filter((x) => x.level === 'should');
  let score = Math.round((100 * should.filter((x) => x.ok).length) / should.length);
  if (checks.some((x) => x.level === 'must' && !x.ok)) score = Math.min(score, 40);
  return { score, name, description: desc, lines, checks, findings, safe };
}
