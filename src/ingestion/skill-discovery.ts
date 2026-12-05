import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import type { SkillRecord } from '../types.js';
import { scanText } from '../security/skill-scan.js';

/**
 * Reads a top-level scalar from YAML frontmatter: plain, single/double-quoted, and block scalars
 * (`>`, `>-`, `|`, `|-` — folded or literal), which many published skills use for long descriptions.
 */
export function frontmatterValue(block: string, key: string): string | undefined {
  const lines = block.split(/\r?\n/);
  const i = lines.findIndex((l) => new RegExp(`^${key}:(\\s|$)`).test(l));
  if (i < 0) return undefined;
  const raw = lines[i].slice(key.length + 1).trim();
  const block_ = raw.match(/^([>|])[+-]?\s*$/);
  // Block scalars (> or |) and plain multi-line scalars (value starts on the next, indented lines).
  if (block_ || raw === '') {
    const body: string[] = [];
    for (let j = i + 1; j < lines.length; j++) {
      if (lines[j].trim() === '') {
        body.push('');
        continue;
      }
      if (!/^\s/.test(lines[j])) break;
      body.push(lines[j].trim());
    }
    while (body.length && body[body.length - 1] === '') body.pop();
    if (!body.length) return undefined;
    return block_?.[1] === '|' ? body.join('\n') : body.join(' ').replace(/\s+/g, ' ').trim();
  }
  if (/^".*"$/.test(raw)) return raw.slice(1, -1).replace(/\\"/g, '"').replace(/\\n/g, ' ').replace(/\\\\/g, '\\');
  if (/^'.*'$/.test(raw)) return raw.slice(1, -1).replace(/''/g, "'");
  return raw || undefined;
}

function parseFrontmatter(content: string): { name?: string; description?: string; body: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { body: content };
  const block = match[1];
  const body = match[2] ?? '';
  return { name: frontmatterValue(block, 'name'), description: frontmatterValue(block, 'description'), body };
}

function classifySkill(name: string, description: string): SkillRecord['category'] {
  // The name is the cleanest signal (a motion skill may mention "logos" in its description), so try it alone first.
  const byName = classifyText(name.toLowerCase());
  return byName !== 'other' ? byName : classifyText(`${name} ${description}`.toLowerCase());
}

function classifyText(hay: string): SkillRecord['category'] {
  if (/brand|logo|graphic|editorial|copy|illustration|canvas-design|banner|favicon|typograph|font|colou?r|palette|\btheme/.test(hay)) {
    return 'graphic_brand';
  }
  if (/motion|anim|gsap|threejs|webgl|shader|remotion|3d|spline|magic-animator|scroll|gesture|transition/.test(hay)) {
    return 'motion_3d';
  }
  if (/a11y|wcag|accesslint|audit|eval|playwright|qa|visual-validator|testing|web vitals|core-web-vitals|lighthouse|^break$|break-ui|state-machine|edge cases/.test(hay)) {
    return 'accessibility_qa';
  }
  if (/ui|ux|figma|hig|design-system|design-tokens|design-?md|shadcn|radix|mobile-design|minimalist|brutalist|slop|layout|onboarding|signup|paywall|popup|pricing|checkout|conversion|\bcro\b|taste|interface/.test(hay)) {
    return 'ui_ux_hci';
  }
  if (/react|next|tailwind|frontend|svelte|css|typescript|vite|expo|swiftui|composition/.test(hay)) {
    return 'frontend_engineering';
  }
  if (/research|strategy|product-manager|competitor|ab-test|analytics|seo|cro/.test(hay)) {
    return 'research_strategy';
  }
  return 'other';
}

const SUSPICIOUS_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Remote shell pipe (curl/wget | sh/bash)', regex: /\b(curl|wget)\b[^\n|]*\|\s*(sh|bash|zsh)\b/i },
  { label: 'PowerShell Invoke-Expression (IEX)', regex: /\b(Invoke-Expression|iex)\b/i },
  { label: 'Dynamic eval/Function execution', regex: /\b(eval\(|new Function\()/ },
  { label: 'Base64 decode to shell', regex: /base64\s+(-d|--decode)[^\n]*\|\s*(sh|bash)/i },
];

export function auditSkillSecurity(skillDir: string, skillMdContent: string): {
  status: 'clean' | 'review_needed';
  findings: string[];
  hasScripts: boolean;
} {
  const findings: string[] = [];
  const scriptsDir = path.join(skillDir, 'scripts');
  const hasScripts = fs.existsSync(scriptsDir);

  const checkText = (label: string, text: string) => {
    for (const p of SUSPICIOUS_PATTERNS) {
      if (p.regex.test(text)) {
        findings.push(`${label}: ${p.label}`);
      }
    }
    // The stricter prompt-safety rules (override, concealment, credentials, exfiltration, permission bypass, hidden Unicode).
    for (const f of scanText(label, text)) if (f.level === 'high') findings.push(`${label}:${f.line}: ${f.rule}`);
  };

  checkText('SKILL.md', skillMdContent);

  if (hasScripts) {
    try {
      const files = fs.readdirSync(scriptsDir, { withFileTypes: true });
      for (const f of files) {
        if (!f.isFile()) continue;
        const fp = path.join(scriptsDir, f.name);
        const content = fs.readFileSync(fp, 'utf8').slice(0, 65536);
        checkText(`scripts/${f.name}`, content);
      }
    } catch {
      findings.push('scripts/: Unable to read scripts directory');
    }
  }

  return {
    status: findings.length > 0 ? 'review_needed' : 'clean',
    findings,
    hasScripts,
  };
}

function inspectSupportingResources(skillDir: string): { refCount: number; refSummary: string[] } {
  let refCount = 0;
  const refSummary: string[] = [];
  for (const sub of ['references', 'resources', 'examples', 'templates']) {
    const dir = path.join(skillDir, sub);
    if (!fs.existsSync(dir)) continue;
    try {
      const files = fs.readdirSync(dir, { withFileTypes: true }).filter((f) => f.isFile());
      refCount += files.length;
      for (const f of files.slice(0, 3)) {
        if (/\.(md|txt|json|csv)$/i.test(f.name)) {
          const snippet = fs.readFileSync(path.join(dir, f.name), 'utf8').slice(0, 600).replace(/\s+/g, ' ').trim();
          refSummary.push(`${sub}/${f.name}: ${snippet}`);
        } else {
          refSummary.push(`${sub}/${f.name}`);
        }
      }
    } catch {
      // Non-fatal
    }
  }
  return { refCount, refSummary };
}

/**
 * Deterministic 0–100 quality score for a skill, used to rank search results: clear trigger description, substantive
 * structured instructions, runnable examples, supporting resources and a clean security audit.
 */
export function skillQuality(description: string, body: string, audit: { status: 'clean' | 'review_needed'; hasScripts: boolean }, refCount: number): number {
  let q = 0;
  const d = description.trim();
  if (d.length >= 60 && d.length <= 1024) q += 20;
  else if (d.length > 0) q += 8;
  if (/\buse (it )?(when|for|to)\b|\btrigger/i.test(d)) q += 10;
  const b = body.trim();
  if (b.length >= 800) q += 15;
  if (b.length >= 2500) q += 5;
  if ((b.match(/^#{1,3}\s/gm) ?? []).length >= 3) q += 10;
  if (/```/.test(b)) q += 10;
  if (refCount > 0) q += 10;
  if (audit.status === 'clean') q += 15;
  if (audit.hasScripts) q += 5;
  return Math.min(100, q);
}

export function extractActionableRules(body: string, maxRules = 8): string[] {
  const lines = body.split(/\r?\n/);
  const rules: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const clean = trimmed.replace(/^[-*\d.]+\s+/, '').replace(/\*\*/g, '').trim();
      if (clean.length >= 12 && clean.length <= 220) {
        rules.push(clean);
        if (rules.length >= maxRules) break;
      }
    }
  }
  return rules;
}

/**
 * Registry paths are stored portably: skills inside DI's own checkout as "@di/…" (works wherever the repo is
 * cloned), other skills home-relative as "~/…" (never embeds the local username).
 */
export function toPortablePath(p: string, rootDir?: string): string {
  if (rootDir) {
    const rel = path.relative(rootDir, p);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) return `@di/${rel.replace(/\\/g, '/')}`;
  }
  const home = os.homedir();
  return p.startsWith(home) ? `~${p.slice(home.length)}`.replace(/\\/g, '/') : p;
}

export function fromPortablePath(p: string, rootDir?: string): string {
  if (p.startsWith('@di/') && rootDir) return path.join(rootDir, p.slice(4));
  return p.startsWith('~/') || p.startsWith('~\\') ? path.join(os.homedir(), p.slice(2)) : p;
}

export class SkillDiscoveryEngine {
  private config: DIConfig;
  private registryPath: string;

  constructor(config: DIConfig) {
    this.config = config;
    this.registryPath = path.join(config.publicDataDir, 'skill-registry.json');
  }

  private findSkillFilesRecursive(rootDir: string, maxDepth = 6): string[] {
    const found: string[] = [];
    if (!fs.existsSync(rootDir)) return found;
    const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'output', 'design-intelligence', 'external-skills', '__pycache__']);

    const walk = (dir: string, depth: number) => {
      if (depth > maxDepth) return;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        if (entry.isDirectory()) {
          const full = path.join(dir, entry.name);
          // Skip DI's own checkout and build/output folders — but never a folder that is itself a skill
          // (skills/design-intelligence/SKILL.md shares the repo's name).
          if (SKIP_DIRS.has(entry.name) && !fs.existsSync(path.join(full, 'SKILL.md'))) continue;
          walk(full, depth + 1);
        } else if (entry.isFile() && entry.name.toUpperCase() === 'SKILL.MD') {
          found.push(path.join(dir, entry.name));
        }
      }
    };

    walk(rootDir, 0);
    return found;
  }

  /**
   * Recursively scans all configured system & workspace skill directories,
   * deduplicates overlapping copies, parses full SKILL.md bodies + supporting resources,
   * runs security audits on SKILL.md + scripts/, classifies skills,
   * and ingests all active design/engineering skills into KnowledgeStore.
   */
  syncRegistry(store?: KnowledgeStore): SkillRecord[] {
    const records: SkillRecord[] = [];
    const seenNames = new Set<string>();
    const defaultRoot = path.join(process.env.USERPROFILE || process.env.HOME || '', '.agents', 'skills');
    // DI's own skill packs ship with the repo and come first, then the vetted third-party skills vendored in
    // external-skills/ (licences + provenance in each SOURCE.json); both win name collisions with copies elsewhere.
    const repoSkills = path.join(this.config.rootDir, 'skills');
    const vendored = path.join(this.config.rootDir, 'external-skills');
    const roots = [
      ...(fs.existsSync(repoSkills) ? [repoSkills] : []),
      ...(fs.existsSync(vendored) ? [vendored] : []),
      ...(path.resolve(this.config.skillsDir) === path.resolve(defaultRoot) ? [this.config.skillsDir, ...(this.config.extraSkillDirs ?? [])] : [this.config.skillsDir]),
    ];

    const skillFiles = roots.flatMap((r) => this.findSkillFilesRecursive(r));

    for (const skillMd of skillFiles) {
      const skillDir = path.dirname(skillMd);
      const dirName = path.basename(skillDir);

      try {
        const raw = fs.readFileSync(skillMd, 'utf8');
        const fm = parseFrontmatter(raw);
        const name = fm.name || dirName;
        const normalizedKey = name.toLowerCase();
        if (seenNames.has(normalizedKey)) continue;
        seenNames.add(normalizedKey);

        const description = fm.description || '';
        const category = classifySkill(name, description);
        const audit = auditSkillSecurity(skillDir, raw);
        const integrationStatus: SkillRecord['integrationStatus'] = category === 'other' ? 'indexed' : 'active';

        const record: SkillRecord = {
          name,
          description,
          path: skillMd,
          category,
          securityStatus: audit.status,
          securityFindings: audit.findings.length > 0 ? audit.findings : undefined,
          hasScripts: audit.hasScripts,
          integrationStatus,
          quality: skillQuality(description, fm.body, audit, inspectSupportingResources(skillDir).refCount),
        };
        records.push(record);

        if (store && integrationStatus === 'active') {
          const rules = extractActionableRules(fm.body, 10);
          const trimmedBody = fm.body.trim().slice(0, 6000);
          const support = inspectSupportingResources(skillDir);
          store.upsert({
            id: `skill-${name}`,
            domain: 'technical',
            category: `skill_${category}`,
            title: `Skill: ${name}`,
            summary: description || `Active ${category} skill (${audit.status})`,
            content: [
              `Skill: ${name}`,
              `Category: ${category}`,
              `Security Status: ${audit.status}`,
              `Supporting Resources Inspected: ${support.refCount}`,
              rules.length > 0 ? `\nKey Rules:\n${rules.map((r) => `- ${r}`).join('\n')}` : '',
              support.refSummary.length > 0 ? `\nSupporting References:\n${support.refSummary.map((r) => `- ${r}`).join('\n')}` : '',
              `\nDocumentation:\n${trimmedBody}`,
            ]
              .filter(Boolean)
              .join('\n'),
            tags: ['skill', category, name.toLowerCase(), audit.status],
            source: {
              type: 'skill',
              ref: skillMd,
              confidence: audit.status === 'clean' ? 'confirmed' : 'experimental',
            },
          });
        }
      } catch {
        // Skip unreadable skill files
      }
    }

    records.sort((a, b) => a.name.localeCompare(b.name));
    // Store home-relative paths ("~/…") so the committed registry never embeds the local username.
    fs.writeFileSync(this.registryPath, JSON.stringify(records.map((r) => ({ ...r, path: toPortablePath(r.path, this.config.rootDir) })), null, 2), 'utf8');
    return records;
  }

  loadRegistry(): SkillRecord[] {
    if (fs.existsSync(this.registryPath)) {
      return (JSON.parse(fs.readFileSync(this.registryPath, 'utf8')) as SkillRecord[]).map((r) => {
        // Older registries stored repo skills home-relative; re-anchor any path that points into a DI checkout.
        const legacy = r.path.match(/[/\\](skills|external-skills)[/\\].+$/);
        const resolved = fromPortablePath(r.path, this.config.rootDir);
        if (!fs.existsSync(resolved) && legacy && /design-intelligence/i.test(r.path)) {
          const candidate = path.join(this.config.rootDir, legacy[0].slice(1));
          if (fs.existsSync(candidate)) return { ...r, path: candidate };
        }
        return { ...r, path: resolved };
      });
    }
    return this.syncRegistry();
  }

  findRelevantSkills(query: string, limit = 8): SkillRecord[] {
    const terms = query
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2);
    const all = this.loadRegistry().filter((s) => s.category !== 'other');

    const scored = all
      .map((skill) => {
        const hay = `${skill.name} ${skill.description} ${skill.category}`.toLowerCase();
        let score = 0;
        for (const t of terms) {
          if (skill.name.toLowerCase().includes(t)) score += 3;
          if (hay.includes(t)) score += 1;
        }
        return { skill, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.slice(0, limit).map((x) => x.skill);
  }
}
