/**
 * Skill Router — picks the right skills for a design task and turns them into usable guidance.
 *
 * Every indexed skill (DI's own packs, the vetted third-party packs in skill-library/, and the skills on this
 * machine) is a candidate. For a task the router:
 *  1. derives the design topics it touches (from deliverables, constraints and the words of the request);
 *  2. searches the library per topic and ranks skills by relevance × quality × trust (DI > vetted > local),
 *     never using skills that failed the security scan;
 *  3. keeps the list diverse (no single pack floods the plan) and drops meta "router" skills;
 *  4. extracts each skill's strongest actionable rules and says how DI itself enforces the topic.
 *
 * Precedence is explicit and always included: the user's command wins over every skill.
 */
import { learnedLessons, learnedSkillWeight } from '../learning/collective.js';
import fs from 'node:fs';
import path from 'node:path';
import type { DIRuntime } from '../core/runtime.js';
import type { SkillRecord } from '../types.js';
import { searchSkills, classifySkill } from './runtime.js';

export type SkillTrust = 'di' | 'vetted' | 'local';

export interface SkillPlanItem {
  name: string;
  summary: string;
  why: string;
  topics: string[];
  trust: SkillTrust;
  category: string;
  quality?: number;
  score: number;
  nativeTool?: string;
  enforcedBy: string;
  rules: string[];
  load: { tool: 'di_load_skill'; name: string; uri: string };
}

export interface SkillPlan {
  task: string;
  topics: string[];
  precedence: string[];
  skills: SkillPlanItem[];
  /** Compact text for model prompts: precedence + each skill's rules. */
  guidance: string;
}

export const PRECEDENCE = [
  "1. The user's explicit instructions: brief, brand name, colours, fonts, copy, deliverables, constraints and anything they said not to do.",
  '2. Accessibility and legal requirements (WCAG 2.2 AA or the level the brief asks for; licences of fonts and assets).',
  "3. DI's verified design system for the project (contrast-solved colours, type scale, spacing, motion language).",
  '4. Skill guidance — apply it to raise craft only where it does not conflict with 1–3; never let a skill change what the user asked for.',
];

interface Topic {
  id: string;
  label: string;
  query: string;
  weight: number;
  triggers?: RegExp;
  deliverables?: string[];
  enforcedBy: string;
}

const UI = ['landing-page', 'portfolio', 'ecommerce', 'dashboard', 'mobile-app', 'design-system', 'email'];

export const TOPICS: Topic[] = [
  { id: 'ui-craft', label: 'distinctive, intentional UI', query: 'frontend design distinctive intentional ui taste', weight: 1.2, deliverables: UI, triggers: /\b(ui|interface|website|web ?site|landing|page|app|frontend|redesign)\b/i, enforcedBy: 'DI archetype direction + rendered QA (di_audit_design)' },
  { id: 'anti-slop', label: 'avoiding generic AI-looking design', query: 'anti ui slop generic ai looking design', weight: 1.1, deliverables: ['landing-page', 'portfolio', 'ecommerce'], triggers: /\b(slop|generic|template|ai[- ]?looking|premium|modern|distinctive|unique|polish(ed)?|stand out)\b/i, enforcedBy: 'di_audit_design slop-* visual lint + copy anti-slop gate' },
  { id: 'motion', label: 'purposeful motion and animation', query: 'animation motion choreography springs interaction', weight: 1, deliverables: ['motion'], triggers: /\b(motion|animat\w*|transitions?|micro-?interactions?|scroll|smooth|alive|interactive|hover|springs?|easing|bouncy?|toggle|gestures?|drag|swipe)\b/i, enforcedBy: 'DI motion system (compositor-only, springs, reduced motion, pause control) + motion audit' },
  { id: '3d', label: 'real-time 3D and shaders', query: 'three.js webgl 3d scene shaders', weight: 1, triggers: /\b(3d|three\.?js|webgl|shaders?|immersive|spatial)\b/i, enforcedBy: 'DI shader/3D runtimes (lazy-loaded, DPR caps, pause control) + contrast scrim proof' },
  { id: 'accessibility', label: 'accessibility and interface guidelines', query: 'web interface guidelines accessibility review', weight: 1, deliverables: UI, triggers: /\b(accessib\w*|wcag|a11y|inclusive|screen ?reader|contrast|keyboard|aaa)\b/i, enforcedBy: 'di_audit_design accessibility (WCAG 2.2, computed contrast, targets, focus) + di_fix_design' },
  { id: 'typography', label: 'typography', query: 'typography type scale font pairing', weight: 0.8, deliverables: ['brand-identity', 'design-system', 'poster', 'presentation'], triggers: /\b(typograph\w*|fonts?|typefaces?|type scale|editorial|serif)\b/i, enforcedBy: 'DI type engine (fluid modular scale, licensed OFL pairings)' },
  { id: 'color', label: 'colour', query: 'color palette contrast oklch', weight: 0.8, deliverables: ['brand-identity', 'design-system'], triggers: /\b(colou?rs?|palette|gradient|dark mode|theme)\b/i, enforcedBy: 'DI OKLCH colour engine (contrast-solved light/dark, CVD-checked)' },
  { id: 'brand', label: 'brand identity', query: 'brand identity logo guidelines', weight: 0.9, deliverables: ['brand-identity', 'business-card', 'social-campaign'], triggers: /\b(brand(ing)?|logo|identity|rebrand)\b/i, enforcedBy: 'DI logo system, lockups and brand guidelines' },
  { id: 'mobile', label: 'mobile and native feel', query: 'mobile native ios gestures', weight: 0.9, deliverables: ['mobile-app'], triggers: /\b(mobile|ios|iphone|android|native|gestures?|swipe)\b/i, enforcedBy: 'DI app screens (44 px targets, 16 px body, safe areas)' },
  { id: 'data', label: 'data-dense product UI', query: 'dashboard data visualization tables density', weight: 0.9, deliverables: ['dashboard'], triggers: /\b(dashboards?|data|charts?|tables?|analytics|admin)\b/i, enforcedBy: 'DI dashboard composer + CVD-safe data-viz palette' },
  { id: 'review', label: 'design review and polish', query: 'design review critique audit polish', weight: 1, triggers: /\b(review|audit|critique|polish|fix|improve|refine|harden|qa)\b/i, enforcedBy: 'di_audit_design + di_fix_design + di_critique_design' },
  { id: 'copy', label: 'UX writing', query: 'ux writing microcopy clear copy', weight: 0.7, triggers: /\b(copy|copywriting|microcopy|tone of voice|writing|headline)\b/i, enforcedBy: 'DI copy anti-slop gate (banned clichés, placeholders)' },
  { id: 'layout', label: 'layout, grids and responsive design', query: 'layout grid spacing responsive breakpoints container queries', weight: 0.9, triggers: /\b(layouts?|grids?|responsive|breakpoints?|spacing|mobile[- ]first|container quer\w*|bento|whitespace)\b/i, enforcedBy: 'DI layout tokens + di_audit_design overflow probes at 390/820/1440 px' },
  { id: 'ux', label: 'UX flows and usability', query: 'ux usability user flows forms states heuristics onboarding', weight: 0.9, triggers: /\b(ux|usability|user ?flows?|onboarding|forms?|navigation|information architecture|wireframes?|empty states?|checkout)\b/i, enforcedBy: 'di_critique_design heuristic review + di_audit_design (labels, targets, focus)' },
  { id: 'design-system', label: 'design systems and tokens', query: 'design system tokens components variants documentation governance', weight: 0.9, deliverables: ['design-system'], triggers: /\b(design ?system|tokens?|component (library|api)|variants?|style ?guide|theming|storybook)\b/i, enforcedBy: 'DI token engine (DTCG, CSS variables, Tailwind v4) + component specimen in every design system' },
  { id: 'interaction', label: 'interaction design and prototyping', query: 'interaction design prototype wireframe states feedback micro-interactions flows', weight: 0.85, triggers: /\b(prototyp\w*|wireframes?|interactions?|clickable|states?|feedback|affordances?|flows?|user journey)\b/i, enforcedBy: 'DI interactive states on every control + Studio refine loop' },
  { id: 'research', label: 'UX research and strategy', query: 'ux research interviews personas jobs to be done journey map usability testing', weight: 0.8, triggers: /\b(research|interviews?|personas?|jobs[- ]to[- ]be[- ]done|jtbd|journey maps?|usability tests?|discovery)\b/i, enforcedBy: 'di_critique_design heuristic review' },
  { id: 'frontend', label: 'frontend engineering quality', query: 'frontend html css responsive performance web vitals components testing', weight: 0.8, deliverables: ['landing-page', 'ecommerce', 'design-system'], triggers: /\b(react|next\.?js|html|css|tailwind|code|component|performance|web vitals|lighthouse|seo|production[- ]ready|visual regression)\b/i, enforcedBy: 'DI semantic, self-contained HTML + React/HTML/token exports' },
  { id: 'graphic', label: 'graphic design, social and illustration', query: 'poster social media graphic design illustration composition', weight: 0.9, deliverables: ['poster', 'social-campaign', 'presentation', 'business-card'], triggers: /\b(posters?|flyers?|social (posts?|media)|carousels?|thumbnails?|banners?|ad creatives?|illustrat\w*|infographics?|covers?)\b/i, enforcedBy: 'DI print/social composers + di_render_export exact sizes' },
  { id: 'motion-graphics', label: 'motion graphics and video', query: 'motion graphics video launch reel title sequence explainer', weight: 1, deliverables: ['motion'], triggers: /\b(videos?|reels?|motion graphics|explainers?|title sequences?|launch films?|promos?|logo stings?|kinetic type)\b/i, enforcedBy: 'di_motion_video (frame-exact MP4, verified playback)' },
  { id: 'image-to-ui', label: 'recreating a reference image', query: 'image to ui recreate screenshot mockup', weight: 1.1, triggers: /\b(screenshot|mock-?up|recreate|replicate|pixel[- ]perfect|from (an |this )?image)\b/i, enforcedBy: 'di_audit_design screenshots at 390/820/1440 px for comparison' },
];

const NAME_HINT: Record<string, RegExp> = {
  'ui-craft': /(frontend|ui|interface|design-?eng|taste|polish|designed-not-generated)/i,
  'anti-slop': /(slop|taste|designed-not-generated|beyond-the-obvious)/i,
  motion: /(motion|anim|gsap|choreograph|spring|gesture|transition)/i,
  '3d': /(three|3d|webgl|shader)/i,
  accessibility: /(access|a11y|wcag|guidelines|web-quality|vitals)/i,
  typography: /(typograph|font|type)/i,
  color: /(colou?r|palette|theme)/i,
  brand: /(brand|logo|identity|banner)/i,
  mobile: /(mobile|native|ios|expo|gesture)/i,
  data: /(dashboard|data|chart|viz)/i,
  review: /(review|audit|critique|interface-review|break|polish)/i,
  copy: /(copy|writing|content)/i,
  'image-to-ui': /(image-to-ui|code-to-design|screenshot|image-to-code)/i,
  layout: /(layout|grid|responsive|spacing)/i,
  ux: /(ux|usability|interface-design|refactoring-ui|flow|onboarding|form)/i,
  graphic: /(poster|social|illustration|graphic|article|carousel)/i,
  'motion-graphics': /(video|reel|launch|title-sequence|explainer|showreel|loop-cover|motion-brief)/i,
};

// Meta skills (routers, skill tooling, how-to-use-DI) describe process, not design — they never go into a plan.
const META_SKILL = /^(ask-|find-skills|skill-creator|skills?-|using-|writing-skills|design-intelligence$)/i;
const TRUST_WEIGHT: Record<SkillTrust, number> = { di: 1.6, vetted: 1.35, local: 1 };
const ACTION = /\b(never|always|must|avoid|don'?t|do not|prefer|use|keep|limit|ensure|make|give|reserve|respect|check|start|choose|pick)\b/i;
const GOOD_SECTION = /(rule|principle|guideline|checklist|do'?s\b|don'?t|avoid|anti-?pattern|craft|standard|quality|heuristic|best practice|core|philosophy|polish|review|taste|motion|typograph|colou?r|layout|spacing|hierarchy)/i;
const BAD_SECTION = /(input|requirement|install|setup|usage|output|handoff|compatib|example|command|changelog|licen[cs]e|credit|faq|tooling|scripts?|files?\b|structure|workflow|steps?\b|how to use|getting started|when to use|measure|connect)/i;
const OPERATIONAL = /\b(di_\w+|npx|tsx|npm|src\/|cli\b|mcp\b|SKILL\.md|file path|this skill|the user asks|install|download)/i;

export function skillTrust(rt: DIRuntime, rec: SkillRecord): SkillTrust {
  return trustOf(rt, rec);
}

function trustOf(rt: DIRuntime, rec: SkillRecord): SkillTrust {
  const p = path.resolve(rec.path);
  if (p.startsWith(path.join(rt.config.rootDir, 'skills') + path.sep)) return 'di';
  if (p.startsWith(path.join(rt.config.rootDir, 'skill-library') + path.sep)) return 'vetted';
  return 'local';
}

/**
 * Picks a skill's strongest design rules: imperative bullets of readable length, preferring sections about
 * principles/rules/checklists and skipping setup, usage, input and tooling sections. Returned in document order.
 */
export function keyRules(body: string, max = 4): string[] {
  const text = body.replace(/^---[\s\S]*?---/, '').replace(/```[\s\S]*?```/g, '');
  const cands: Array<{ i: number; s: string; score: number }> = [];
  let section = '';
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const t = line.trim();
    const h = t.match(/^#{1,4}\s+(.+)/);
    if (h) {
      section = h[1];
      return;
    }
    if (!/^([-*]|\d+\.)\s+/.test(t) || BAD_SECTION.test(section)) return;
    // A bullet may wrap onto indented continuation lines; read the whole item.
    let full = t;
    for (let j = i + 1; j < lines.length && /^\s+\S/.test(lines[j]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[j]); j++) full += ` ${lines[j].trim()}`;
    let s = full.replace(/^([-*]|\d+\.)\s+/, '').replace(/\*\*|__/g, '').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\s+/g, ' ').trim();
    if (s.length > 200) {
      const cut = s.slice(0, 200).lastIndexOf('. ');
      if (cut < 40) return;
      s = s.slice(0, cut + 1);
    }
    if (s.length < 24 || /https?:\/\//.test(s) || /:$/.test(s) || OPERATIONAL.test(s)) return;
    let score = ACTION.test(s) ? 2 : 0;
    if (GOOD_SECTION.test(section)) score += 1.5;
    if (/^(A|An|The)\s/.test(s) && !/\b(must|never|always)\b/i.test(s)) score -= 1.5;
    if (s.length >= 40 && s.length <= 160) score += 1;
    if (/[.;]$/.test(s)) score += 0.3;
    if (score >= 2) cands.push({ i, s, score });
  });
  return cands
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, max)
    .sort((a, b) => a.i - b.i)
    .map((c) => c.s);
}

export interface PlanInput {
  task: string;
  deliverables?: string[];
  constraints?: string[];
  /** Pin the plan to these topic ids (e.g. a palette job → ['color']); text triggers still add specifics. */
  topics?: string[];
  limit?: number;
  /** 'curated' = DI + vetted packs only (reproducible across machines); 'all' also uses this machine's skills. */
  scope?: 'curated' | 'all';
}

export function planSkills(rt: DIRuntime, input: PlanInput): SkillPlan {
  const task = input.task.trim();
  const limit = Math.min(Math.max(input.limit ?? 6, 1), 12);
  const deliverables = new Set(input.deliverables ?? []);
  const haystack = `${task} ${(input.constraints ?? []).join(' ')}`;
  // Pinned topics (from a known job type) replace deliverable-based guesses; the request's own words still add specifics.
  const pinned = new Set(input.topics ?? []);
  const topics = pinned.size
    ? TOPICS.filter((t) => pinned.has(t.id) || (t.id !== 'ui-craft' && t.triggers?.test(haystack)))
    : TOPICS.filter((t) => t.triggers?.test(haystack) || t.deliverables?.some((d) => deliverables.has(d)));
  if (!topics.length) topics.push(TOPICS[0]);
  if (/\bAAA\b/.test(haystack) && !topics.some((t) => t.id === 'accessibility')) topics.push(TOPICS.find((t) => t.id === 'accessibility')!);

  const registry = rt.skills.loadRegistry();
  const byName = new Map(registry.map((r) => [r.name.toLowerCase(), r]));
  const agg = new Map<string, { rec: SkillRecord; score: number; topics: Set<string>; byTopic: Map<string, number> }>();
  // Each topic queries the library twice: by the topic itself and by the user's own words within that topic.
  // A skill only "belongs" to a topic when it is a leading result for it (top 5 or ≥ 45% of the best score).
  for (const t of topics) {
    for (const [q, w] of [[t.query, t.weight], [`${t.query} ${task}`.slice(0, 300), t.weight * 0.6]] as Array<[string, number]>) {
      const hits = searchSkills(rt, q, 24).filter((hit) => {
        const rec = byName.get(hit.name.toLowerCase());
        return rec && rec.securityStatus === 'clean' && !META_SKILL.test(rec.name) && !(input.scope === 'curated' && trustOf(rt, rec) === 'local');
      });
      // A skill whose name states the topic (better-colors for colour, threejs-* for 3D) is the specialist: ×1.6.
      const named = NAME_HINT[t.id];
      const weighted = hits.map((hit) => ({ hit, rec: byName.get(hit.name.toLowerCase())! })).map((x) => ({ ...x, s: x.hit.score * w * TRUST_WEIGHT[trustOf(rt, x.rec)] * (named?.test(x.rec.name) ? 1.6 : 1) * learnedSkillWeight(x.rec.name) }));
      weighted.sort((a, b) => b.s - a.s);
      const top = weighted[0]?.s ?? 0;
      weighted.forEach(({ rec, s }, rank) => {
        const cur = agg.get(rec.name) ?? { rec, score: 0, topics: new Set<string>(), byTopic: new Map<string, number>() };
        cur.score += s;
        cur.byTopic.set(t.id, (cur.byTopic.get(t.id) ?? 0) + s);
        if (rank < 5 || s >= top * 0.45) cur.topics.add(t.id);
        agg.set(rec.name, cur);
      });
    }
  }
  for (const [k, v] of agg) if (!v.topics.size) agg.delete(k);

  // Diversity: at most two skills from the same pack/folder, and every topic gets its best skill first.
  const ranked = [...agg.values()].sort((a, b) => b.score - a.score);
  const chosen: typeof ranked = [];
  const perPack = new Map<string, number>();
  const packOf = (r: SkillRecord) => path.basename(path.dirname(path.dirname(r.path)));
  const take = (x: (typeof ranked)[number]) => {
    if (chosen.includes(x) || chosen.length >= limit) return;
    const pack = packOf(x.rec);
    if ((perPack.get(pack) ?? 0) >= 2) return;
    perPack.set(pack, (perPack.get(pack) ?? 0) + 1);
    chosen.push(x);
  };
  for (const t of topics) {
    const best = ranked.find((x) => x.topics.has(t.id) && !chosen.includes(x) && (perPack.get(packOf(x.rec)) ?? 0) < 2);
    if (best) take(best);
  }
  for (const x of ranked) take(x);

  const topicById = new Map(TOPICS.map((t) => [t.id, t]));
  const skills: SkillPlanItem[] = chosen.map((x) => {
    // Primary topic = where the skill scored most; generic "ui-craft" only wins when nothing specific does.
    const tids = [...x.topics].sort((a, b) => (x.byTopic.get(b) ?? 0) * (b === 'ui-craft' ? 0.5 : 1) - (x.byTopic.get(a) ?? 0) * (a === 'ui-craft' ? 0.5 : 1));
    let body = '';
    try {
      body = fs.readFileSync(x.rec.path, 'utf8');
    } catch {
      // unreadable: keep the entry without rules
    }
    const primary = topicById.get(tids[0])!;
    return {
      name: x.rec.name,
      summary: x.rec.description.replace(/\s+/g, ' ').slice(0, 220),
      why: `Matches ${tids.map((id) => topicById.get(id)!.label).join(', ')}`,
      topics: tids,
      trust: trustOf(rt, x.rec),
      category: x.rec.category,
      quality: x.rec.quality,
      score: Number(x.score.toFixed(2)),
      nativeTool: classifySkill(x.rec).nativeTool,
      enforcedBy: primary.enforcedBy,
      rules: keyRules(body),
      load: { tool: 'di_load_skill', name: x.rec.name, uri: `di://skills/${encodeURIComponent(x.rec.name)}` },
    };
  });

  // Only reviewed skills (DI's own + vetted packs) have their rules injected into model prompts automatically.
  // Local skills are unreviewed third-party text, so they are suggested by name for the agent to load and judge.
  const lines = [`Precedence (always):`, ...PRECEDENCE, '', 'Skill guidance for this task (apply where it does not conflict with the above):'];
  for (const s of skills.filter((x) => x.trust !== 'local')) lines.push(`- ${s.name} (${s.topics.join(', ')}):${s.rules.length ? ` ${s.rules.slice(0, 3).join(' | ')}` : ' load it for details.'}`);
  // Lessons the community taught DI (aggregated ratings → data/public/learned.json), limited to this plan's topics.
  const lessons = learnedLessons().filter((l) => l.topic === 'precedence' || l.topic === 'anti-slop' || topics.some((t) => t.id === l.topic || t.id.startsWith(l.topic)));
  if (lessons.length) lines.push('', 'Lessons learned from user ratings:', ...lessons.slice(0, 4).map((l) => `- ${l.rule}`));
  const local = skills.filter((x) => x.trust === 'local');
  if (local.length) lines.push(`Also relevant on this machine (unreviewed — load and judge before following): ${local.map((s) => s.name).join(', ')}.`);
  let guidance = lines.join('\n');
  if (guidance.length > 2600) guidance = `${guidance.slice(0, 2590)}…`;
  return { task, topics: topics.map((t) => t.id), precedence: PRECEDENCE, skills, guidance };
}
