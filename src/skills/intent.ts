/**
 * Intent engine — "type one thing".
 *
 * Turns a single free-text request into the right DI action: which job it is (design a project, audit or fix a page,
 * make a video, a 3D scene, a palette, a type system, tokens, a logo, a spring, a motion system, explore directions,
 * plan skills), the exact arguments for that tool (colours, files, headlines, dark/light, motion level, hero visual,
 * video template, 3D scene…), what is still missing, and how sure it is. Deterministic and offline: the same words
 * always produce the same plan, and every value the user typed is carried through untouched.
 */
import { analyzeBrief } from '../design/direction/brief.js';

export type IntentKind =
  | 'design_project'
  | 'audit'
  | 'fix'
  | 'critique'
  | 'motion_video'
  | 'scene_3d'
  | 'palette'
  | 'type_system'
  | 'tokens'
  | 'logo'
  | 'spring'
  | 'motion_system'
  | 'directions'
  | 'skill_plan'
  | 'capabilities';

/** The skill-router topics each job pins, so a palette job gets colour specialists rather than 3D or layout skills. */
export const TOPICS_FOR: Partial<Record<IntentKind, string[]>> = {
  audit: ['accessibility', 'review'],
  fix: ['review', 'anti-slop', 'accessibility'],
  critique: ['review', 'anti-slop', 'ui-craft'],
  motion_video: ['motion', 'brand'],
  scene_3d: ['3d'],
  palette: ['color'],
  type_system: ['typography'],
  tokens: ['color', 'typography'],
  logo: ['brand'],
  spring: ['motion'],
  motion_system: ['motion'],
  directions: ['ui-craft', 'brand', 'anti-slop'],
};

export const TOOL_FOR: Record<IntentKind, string> = {
  design_project: 'di_design_project',
  audit: 'di_audit_design',
  fix: 'di_fix_design',
  critique: 'di_critique_design',
  motion_video: 'di_motion_video',
  scene_3d: 'di_3d_scene',
  palette: 'di_color_palette',
  type_system: 'di_type_system',
  tokens: 'di_design_tokens',
  logo: 'di_logo_concepts',
  spring: 'di_spring_easing',
  motion_system: 'di_motion_system',
  directions: 'di_creative_directions',
  skill_plan: 'di_skill_plan',
  capabilities: 'di_capabilities',
};

export interface DetectedIntent {
  kind: IntentKind;
  tool: string;
  args: Record<string, unknown>;
  confidence: number;
  reasons: string[];
  alternatives: Array<{ kind: IntentKind; tool: string; score: number }>;
  /** Information the action cannot run without (e.g. which page to audit). */
  missing: string[];
  /** Values taken verbatim from the request (shown back so nothing the user said is lost). */
  kept: Record<string, string>;
  deliverables: string[];
}

const COLOR_WORDS: Record<string, string> = {
  teal: '#0F766E', navy: '#1E3A8A', blue: '#2563EB', indigo: '#4F46E5', purple: '#7C3AED', violet: '#7C3AED', pink: '#DB2777', rose: '#E11D48', red: '#DC2626', crimson: '#B91C1C', orange: '#EA580C', amber: '#D97706', yellow: '#CA8A04', gold: '#B8860B', lime: '#65A30D', green: '#16A34A', emerald: '#059669', mint: '#10B981', cyan: '#0891B2', sky: '#0284C7', terracotta: '#C2410C', coral: '#F97316', brown: '#92400E', black: '#111111', sage: '#7C9A6D', plum: '#86198F', magenta: '#C026D3', burgundy: '#7F1D1D', olive: '#4D7C0F', slate: '#334155',
};

const DELIVERABLE_WORDS = /\b(website|web ?site|landing( page)?|homepage|home page|site|web ?app|app|apps|dashboard|portfolio|store|shop|e-?commerce|product page|brand identity|branding|identity|deck|presentation|slides|poster|flyer|social( media)? (set|posts|campaign|graphics)|email|newsletter|business cards?|style ?guide|design system|mobile app)\b/i;
const MAKE = /\b(design|create|make|build|generate|produce|craft|redesign|mock ?up|need|want)\b/i;

const RULES: Array<{ kind: IntentKind; re: RegExp; w: number; why: string }> = [
  { kind: 'capabilities', re: /^\s*(help|\?|what can (you|di) do|what (is|are) (di|design intelligence)|capabilities|how (do|can) i use (di|this))\b/i, w: 4, why: 'asks what DI can do' },
  { kind: 'skill_plan', re: /\bskills?\b.*\b(which|what|recommend|best|find|suggest|pick|plan|use)\b|\b(which|what|recommend|best|find|suggest|pick)\b.*\bskills?\b/i, w: 3.5, why: 'asks which skills to use' },
  { kind: 'audit', re: /\b(audit|review|check|test|inspect|analy[sz]e|score|evaluate|qa|lint)\b/i, w: 2, why: 'review verb' },
  { kind: 'audit', re: /\b(accessib\w*|wcag|contrast|a11y|lighthouse|core web vitals|performance)\b/i, w: 1, why: 'quality topic' },
  { kind: 'fix', re: /\b(fix|repair|improve|polish|clean up|tidy|harden|make (it|this|the page) (better|accessible|pass|cleaner))\b/i, w: 2.6, why: 'fix verb' },
  { kind: 'fix', re: /\b(less (generic|boring|bland|templated|sloppy|ai[- ]?looking)|more (premium|modern|distinctive|polished|professional|on-brand)|unslop|de-?slop|upgrade|elevate|refresh|modernise|modernize)\b/i, w: 2.6, why: 'asks to raise the quality of existing work' },
  { kind: 'critique', re: /\b(critique|art[- ]direct\w*|design feedback|feedback on|your opinion|roast)\b/i, w: 3, why: 'asks for a design critique' },
  { kind: 'motion_video', re: /\b(videos?|mp4|reels?|stories|story|tiktok|shorts|motion graphics?|kinetic typography|logo (sting|animation|reveal|intro)|intro animation|promo|teaser|animated (ad|post|banner))\b/i, w: 3, why: 'asks for a video / motion graphic' },
  { kind: 'scene_3d', re: /\b(3d|three\.?js|webgl)\b.*\b(scene|object|globe|orb|particles?|knot|shapes|model|element|visual|render)\b|\b(globe|orb|particle field)\b.*\b(3d|three\.?js|webgl)\b/i, w: 3, why: 'asks for a 3D scene' },
  { kind: 'palette', re: /\b(palettes?|colou?r (scheme|system|palette|ramp)s?|colou?rs? for)\b/i, w: 3, why: 'asks for colours' },
  { kind: 'type_system', re: /\b(font pairings?|fonts? for|typefaces?|typography|type scale|type system)\b/i, w: 3, why: 'asks for typography' },
  { kind: 'tokens', re: /\b(design tokens?|tokens? (for|in)|tailwind (theme|config)|css (variables|custom properties)|dtcg)\b/i, w: 3, why: 'asks for design tokens' },
  { kind: 'logo', re: /\b(logos?|logomark|wordmark|monogram|brand ?mark)\b/i, w: 2.6, why: 'asks for a logo' },
  { kind: 'spring', re: /\b(spring|easing|ease curve|cubic-bezier|bounce curve|stiffness|damping)\b/i, w: 3, why: 'asks for an easing / spring' },
  { kind: 'motion_system', re: /\b(motion (system|language|guidelines|tokens|principles)|animation (system|language|guidelines|principles)|micro-?interactions?|hover (effects?|states?))\b/i, w: 2.6, why: 'asks for a motion language' },
  { kind: 'motion_system', re: /\banimations?\b.{0,40}\b(feel|smooth|delightful|snappy|fluid|natural|polished|better)\b|\b(smooth|delightful|snappy|fluid|natural)\b.{0,30}\b(animations?|motion|transitions?)\b/i, w: 2.6, why: 'asks for better-feeling motion' },
  { kind: 'directions', re: /\b(creative directions?|directions? for|concepts? for|moodboards?|explore (directions|options|ideas)|style options|art directions?)\b/i, w: 2.8, why: 'asks to explore directions' },
  { kind: 'design_project', re: MAKE, w: 0.6, why: 'asks to make something' },
];

/** The user asks for a deliverable itself ("design a landing page…", "Brand identity and website for…"), not just mentions one as context ("…for a wellness app"). */
const DELIVERABLE_ALTS = DELIVERABLE_WORDS.source.slice(3, -3); // strip the outer "\b(" … ")\b"
const ASKS_DELIVERABLE = new RegExp(
  `(?:^\\s*|\\b(?:design|create|make|build|generate|produce|craft|redesign|mock ?up|need|want|give me|do)\\s+(?:me\\s+)?(?:a|an|the|our|my|new|some)?\\s*(?:[\\w-]+\\s+){0,4})\\b(?:${DELIVERABLE_ALTS})\\b`,
  'i'
);

function hexes(text: string): string[] {
  return [...new Set((text.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) ?? []).map((h) => h.toUpperCase()))];
}

/** An HTML file path or http(s)/file URL in the request. */
export function findTarget(text: string): string | undefined {
  const url = text.match(/\b(?:https?|file):\/\/[^\s"'<>]+/i)?.[0];
  if (url) return url.replace(/[.,;)]+$/, '');
  const quoted = text.match(/["'`]([^"'`]+\.html?)["'`]/i)?.[1];
  if (quoted) return quoted;
  return text.match(/(?:[A-Za-z]:[\\/]|\.{1,2}[\\/]|~[\\/]|\/)?(?:[\w.@-]+[\\/])*[\w.@-]+\.html?\b/i)?.[0];
}

/** Labelled quotes the user typed, e.g. headline "Every container, one clear view". */
export function labelledCopy(text: string): Record<string, string> {
  const map: Record<string, string> = { headline: 'heroHeadline', title: 'heroHeadline', heading: 'heroHeadline', tagline: 'tagline', slogan: 'tagline', subhead: 'heroSubhead', subheadline: 'heroSubhead', subtitle: 'heroSubhead', cta: 'primaryCta', button: 'primaryCta' };
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/\b(headline|title|heading|tagline|slogan|subhead(?:line)?|subtitle|cta|button)\b\s*(?:[:=]|is|should be|says|reads|reading|of)?\s*["“'‘]([^"”'’]{2,160})["”'’]/gi)) {
    const field = map[m[1].toLowerCase()];
    if (field && !out[field]) out[field] = m[2].trim();
  }
  // Unquoted form after a colon (shells often strip quotes): headline: Every container, one clear view.
  for (const m of text.matchAll(/\b(headline|tagline|slogan|subhead(?:line)?|subtitle|cta|button)\s*:\s*([^.;\n"“”]{2,140}?)\s*(?=[.;\n]|$)/gi)) {
    const field = map[m[1].toLowerCase()];
    if (field && !out[field]) out[field] = m[2].trim();
  }
  return out;
}

function motionLevel(text: string): 'none' | 'subtle' | 'expressive' | undefined {
  if (/\b(no|without) (animations?|motion)\b|\bstatic\b|\bmotionless\b/i.test(text)) return 'none';
  if (/\b(subtle|gentle|calm|minimal|restrained|soft|quiet) (motion|animations?)\b|\bsubtle motion\b/i.test(text)) return 'subtle';
  if (/\b(expressive|lots of|rich|bold|playful|smooth|delightful|fluid|premium) (motion|animations?)\b|\b(animated|alive|dynamic|cinematic)\b/i.test(text)) return 'expressive';
  return undefined;
}

function heroVisual(text: string): 'mockup' | 'art' | 'shader' | '3d' | undefined {
  if (/\b(3d|three\.?js|webgl|immersive)\b/i.test(text)) return '3d';
  if (/\b(shaders?|gradient mesh|animated (gradient|background)|aurora|flow field)\b/i.test(text)) return 'shader';
  if (/\b(product (shot|screenshot|mockup)|ui mockup|app screenshot)\b/i.test(text)) return 'mockup';
  if (/\b(illustrat\w*|generative art|artwork)\b/i.test(text)) return 'art';
  return undefined;
}

function videoTemplate(text: string): string {
  if (/\b(story|stories|tiktok|shorts|reels?|vertical|9:16|instagram)\b/i.test(text)) return 'social-story';
  if (/\b(stat|number|metric|kpi|counter|growth)\b/i.test(text)) return 'stat-counter';
  if (/\b(product|feature|demo|walkthrough|launch)\b/i.test(text)) return 'product-reel';
  if (/\b(kinetic|typography|quote|headline|words?)\b/i.test(text)) return 'kinetic-type';
  return 'logo-sting';
}

function sceneOf(text: string): string {
  const m = text.match(/\b(orb|sphere|knot|particles?|globe|earth|world|phone|device|shapes)\b/i)?.[1]?.toLowerCase();
  if (!m) return 'auto';
  return m === 'sphere' ? 'orb' : m.startsWith('particle') ? 'particles' : m === 'earth' || m === 'world' ? 'globe' : m === 'phone' ? 'device' : m;
}

function springArgs(text: string): Record<string, unknown> {
  const preset = text.match(/\b(gentle|smooth|snappy|bouncy|wobbly|heavy)\b/i)?.[1]?.toLowerCase();
  const k = Number(text.match(/stiffness\s*[:=]?\s*(\d+(?:\.\d+)?)/i)?.[1]);
  const c = Number(text.match(/damping\s*[:=]?\s*(\d+(?:\.\d+)?)/i)?.[1]);
  if (k && c) return { stiffness: k, damping: c };
  if (/\bbounc/i.test(text) && !preset) return { preset: 'bouncy' };
  return { preset: preset ?? 'smooth' };
}

export function detectIntent(request: string): DetectedIntent {
  const text = request.trim();
  const spec = analyzeBrief(text);
  const target = findTarget(text);
  // Score the words, not the path: "output/site/pricing.html" must not read as "make a site".
  const words = target ? text.replace(target, ' ') : text;
  const copy = labelledCopy(text);
  const hex = hexes(text)[0] ?? Object.entries(COLOR_WORDS).find(([w]) => new RegExp(`\\b${w}\\b`, 'i').test(words))?.[1];
  const explicitHex = hexes(text)[0];
  // analyzeBrief only reads explicit "dark mode"; a one-line request often just says "dark".
  const mode: 'light' | 'dark' | undefined = spec.mode ?? (/\bdark\b(?!\s+(blue|green|red|grey|gray|purple|teal|brown|navy|orange|pink|yellow))/i.test(words) ? 'dark' : /\b(light (mode|theme|background)|bright and airy|white background)\b/i.test(words) ? 'light' : undefined);
  if (mode) spec.mode = mode;
  const asksDeliverable = ASKS_DELIVERABLE.test(words);
  const hasDeliverable = asksDeliverable;

  const scores = new Map<IntentKind, { s: number; why: string[] }>();
  const add = (k: IntentKind, w: number, why: string) => {
    const cur = scores.get(k) ?? { s: 0, why: [] };
    cur.s += w;
    cur.why.push(why);
    scores.set(k, cur);
  };
  for (const r of RULES) if (r.re.test(words)) add(r.kind, r.w, r.why);
  if (asksDeliverable) add('design_project', 2.5, 'asks for a deliverable');
  else if (DELIVERABLE_WORDS.test(words)) add('design_project', 0.9, 'mentions a deliverable');
  // A 3D request that also wants "a video loop" is a 3D scene (it exports its own MP4), not a motion-graphics video.
  if (scores.has('scene_3d') && scores.has('motion_video') && !/\b(story|stories|reels?|tiktok|shorts|logo (sting|animation)|kinetic|promo|teaser)\b/i.test(words)) add('motion_video', -2.5, 'the video is the 3D scene\'s loop');
  // Context: a file/URL makes review/fix the job; a deliverable makes single-asset tools part of a bigger project.
  if (target) {
    add('audit', 2.5, 'points at a page');
    if (scores.has('fix')) add('fix', 2.5, 'points at a page to fix');
    if (scores.has('critique')) add('critique', 2, 'points at a page to critique');
  } else {
    for (const k of ['audit', 'fix', 'critique'] as const) if (scores.has(k)) add(k, -1.2, 'no page given');
  }
  if (hasDeliverable) {
    for (const k of ['palette', 'type_system', 'tokens', 'logo', 'motion_system'] as const) if (scores.has(k)) add(k, -2.2, 'part of a larger deliverable');
    if (scores.has('scene_3d') && /\b(website|web ?site|landing|page|site|homepage)\b/i.test(text)) add('scene_3d', -3, '3D hero inside a website');
    if (scores.has('motion_video') && /\b(website|web ?site|landing|homepage)\b/i.test(text) && !/\b(video|mp4|reel)\b/i.test(text)) add('motion_video', -2, 'motion inside a website');
    if (/\bbrand( identity|ing)?\b|\bidentity\b/i.test(text) && scores.has('logo')) add('logo', -1.5, 'logo is part of a brand identity');
  }
  if (!scores.size) add('design_project', 0.5, 'default: design what was described');

  const ranked = [...scores.entries()].sort((a, b) => b[1].s - a[1].s);
  let [kind, best] = ranked[0];
  // fix outranks audit when both match (fixing includes auditing); a critique without a page falls back to the plan.
  if (kind === 'audit' && scores.has('fix') && scores.get('fix')!.s >= best.s - 0.5) {
    kind = 'fix';
    best = scores.get('fix')!;
  }
  const second = ranked.find(([k]) => k !== kind)?.[1].s ?? 0;
  const confidence = Math.max(0.05, Math.min(0.99, best.s / (best.s + Math.max(second, 0.5))));

  const kept: Record<string, string> = { ...copy };
  if (explicitHex) kept.brand_color = explicitHex;
  if (target) kept.target = target;
  const missing: string[] = [];
  let args: Record<string, unknown> = {};
  const motion = motionLevel(text);
  const hero = heroVisual(text);
  switch (kind) {
    case 'design_project':
      args = { brief: text, ...(hex ? { brand_color: hex } : {}), ...(spec.mode ? { mode: spec.mode } : {}), ...(motion ? { motion } : {}), ...(hero ? { hero_visual: hero } : {}), ...(Object.keys(copy).length ? { content: copy } : {}) };
      break;
    case 'audit':
    case 'fix':
      if (!target) missing.push('the page to check: an HTML file path or URL');
      args = { target: target ?? '', ...(/\baaa\b/i.test(text) ? { contrast_level: 'AAA' } : {}) };
      break;
    case 'critique':
      if (!target) missing.push('the page to critique: an HTML file path or URL');
      args = { target: target ?? '', brief: text };
      break;
    case 'motion_video':
      args = { brief: text, template: videoTemplate(text), ...(hex ? { brand_color: hex } : {}), ...(spec.mode ? { mode: spec.mode } : {}), ...(Object.keys(copy).length ? { content: copy } : {}) };
      break;
    case 'scene_3d':
      args = { scene: sceneOf(text), brief: text, ...(hex ? { brand_color: hex } : {}), ...(spec.mode ? { mode: spec.mode } : {}), ...(/\b(video|mp4|loop|clip)\b/i.test(text) ? { video: true } : {}) };
      break;
    case 'palette':
      args = { ...(hex ? { seed_color: hex } : {}), ...(spec.tone.length ? { mood: spec.tone.slice(0, 3).join(' ') } : {}), ...(/\baaa\b/i.test(text) ? { contrast_level: 'AAA' } : {}) };
      break;
    case 'type_system':
      args = { industry: spec.industry, ...(spec.tone.length ? { personality: spec.tone.slice(0, 4) } : {}), context: /\b(app|dashboard|product|saas|tool)\b/i.test(text) ? 'product-ui' : /\b(magazine|editorial|blog|journal|article)\b/i.test(text) ? 'editorial' : 'marketing' };
      break;
    case 'tokens':
      args = { name: spec.brandName, brief: text, ...(hex ? { brand_color: hex } : {}), ...(spec.mode ? { mode: spec.mode } : {}) };
      break;
    case 'logo':
      if (spec.nameGenerated) missing.push('the brand name (DI will invent one if you do not give it)');
      args = { brand_name: spec.brandName, ...(hex ? { brand_color: hex } : {}) };
      break;
    case 'spring':
      args = springArgs(text);
      break;
    case 'motion_system':
      args = { brief: text, ...(motion ? { intensity: motion } : {}), include_runtime: false };
      break;
    case 'directions':
      args = { brief: text };
      break;
    case 'skill_plan':
      args = { task: text };
      break;
    case 'capabilities':
      args = {};
      break;
  }
  // Logo-only requests should not be blocked on a missing name: DI generates one, and says so.
  const blocking = missing.filter((m) => !/will invent/.test(m));
  return {
    kind,
    tool: TOOL_FOR[kind],
    args,
    confidence: Number(confidence.toFixed(2)),
    reasons: best.why,
    alternatives: ranked.filter(([k]) => k !== kind).slice(0, 3).map(([k, v]) => ({ kind: k, tool: TOOL_FOR[k], score: Number(v.s.toFixed(2)) })),
    missing: blocking.length ? missing : missing.filter((m) => /will invent/.test(m)),
    kept,
    deliverables: spec.deliverables,
  };
}
