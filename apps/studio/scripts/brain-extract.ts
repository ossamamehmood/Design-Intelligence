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


// Hand-picked rules from the web-craft skills the planner would not rank first, pinned ahead of the plan so they
// reach the designer prompt. Only rules a one-shot generator can act on (no agent workflow, no tool calls).
const PINNED: Record<string, Array<{ skill: string; rules: string[] }>> = {
  landing: [
    { skill: 'designed-not-generated', rules: [
      'Headline, one sentence and the main button all show inside the first 1280x800 screen; headline 7 words or fewer, sentence 12 or fewer.',
      'One primary button style, one container width capped and centred, one radius per nesting level; never a card inside a card.',
      'overflow-x: clip on html and body (never hidden, never 100vw widths); image tracks use minmax(0,1fr) and display headings get overflow-wrap: break-word; min-width: 0.',
      'Never invent metrics, testimonials or logo walls, and never a purple-to-blue gradient or emoji used as icons.',
    ] },
    { skill: 'frontend-taste', rules: [
      'Equal left and right content edges: every block sits on the container lines or the grid columns.',
      'Every linked card lifts about 2px on hover and photos zoom 1.02 inside their frame; nothing tilts and text never parallaxes.',
      'Buttons name a verb and an object; at most two actions in the hero.',
    ] },
    { skill: 'award-caliber-sites', rules: [
      'One easing family for the page; bigger things move slower; staggers of 20-80ms; animate only transform, opacity and clip-path.',
    ] },
  ],
  app: [
    { skill: 'interface-polish', rules: [
      'Every interactive element has hover, :focus-visible, active and disabled states that look deliberate.',
      'Tabular numerals for numbers that change or line up; align numbers right in tables.',
    ] },
    { skill: 'designed-not-generated', rules: [
      'One primary button style and one radius per nesting level; never a card inside a card or emoji used as icons.',
    ] },
  ],
  dashboard: [
    { skill: 'interface-polish', rules: [
      'Tabular numerals for every figure; numbers right-aligned in tables; units and deltas set smaller than the value.',
      'Every interactive element has hover, :focus-visible and active states.',
    ] },
    { skill: 'designed-not-generated', rules: [
      'One radius per nesting level, never a card inside a card; no decorative status dots that mean nothing.',
    ] },
  ],
  mobile: [
    { skill: 'interface-polish', rules: [
      'Tap targets at least 44px tall with 8px between them; pressed states on every control.',
    ] },
  ],
  email: [
    { skill: 'designed-not-generated', rules: [
      'One primary button, a verb and an object; never invented numbers, quotes or logo walls.',
    ] },
  ],
  system: [
    { skill: 'designed-not-generated', rules: [
      'All tokens as custom properties on :root; one radius per nesting level; one primary button style.',
      ':focus-visible styles on every interactive component and a prefers-reduced-motion fallback.',
    ] },
  ],
  motion: [
    { skill: 'award-caliber-sites', rules: [
      'One easing family; bigger things move slower; stagger related items 20-80ms apart.',
      'Animate only transform, opacity, clip-path and shader uniforms; never width, height, top or left, and never transition: all.',
    ] },
    { skill: 'scroll-pointer-motion', rules: [
      'Scroll and pointer effects stay inside their own section, rest under prefers-reduced-motion and never hide content when scripts are off.',
    ] },
  ],
};

const rt = new DIRuntime(process.cwd());
const topics: Record<string, { skills: Array<{ name: string; trust: string; rules: string[] }>; guidance: string }> = {};
const used = new Set<string>();
for (const [job, j] of Object.entries(JOBS)) {
  const plan = planSkills(rt, { task: j.task, deliverables: j.deliverables, topics: j.topics, limit: 8, scope: 'curated' });
  const pins = PINNED[job] ?? [];
  const pinnedNames = new Set(pins.map((p) => p.skill));
  const rest = plan.skills.filter((s) => !pinnedNames.has(s.name)).slice(0, Math.max(0, 8 - pins.length));
  const skills = [...pins.map((p) => ({ name: p.skill, trust: 'vetted', rules: p.rules.slice(0, 4) })), ...rest.map((s) => ({ name: s.name, trust: s.trust, rules: s.rules.slice(0, 4) }))];
  topics[job] = {
    skills,
    guidance: [...pins.flatMap((p) => p.rules), ...rest.flatMap((s) => s.rules.slice(0, 3))].filter((r, i, a) => a.indexOf(r) === i).slice(0, 18).join('\n'),
  };
  skills.forEach((s) => used.add(s.name));
}

// DI's own packs: the strongest rules of each, so the Studio prompt carries the creative director's judgement.
const packs: Record<string, string[]> = {};
for (const dir of fs.readdirSync(path.join(process.cwd(), 'skills'))) {
  const file = path.join(process.cwd(), 'skills', dir, 'SKILL.md');
  if (fs.existsSync(file)) packs[dir] = keyRules(fs.readFileSync(file, 'utf8')).slice(0, 8);
}

const model = loadLearnedModel(path.join(process.cwd(), 'data/public/learned.json'));
const catalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'skill-library/catalog.json'), 'utf8')) as unknown[];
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
