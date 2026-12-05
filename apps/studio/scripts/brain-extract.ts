/**
 * Prints DI Studio's brain as JSON: for every Studio job, the curated skill plan (DI packs + vetted skills only,
 * reproducible on any machine), their strongest rules, plus the community's learned lessons and priors.
 * Run from the repo root by build-brain.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DIRuntime } from '../../../src/core/runtime.js';
import { keyRules, planSkills } from '../../../src/skills/router.js';
import { globalPreferenceWeights, loadLearnedModel } from '../../../src/learning/collective.js';

const JOBS: Record<string, { task: string; deliverables: string[]; topics: string[] }> = {
  landing: { task: 'award-level marketing landing page website with distinctive hero, sections, motion and conversion', deliverables: ['landing-page'], topics: ['ui-craft', 'anti-slop', 'layout', 'typography', 'motion', 'copy'] },
  app: { task: 'web app product UI screen with navigation, states and components', deliverables: ['dashboard'], topics: ['ui-craft', 'ux', 'layout', 'accessibility'] },
  dashboard: { task: 'data dense analytics dashboard with charts, tables and KPIs', deliverables: ['dashboard'], topics: ['data', 'ux', 'ui-craft', 'layout'] },
  mobile: { task: 'native-feeling mobile app screens with gestures and bottom navigation', deliverables: ['mobile-app'], topics: ['mobile', 'ux', 'ui-craft', 'typography'] },
  poster: { task: 'striking poster with type as image and strong composition', deliverables: ['poster'], topics: ['graphic', 'typography', 'color', 'brand'] },
  social: { task: 'scroll-stopping social media post, ad creative and carousel for instagram and linkedin', deliverables: ['social-campaign'], topics: ['graphic', 'typography', 'brand', 'copy'] },
  deck: { task: 'pitch deck presentation slides with one idea per slide and real charts', deliverables: ['presentation'], topics: ['graphic', 'typography', 'data', 'layout'] },
  brand: { task: 'brand identity board with logo, wordmark, palette, typography, voice and applications', deliverables: ['brand-identity'], topics: ['brand', 'typography', 'color', 'graphic'] },
  logo: { task: 'logo design concepts: wordmark, monogram, symbol and combination marks drawn in SVG, tested at favicon size', deliverables: ['brand-identity'], topics: ['brand', 'typography', 'graphic'] },
  email: { task: 'responsive html marketing email with clear hierarchy', deliverables: ['email'], topics: ['ui-craft', 'copy', 'layout'] },
  system: { task: 'design system style guide with tokens, type scale, colour roles and components', deliverables: ['design-system'], topics: ['typography', 'color', 'layout', 'ui-craft', 'accessibility'] },
  motion: { task: 'animated motion graphics piece with kinetic typography and choreographed scenes', deliverables: ['motion'], topics: ['motion', 'motion-graphics', 'typography'] },
};

const rt = new DIRuntime(process.cwd());
const topics: Record<string, { skills: Array<{ name: string; trust: string; rules: string[] }>; guidance: string }> = {};
const used = new Set<string>();
for (const [job, j] of Object.entries(JOBS)) {
  const plan = planSkills(rt, { task: j.task, deliverables: j.deliverables, topics: j.topics, limit: 8, scope: 'curated' });
  topics[job] = {
    skills: plan.skills.map((s) => ({ name: s.name, trust: s.trust, rules: s.rules.slice(0, 4) })),
    guidance: plan.skills.flatMap((s) => s.rules.slice(0, 3)).filter((r, i, a) => a.indexOf(r) === i).slice(0, 18).join('\n'),
  };
  plan.skills.forEach((s) => used.add(s.name));
}

// DI's own packs: the strongest rules of each, so the Studio prompt carries the creative director's judgement.
const packs: Record<string, string[]> = {};
for (const dir of fs.readdirSync(path.join(process.cwd(), 'skills'))) {
  const file = path.join(process.cwd(), 'skills', dir, 'SKILL.md');
  if (fs.existsSync(file)) packs[dir] = keyRules(fs.readFileSync(file, 'utf8')).slice(0, 8);
}

const model = loadLearnedModel(path.join(process.cwd(), 'data/public/learned.json'));
const catalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'external-skills/catalog.json'), 'utf8')) as unknown[];
process.stdout.write(
  JSON.stringify({
    version: 1,
    builtAt: new Date().toISOString().slice(0, 10),
    skillCount: catalog.length + Object.keys(packs).length,
    topics,
    packs,
    lessons: model?.lessons ?? [],
    priors: globalPreferenceWeights(model),
    learned: model,
    strategies: JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data/public/strategies.json'), 'utf8')).strategies,
  }, null, 1)
);
