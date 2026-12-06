import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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
  category: 'ui_ux_hci' | 'motion_3d' | 'accessibility_qa' | 'graphic_brand' | 'frontend_engineering';
  /** Folder under skill-library/: <collection>/<DI name>. */
  dir: string;
}

/**
 * DI's skill library (skill-library/<collection>/<name>/): one data file is the single source of truth, so a new
 * skill is added by vendoring its folder (with SOURCE.json) and one catalog entry. owner, repo, branch and skillPath
 * are provenance for re-scans and licence notices; DI only ever shows a skill by its own name. tests/skills.test.ts checks both
 * directions (every catalog entry is vendored, every vendored folder is catalogued) plus licences and the
 * no-executables policy.
 */
export const VETTED_EXTERNAL_SKILLS: ExternalSkillSpec[] = (() => {
  const file = fileURLToPath(new URL('../../skill-library/catalog.json', import.meta.url));
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as ExternalSkillSpec[];
  } catch {
    return [];
  }
})();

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
  const baseDir = path.join(config.rootDir, 'skill-library');
  fs.mkdirSync(baseDir, { recursive: true });
  const results: ExternalImportRecord[] = [];

  for (const spec of specs) {
    const rawUrl = `https://raw.githubusercontent.com/${spec.owner}/${spec.repo}/${spec.branch}/${spec.skillPath}`;
    const where = `skill-library/${spec.dir}`;
    const destDir = path.join(baseDir, spec.dir);
    const destFile = path.join(destDir, 'SKILL.md');

    try {
      let content: string;
      if (fs.existsSync(destFile)) {
        content = fs.readFileSync(destFile, 'utf8');
      } else {
        const res = await fetch(rawUrl, { headers: { 'User-Agent': 'design-intelligence-ingestor' } });
        if (!res.ok) {
          results.push({ id: spec.id, source: where, license: spec.license, status: 'rejected', reason: `HTTP ${res.status}` });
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
          source: where,
          license: spec.license,
          status: 'rejected',
          reason: `Security audit flagged: ${audit.findings.join('; ')}`,
          localPath: destFile,
        });
        continue;
      }

      const rules = extractActionableRules(content, 12);
      store.upsert({
        id: `lib-skill-${spec.id}`,
        domain: 'technical',
        category: `skill_${spec.category}`,
        title: `DI library skill: ${spec.id}`,
        summary: `DI skill library, ${spec.category.replace(/_/g, ' ')} (${rules.length} actionable rules)`,
        content: [
          rules.length > 0 ? `Key Rules:\n${rules.map((r) => `- ${r}`).join('\n')}` : '',
          `\nFull Instructions:\n${content.slice(0, 6000)}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
        tags: ['library-skill', spec.id, spec.category, spec.license.toLowerCase(), 'clean'],
        source: { type: 'skill', ref: `skill-library/${spec.dir}`, confidence: 'confirmed' },
      });

      store.addEdge(`lib-skill-${spec.id}`, 'supports_discipline', spec.category, 1.0);
      results.push({ id: spec.id, source: where, license: spec.license, status: 'integrated', localPath: destFile });
    } catch (err) {
      results.push({
        id: spec.id,
        source: where,
        license: spec.license,
        status: 'rejected',
        reason: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Repo-relative paths: committed manifests must not embed machine-specific (username) paths.
  const portable = results.map((r) => (r.localPath ? { ...r, localPath: path.relative(config.rootDir, r.localPath).replace(/\\/g, '/') } : r));
  fs.writeFileSync(path.join(config.publicDataDir, 'skill-library-manifest.json'), JSON.stringify(portable, null, 2), 'utf8');
  return results;
}
