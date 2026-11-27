import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { SkillRecord } from '../types.js';

function parseFrontmatter(content: string): { name?: string; description?: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};
  const block = match[1];
  const nameMatch = block.match(/^name:\s*(.+)$/m);
  const descMatch = block.match(/^description:\s*(.+)$/m);
  return {
    name: nameMatch?.[1]?.trim().replace(/^['"]|['"]$/g, ''),
    description: descMatch?.[1]?.trim().replace(/^['"]|['"]$/g, ''),
  };
}

function classifySkill(name: string, description: string): SkillRecord['category'] {
  const hay = `${name} ${description}`.toLowerCase();
  if (/brand|logo|graphic|editorial|copy|illustration|canvas-design|banner|favicon/.test(hay)) {
    return 'graphic_brand';
  }
  if (/motion|anim|gsap|threejs|remotion|3d|spline|magic-animator|scroll/.test(hay)) {
    return 'motion_3d';
  }
  if (/a11y|wcag|accesslint|audit|eval|playwright|qa|visual-validator|testing/.test(hay)) {
    return 'accessibility_qa';
  }
  if (/ui|ux|figma|hig|design-system|design-tokens|shadcn|radix|mobile-design|minimalist|brutalist/.test(hay)) {
    return 'ui_ux_hci';
  }
  if (/react|next|tailwind|frontend|svelte|css|typescript|vite|expo|swiftui/.test(hay)) {
    return 'frontend_engineering';
  }
  if (/research|strategy|product-manager|competitor|ab-test|analytics|seo|cro/.test(hay)) {
    return 'research_strategy';
  }
  return 'other';
}

export class SkillDiscoveryEngine {
  private config: DIConfig;
  private registryPath: string;

  constructor(config: DIConfig) {
    this.config = config;
    this.registryPath = path.join(config.publicDataDir, 'skill-registry.json');
  }

  /**
   * Scans the local Antigravity skills directory, parses SKILL.md metadata,
   * classifies design/engineering relevance, and persists the registry.
   */
  syncRegistry(): SkillRecord[] {
    const records: SkillRecord[] = [];
    if (!fs.existsSync(this.config.skillsDir)) {
      return records;
    }

    const dirs = fs.readdirSync(this.config.skillsDir, { withFileTypes: true });
    for (const dir of dirs) {
      if (!dir.isDirectory()) continue;
      const skillMd = path.join(this.config.skillsDir, dir.name, 'SKILL.md');
      if (!fs.existsSync(skillMd)) continue;

      try {
        const raw = fs.readFileSync(skillMd, 'utf8').slice(0, 4096);
        const fm = parseFrontmatter(raw);
        const name = fm.name || dir.name;
        const description = fm.description || '';
        const category = classifySkill(name, description);

        records.push({
          name,
          description,
          path: skillMd,
          category,
          securityStatus: 'clean',
          integrationStatus: category === 'other' ? 'indexed' : 'active',
        });
      } catch {
        // Skip unreadable skill files
      }
    }

    records.sort((a, b) => a.name.localeCompare(b.name));
    fs.writeFileSync(this.registryPath, JSON.stringify(records, null, 2), 'utf8');
    return records;
  }

  loadRegistry(): SkillRecord[] {
    if (fs.existsSync(this.registryPath)) {
      return JSON.parse(fs.readFileSync(this.registryPath, 'utf8')) as SkillRecord[];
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
