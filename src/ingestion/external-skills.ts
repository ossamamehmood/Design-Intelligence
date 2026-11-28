import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import type { CapabilityLifecycleStatus } from '../types.js';
import { auditSkillSecurity, extractActionableRules } from './skill-discovery.js';

export interface ExternalSkillSpec {
  id: string;
  owner: string;
  repo: string;
  branch: string;
  skillPath: string;
  license: string;
  category: 'ui_ux_hci' | 'motion_3d' | 'accessibility_qa' | 'graphic_brand';
}

export const VETTED_EXTERNAL_SKILLS: ExternalSkillSpec[] = [
  { id: 'better-ui', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-ui/SKILL.md', license: 'MIT', category: 'ui_ux_hci' },
  { id: 'better-typography', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-typography/SKILL.md', license: 'MIT', category: 'graphic_brand' },
  { id: 'better-colors', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-colors/SKILL.md', license: 'MIT', category: 'graphic_brand' },
  { id: 'better-motion', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-motion/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'better-accessibility', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-accessibility/SKILL.md', license: 'MIT', category: 'accessibility_qa' },
  { id: 'better-layout', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-layout/SKILL.md', license: 'MIT', category: 'ui_ux_hci' },
  { id: 'better-writing', owner: 'jakubkrehel', repo: 'skills', branch: 'main', skillPath: 'skills/better-writing/SKILL.md', license: 'MIT', category: 'graphic_brand' },
  { id: 'taste-skill', owner: 'Leonxlnx', repo: 'taste-skill', branch: 'main', skillPath: 'skills/taste-skill/SKILL.md', license: 'MIT', category: 'ui_ux_hci' },
  { id: 'gsap-core', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-core/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'gsap-scrolltrigger', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-scrolltrigger/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'gsap-timeline', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-timeline/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'gsap-performance', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-performance/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'gsap-react', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-react/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'gsap-plugins', owner: 'greensock', repo: 'gsap-skills', branch: 'main', skillPath: 'skills/gsap-plugins/SKILL.md', license: 'MIT', category: 'motion_3d' },
  { id: 'stitch-extract-design-md', owner: 'google-labs-code', repo: 'stitch-skills', branch: 'main', skillPath: 'plugins/stitch-design/skills/extract-design-md/SKILL.md', license: 'Apache-2.0', category: 'ui_ux_hci' },
  { id: 'stitch-manage-design-system', owner: 'google-labs-code', repo: 'stitch-skills', branch: 'main', skillPath: 'plugins/stitch-design/skills/manage-design-system/SKILL.md', license: 'Apache-2.0', category: 'ui_ux_hci' },
  // Design-quality / anti-slop packs. Vendored with their references + licences; executable tooling is excluded
  // and recorded (with DI-native equivalents) in each skill's SOURCE.json.
  { id: 'frontend-design', owner: 'anthropics', repo: 'skills', branch: 'main', skillPath: 'skills/frontend-design/SKILL.md', license: 'Apache-2.0', category: 'ui_ux_hci' },
  { id: 'hallmark', owner: 'Nutlope', repo: 'hallmark', branch: 'main', skillPath: 'skills/hallmark/SKILL.md', license: 'MIT', category: 'ui_ux_hci' },
  { id: 'impeccable', owner: 'pbakaus', repo: 'impeccable', branch: 'main', skillPath: '.agents/skills/impeccable/SKILL.md', license: 'Apache-2.0', category: 'ui_ux_hci' },
  { id: 'web-design-guidelines', owner: 'vercel-labs', repo: 'agent-skills', branch: 'main', skillPath: 'skills/web-design-guidelines/SKILL.md', license: 'MIT', category: 'accessibility_qa' },
  ...(
    [
      ['anti-ui-slop', 'Apache-2.0'],
      ['ui-design', 'Apache-2.0'],
      ['image-to-ui', 'MIT'],
      ['ui-radar', 'MIT'],
      ['uizze-ui', 'MIT'],
    ] as const
  ).map(([id, license]): ExternalSkillSpec => ({ id, owner: 'uizze', repo: 'uizze', branch: 'main', skillPath: `skills/${id}/SKILL.md`, license, category: 'ui_ux_hci' })),
  ...(
    [
      ['animate', 'motion_3d'],
      ['animate-expo', 'motion_3d'],
      ['animation-performance', 'motion_3d'],
      ['animation-vocabulary', 'motion_3d'],
      ['apple-design', 'motion_3d'],
      ['choreograph', 'motion_3d'],
      ['find-animation-opportunities', 'motion_3d'],
      ['gestures', 'motion_3d'],
      ['improve-animations', 'motion_3d'],
      ['remove-animations', 'motion_3d'],
      ['review-animations', 'motion_3d'],
      ['break-ui', 'accessibility_qa'],
      ['emil-design-eng', 'ui_ux_hci'],
      ['learn-taste', 'ui_ux_hci'],
      ['mobile-native', 'ui_ux_hci'],
      ['pick-ui-library', 'ui_ux_hci'],
      ['prototype', 'ui_ux_hci'],
      ['ask-emil', 'ui_ux_hci'],
      ['ask-sonner', 'ui_ux_hci'],
      ['write-swift', 'ui_ux_hci'],
    ] as const
  ).map(([id, category]): ExternalSkillSpec => ({ id, owner: 'emilkowalski', repo: 'skills', branch: 'main', skillPath: `skills/${id}/SKILL.md`, license: 'MIT', category })),
];

export interface ExternalImportRecord {
  id: string;
  source: string;
  license: string;
  status: CapabilityLifecycleStatus;
  reason?: string;
  localPath?: string;
}

export async function importExternalSkills(
  config: DIConfig,
  store: KnowledgeStore,
  specs: ExternalSkillSpec[] = VETTED_EXTERNAL_SKILLS
): Promise<ExternalImportRecord[]> {
  const baseDir = path.join(config.rootDir, 'external-skills');
  fs.mkdirSync(baseDir, { recursive: true });
  const results: ExternalImportRecord[] = [];

  for (const spec of specs) {
    const rawUrl = `https://raw.githubusercontent.com/${spec.owner}/${spec.repo}/${spec.branch}/${spec.skillPath}`;
    const destDir = path.join(baseDir, `${spec.owner}-${spec.repo}`, spec.id);
    const destFile = path.join(destDir, 'SKILL.md');

    try {
      let content: string;
      if (fs.existsSync(destFile)) {
        content = fs.readFileSync(destFile, 'utf8');
      } else {
        const res = await fetch(rawUrl, { headers: { 'User-Agent': 'design-intelligence-ingestor' } });
        if (!res.ok) {
          results.push({ id: spec.id, source: rawUrl, license: spec.license, status: 'rejected', reason: `HTTP ${res.status}` });
          continue;
        }
        content = await res.text();
        fs.mkdirSync(destDir, { recursive: true });
        fs.writeFileSync(destFile, content, 'utf8');
        fs.writeFileSync(
          path.join(destDir, 'SOURCE.json'),
          JSON.stringify({ source: rawUrl, license: spec.license, importedAt: new Date().toISOString() }, null, 2),
          'utf8'
        );
      }

      const audit = auditSkillSecurity(destDir, content);
      if (audit.status === 'review_needed') {
        results.push({
          id: spec.id,
          source: rawUrl,
          license: spec.license,
          status: 'rejected',
          reason: `Security audit flagged: ${audit.findings.join('; ')}`,
          localPath: destFile,
        });
        continue;
      }

      const rules = extractActionableRules(content, 12);
      store.upsert({
        id: `ext-skill-${spec.id}`,
        domain: 'technical',
        category: `skill_${spec.category}`,
        title: `External Skill: ${spec.id} (${spec.owner}/${spec.repo})`,
        summary: `${spec.license}-licensed external skill integrated into DI Brain (${rules.length} actionable rules)`,
        content: [
          `Source: ${rawUrl} (${spec.license})`,
          rules.length > 0 ? `Key Rules:\n${rules.map((r) => `- ${r}`).join('\n')}` : '',
          `\nFull Instructions:\n${content.slice(0, 6000)}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        tags: ['external-skill', spec.id, spec.category, spec.license.toLowerCase(), 'clean'],
        source: { type: 'skill', ref: rawUrl, confidence: 'confirmed' },
      });

      store.addEdge(`ext-skill-${spec.id}`, 'supports_discipline', spec.category, 1.0);
      results.push({ id: spec.id, source: rawUrl, license: spec.license, status: 'integrated', localPath: destFile });
    } catch (err) {
      results.push({
        id: spec.id,
        source: rawUrl,
        license: spec.license,
        status: 'rejected',
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Repo-relative paths: committed manifests must not embed machine-specific (username) paths.
  const portable = results.map((r) => (r.localPath ? { ...r, localPath: path.relative(config.rootDir, r.localPath).replace(/\\/g, '/') } : r));
  fs.writeFileSync(path.join(config.publicDataDir, 'external-skills-manifest.json'), JSON.stringify(portable, null, 2), 'utf8');
  return results;
}
