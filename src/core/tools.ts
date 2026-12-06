/**
 * DI Tool Registry — the single source of truth for every way an AI can use DESIGN INTELLIGENCE.
 * MCP (stdio + Streamable HTTP), REST + OpenAPI, OpenAI/Anthropic/Gemini function calling,
 * the CLI (`di call`) and DI's own agent loop are all generated from this list.
 */
import { TAGS, feedbackIssueUrl, sanitizeEvent, sendEvents } from '../learning/collective.js';
import fs from 'node:fs';
import path from 'node:path';
import { validateInput, type JsonSchema } from './schema.js';
import { detectIntent, TOPICS_FOR } from '../skills/intent.js';
import type { Caller, DIRuntime } from './runtime.js';
import { analyzeBrief, ALL_DELIVERABLES, type DeliverableKind } from '../design/direction/brief.js';
import { generateConcepts } from '../design/direction/concepts.js';
import { ARCHETYPES, getArchetype } from '../design/direction/archetypes.js';
import { buildColorSystem, type HarmonyScheme } from '../design/color/palette.js';
import { ensureContrast, wcagContrast, round2 } from '../design/color/oklch.js';
import { buildTypeSystem, FONT_PAIRINGS, getFontPairing, selectFontPairing, type TypeContext } from '../design/typography/type-system.js';
import { buildDesignSystem, systemVariablesCss } from '../design/system.js';
import { writeTokenPackage } from '../design/tokens/exporters.js';
import { MARKS, initialsOf, marksForArchetype, lockupSvg, type MarkKind } from '../design/brand/logo.js';
import { GLOBAL_BRAND_SYSTEMS } from '../research/brand-systems.js';
import { searchKnowledge } from '../knowledge/search.js';
import { recordFeedback } from '../knowledge/preferences.js';
import { runDesignProject } from '../pipeline/project.js';
import type { ProjectRequest } from '../pipeline/types.js';
import { motionCss, motionProfileFor, MOTION_RUNTIME_JS, type MotionIntensity } from '../design/motion/motion-system.js';
import { springEasing, springPreset, SPRING_PRESETS, type SpringParams } from '../design/motion/springs.js';
import { SCENE_CSS, SCENE_PRESETS, ensureThreeBundle, sceneMarkup, sceneScriptJs, type SceneId } from '../design/three/scenes.js';
import { MOTION_TEMPLATES, renderMotionTemplate, type MotionTemplate } from '../design/compose/motion-graphics.js';
import { generateContent, mergeContent, type PageContent } from '../design/compose/content.js';
import { buildBrandAssets } from '../design/compose/print.js';
import { baseCss } from '../design/components/base-css.js';
import { MOTION_TOGGLE, esc, planHeroVisual, scenePalette } from '../design/compose/web.js';
import { exportMp4 } from '../render/video.js';
import type { CreativeConcept } from '../design/direction/concepts.js';
import type { DesignSpec } from '../design/direction/brief.js';
import type { DesignSystemBundle } from '../design/system.js';
import { auditDesign, buildRemediation, applyRemediationToHtml } from '../render/audit.js';
import { exportApng, exportPdf, exportPngs, captureForReview } from '../render/export.js';
import { browserAvailable } from '../render/browser.js';
import { providerStatus } from '../ai/providers.js';
import { exposePrivateToAgents, redactDeep } from '../ai/privacy.js';
import { loadSkill, readSkillResource, runSkillScript, searchSkills, skillsDoctor } from '../skills/runtime.js';
import { planSkills, PRECEDENCE, type SkillPlan } from '../skills/router.js';
import type { AppliedSkill } from '../pipeline/types.js';
import { lintSkill } from '../security/skill-lint.js';

function toAppliedPlan(p: SkillPlan): { topics: string[]; guidance: string; skills: AppliedSkill[] } {
  return { topics: p.topics, guidance: p.guidance, skills: p.skills.map((s) => ({ name: s.name, trust: s.trust, topics: s.topics, why: s.why, enforcedBy: s.enforcedBy, rules: s.rules, load: s.load })) };
}

export interface ToolContext {
  rt: DIRuntime;
  caller: Caller;
  progress?: (message: string) => void;
}

export interface ToolResult {
  summary: string;
  data: unknown;
  images?: Array<{ path: string; caption: string }>;
  files?: string[];
  isError?: boolean;
}

export interface DITool {
  name: string;
  title: string;
  description: string;
  category: 'project' | 'design' | 'qa' | 'knowledge' | 'skills' | 'system';
  inputSchema: JsonSchema;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean };
  /** Not offered to remote (HTTP) callers. */
  localOnly?: boolean;
  handler: (input: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;
}

const HEX = '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$';
const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const WRITES = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };

function relOut(rt: DIRuntime, p: string): string {
  return path.relative(rt.config.outputDir, p).replace(/\\/g, '/');
}

const deliverableEnum = ALL_DELIVERABLES as string[];
const archetypeEnum = ARCHETYPES.map((a) => a.id);
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'brand';

/** Brief/brand inputs shared by the motion + 3D tools → a full, verified design system. */
function systemFromInput(input: Record<string, unknown>): { spec: DesignSpec; concept: CreativeConcept; bundle: DesignSystemBundle } {
  const name = typeof input.brand_name === 'string' && input.brand_name.trim() ? input.brand_name.trim() : undefined;
  const brief = typeof input.brief === 'string' && input.brief.trim() ? input.brief : `${name ?? 'Studio'} brand`;
  const spec = analyzeBrief(brief, { ...(name ? { brandName: name } : {}), ...(input.brand_color ? { colorHints: { hexes: [String(input.brand_color)], words: [] } } : {}) });
  const first = generateConcepts(spec)[0];
  const arche = input.archetype ? getArchetype(String(input.archetype)) : undefined;
  const concept: CreativeConcept = arche ? { ...first, archetype: arche, archetypeId: arche.id, title: arche.name, fontPairingId: arche.fontPairings[0] } : first;
  if (input.mode === 'light' || input.mode === 'dark') concept.mode = input.mode;
  const bundle = buildDesignSystem(spec.brandName, concept, { motion: (input.intensity as MotionIntensity | 'auto' | undefined) ?? 'auto' });
  return { spec, concept, bundle };
}

const brandInputs: Record<string, JsonSchema> = {
  brief: { type: 'string', maxLength: 4000, description: 'Optional brief; drives brand name, industry, palette and direction.' },
  brand_name: { type: 'string', maxLength: 60 },
  brand_color: { type: 'string', pattern: HEX, description: 'Primary brand color; the palette is built around it.' },
  archetype: { type: 'string', enum: archetypeEnum, description: 'Force a creative direction archetype.' },
  mode: { type: 'string', enum: ['light', 'dark'] },
};

export const TOOLS: DITool[] = [
  {
    name: 'di_do',
    title: 'Do it — one request, any design job',
    category: 'project',
    description:
      'The front door: pass the user\'s request in their own words and DI does the right thing. It detects the intent — design a project, fix/audit/critique a page, a motion-graphics video, a 3D scene, a palette, typography, tokens, a logo, a spring, a motion system, creative directions or a skill plan — keeps every value the user typed (colours, headlines, file paths, dark/light, motion level, hero visual), picks the best skills, runs the right DI tool and returns the result with the skills applied. If something essential is missing (like which page to fix) it says so instead of guessing. Use dry_run to see the plan first.',
    inputSchema: {
      type: 'object',
      properties: {
        request: { type: 'string', minLength: 2, maxLength: 4000, description: 'The user\'s request, verbatim. E.g. "Design a landing page for Northwind, teal, dark, 3D globe hero, headline \\"Every container, one clear view\\"" or "make my pricing page less generic: site/pricing.html".' },
        dry_run: { type: 'boolean', default: false, description: 'Only report how DI understood the request and what it would run.' },
        use_llm: { type: 'boolean', default: true, description: 'Let DI\'s configured LLM (if any) help with strategy and copy for projects.' },
      },
      required: ['request'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    handler: async (input, ctx) => {
      const request = String(input.request);
      const intent = detectIntent(request);
      const understood = { intent: intent.kind, tool: intent.tool, confidence: intent.confidence, why: intent.reasons, alternatives: intent.alternatives, keptFromRequest: intent.kept };
      // Projects plan skills inside di_design_project; everything else gets its plan here.
      const plan = ['design_project', 'skill_plan', 'capabilities'].includes(intent.kind) ? undefined : planSkills(ctx.rt, { task: request, topics: TOPICS_FOR[intent.kind], scope: 'all', limit: 5 });
      const skills = plan ? { topics: plan.topics, use: plan.skills.map((s) => ({ name: s.name, trust: s.trust, topics: s.topics, rules: s.rules.slice(0, 3), load: s.load })) } : undefined;
      const blocking = intent.missing.filter((m) => !/will invent/.test(m));
      if (blocking.length) {
        return {
          summary: `I read this as "${intent.kind}" (${intent.tool}) but need ${blocking.join('; ')}. ${plan?.skills.length ? `Meanwhile, the skills for it: ${plan.skills.map((s) => s.name).join(', ')}.` : ''}`.trim(),
          data: { understood, missing: blocking, skills, precedence: PRECEDENCE, next: `Send the request again with ${blocking[0]} — or, to design something new instead, describe the product (e.g. "design a pricing page for …").` },
        };
      }
      if (input.dry_run) {
        return { summary: `Would run ${intent.tool} for "${intent.kind}" (confidence ${intent.confidence}).`, data: { understood, args: intent.args, skills, precedence: PRECEDENCE } };
      }
      const tool = TOOLS.find((t) => t.name === intent.tool)!;
      const args = intent.kind === 'design_project' ? { ...intent.args, use_llm: input.use_llm !== false } : intent.args;
      const v = validateInput(args, tool.inputSchema);
      if (!v.ok) return { summary: `Understood "${intent.kind}" but could not build valid input for ${intent.tool}: ${v.errors.join('; ')}`, data: { understood, args, errors: v.errors }, isError: true };
      ctx.progress?.(`Understood: ${intent.kind} → ${intent.tool}`);
      const res = await tool.handler(v.value, ctx);
      const used = skills?.use.map((s) => s.name) ?? ((res.data as { skills?: { applied?: Array<{ name: string }> } } | undefined)?.skills?.applied ?? []).map((s) => s.name);
      return {
        summary: `${intent.kind} → ${intent.tool}${used.length ? ` · skills: ${used.slice(0, 4).join(', ')}` : ''}. ${res.summary}`,
        data: { understood, ran: { tool: intent.tool, args: v.value }, result: res.data, skills, precedence: 'Your request outranks every skill and default.' },
        images: res.images,
        files: res.files,
        isError: res.isError,
      };
    },
  },
  {
    name: 'di_design_project',
    title: 'Run a complete design project',
    category: 'project',
    description:
      'DESIGN INTELLIGENCE\'s autonomous studio pipeline. From a plain-language brief it researches the context, develops three distinct creative directions, picks one, builds a contrast-verified design system (OKLCH color, fluid type, spacing, motion), writes copy, and produces real files: brand identity (logo suite, guidelines PDF, business card PDF, favicons), landing page, portfolio, e-commerce page, dashboard, mobile app screens, design system/style guide, social media set (PNG), poster PDF, pitch deck PDF, HTML email, motion title card (animated PNG + Lottie) and generative art. Every web page is rendered in a real browser at 390/820/1440 px, audited (WCAG contrast on computed colors, target sizes, names, structure, focus, reduced motion, overflow) and auto-fixed. Returns file paths, QA scores and a preview image. Takes ~15–60 s. You (the calling AI) may pass your own copy in `content` — DI renders and verifies it.',
    inputSchema: {
      type: 'object',
      properties: {
        brief: { type: 'string', minLength: 5, maxLength: 4000, description: 'What to design, for whom, tone, constraints. E.g. "Pulse — an AI bookkeeping assistant for freelancers. Brand identity + landing page. Trustworthy, modern."' },
        deliverables: { type: 'array', items: { type: 'string', enum: deliverableEnum }, description: 'Override auto-detected deliverables.' },
        brand_name: { type: 'string', maxLength: 60 },
        concept: { type: 'string', enum: ['A', 'B', 'C'], description: 'Force one of the three generated directions.' },
        archetype: { type: 'string', enum: archetypeEnum, description: 'Force a creative direction archetype.' },
        brand_color: { type: 'string', pattern: HEX, description: 'Primary brand color as hex; the whole system is built around it.' },
        mode: { type: 'string', enum: ['light', 'dark'] },
        motion: { type: 'string', enum: ['auto', 'none', 'subtle', 'expressive'], default: 'auto', description: 'Motion intensity for web pages. auto = per-archetype choreography (springs, scroll reveals, split-text, count-ups, chart draw-on, magnetic CTAs, marquee); none = static.' },
        hero_visual: { type: 'string', enum: ['auto', 'mockup', 'art', 'shader', '3d'], default: 'auto', description: 'Hero visual: product UI mockup, generative art, live WebGL shader, or real-time Three.js 3D scene (orb, glass knot, particles, globe, device, shapes). auto also honours "3D/WebGL/shader" in the brief.' },
        motion_templates: { type: 'array', items: { type: 'string', enum: ['logo-sting', 'kinetic-type', 'product-reel', 'stat-counter', 'social-story'] }, description: 'Which motion-graphics videos (verified H.264 MP4) to export when the motion deliverable is included. Default: all five.' },
        use_skills: { type: 'boolean', default: true, description: 'Route the brief to the best-matching skills (DI packs, vetted packs, local library); their guidance steers the creative brain and they are returned for you to load. The brief always outranks skills.' },
        content: { type: 'object', description: 'Optional copy written by you: any of heroHeadline, heroSubhead, heroEyebrow, primaryCta, secondaryCta, tagline, features[{title,body,icon}], stats[{value,label}], steps[{title,body}], testimonial{quote,role}, faq[{q,a}], ctaHeading, ctaBody, navLinks[], records{label,items[6]}.' },
        use_llm: { type: 'boolean', default: true, description: 'Use the LLM configured in DI (DI_LLM_PROVIDER) for strategy/copy, if any.' },
        critique: { type: 'boolean', default: false, description: 'Send screenshots to DI\'s configured vision LLM for an art-direction critique; patches are kept only if QA does not regress.' },
      },
      required: ['brief'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    handler: async (input, ctx) => {
      const brain = input.use_llm === false ? undefined : ctx.rt.brain();
      const conceptIndex = input.concept ? ['A', 'B', 'C'].indexOf(String(input.concept)) : undefined;
      const override = input.archetype || input.brand_color || input.mode ? { archetypeId: input.archetype as string | undefined, seedHex: input.brand_color as string | undefined, mode: input.mode as 'light' | 'dark' | undefined } : undefined;
      const r = await runDesignProject(ctx.rt.config, ctx.rt.store, {
        brief: String(input.brief),
        deliverables: input.deliverables as DeliverableKind[] | undefined,
        brandName: input.brand_name as string | undefined,
        conceptIndex: conceptIndex !== undefined && conceptIndex >= 0 ? conceptIndex : undefined,
        conceptOverride: override,
        brain,
        critique: Boolean(input.critique),
        content: input.content as Record<string, unknown> | undefined,
        motion: input.motion as ProjectRequest['motion'],
        heroVisual: input.hero_visual as ProjectRequest['heroVisual'],
        motionTemplates: input.motion_templates as ProjectRequest['motionTemplates'],
        planSkills: input.use_skills === false ? undefined : (i) => toAppliedPlan(planSkills(ctx.rt, { ...i, scope: 'all', limit: 6 })),
        includePrivateContext: !ctx.caller.remote && exposePrivateToAgents(),
        onProgress: ctx.progress,
      });
      const qa = r.deliverables.filter((d) => d.qa).map((d) => ({ file: d.qa!.file, score: d.qa!.finalScore, passed: d.qa!.passed, autoFixes: d.qa!.fixesApplied.length, followUps: d.qa!.manualFollowUps.slice(0, 3) }));
      const data = {
        taskId: r.taskId,
        outputDir: relOut(ctx.rt, r.outputDir),
        brand: r.spec.brandName,
        spec: { industry: r.spec.industry, audience: r.spec.audience, tone: r.spec.tone, deliverables: r.spec.deliverables, contrast: r.spec.contrastLevel },
        concepts: r.concepts,
        chosen: r.chosen,
        system: r.system,
        deliverables: r.deliverables.map((d) => ({ kind: d.kind, title: d.title, files: d.files.map((f) => `${relOut(ctx.rt, r.outputDir)}/${f}`), notes: d.notes })),
        qa,
        skills: r.skills ? { precedence: 'Your brief always outranks skill guidance.', topics: r.skills.topics, applied: r.skills.applied.map((s) => ({ name: s.name, trust: s.trust, topics: s.topics, enforcedBy: s.enforcedBy, load: s.load })) } : undefined,
        critique: r.critique ? { summary: r.critique.summary, scores: r.critique.scores, applied: r.critique.appliedPatches, reverted: r.critique.rejectedPatches } : undefined,
        llm: r.llm,
        warnings: r.warnings,
        reviewBoard: `${relOut(ctx.rt, r.outputDir)}/review.html`,
        contentNotice: 'Copy/metrics/testimonials are sample content — replace with real, verified material before publishing.',
        nextSteps: [`Read files with di_read_file (task_id "${r.taskId}")`, ...(r.skills?.applied.length ? [`For deeper guidance, load a skill with di_load_skill (e.g. "${r.skills.applied[0].name}")`] : []), `Record taste feedback with di_record_feedback (task_id "${r.taskId}")`],
      };
      const images = r.preview ? [{ path: r.preview, caption: `${r.spec.brandName} — ${r.chosen.title} (primary page, above the fold)` }] : [];
      return {
        summary: `${r.spec.brandName}: ${r.deliverables.length} deliverables in ${(r.durationMs / 1000).toFixed(0)}s — direction ${r.chosen.id} "${r.chosen.title}" (${r.system.fonts}, accent ${r.system.accent}). QA: ${qa.map((q) => `${q.file} ${q.score}/100${q.passed ? '' : ' ⚠'}`).join(', ') || 'n/a'}. Output: ${data.outputDir}`,
        data,
        images,
        files: r.deliverables.flatMap((d) => d.files.map((f) => path.join(r.outputDir, f))),
      };
    },
  },
  {
    name: 'di_analyze_brief',
    title: 'Analyze a design brief',
    category: 'design',
    description: 'Parse a client brief into a structured design spec: brand name, industry, audience, tone, deliverables, platform, color/font hints, light/dark mode, accessibility level, constraints. Deterministic and instant.',
    inputSchema: { type: 'object', properties: { brief: { type: 'string', minLength: 3, maxLength: 4000 } }, required: ['brief'], additionalProperties: false },
    annotations: RO,
    handler: async (input) => {
      const spec = analyzeBrief(String(input.brief));
      return { summary: `${spec.brandName} · ${spec.industry} · ${spec.tone.join(', ')} → ${spec.deliverables.join(', ')}`, data: spec };
    },
  },
  {
    name: 'di_creative_directions',
    title: 'Generate creative directions',
    category: 'design',
    description: 'Develop three deliberately distinct creative directions (concepts) for a brief, each with palette, typography, layout signature, imagery and rationale, scored against the brief and learned preferences.',
    inputSchema: { type: 'object', properties: { brief: { type: 'string', minLength: 3, maxLength: 4000 } }, required: ['brief'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const spec = analyzeBrief(String(input.brief));
      const { effectivePreferences } = await import('../knowledge/preferences.js');
      const concepts = generateConcepts(spec, effectivePreferences(ctx.rt.config));
      const data = concepts.map((c) => {
        const sys = buildDesignSystem(spec.brandName, c);
        return {
          id: c.id, title: c.title, archetypeId: c.archetypeId, score: c.score, tagline: c.tagline, rationale: c.rationale, mode: c.mode,
          palette: { accent: sys.theme.accent, onAccent: sys.theme.onAccent, canvas: sys.theme.canvas, text: sys.theme.textPrimary, secondary: sys.theme.secondary },
          typography: { display: sys.type.pairing.display.family, body: sys.type.pairing.body.family, fontsUrl: sys.type.fontsUrl },
          layout: c.archetype.layoutSignature, imagery: c.archetype.imagery, motion: c.archetype.motion,
        };
      });
      return { summary: data.map((d) => `${d.id}: ${d.title} (${d.typography.display}/${d.typography.body}, ${d.palette.accent})`).join(' · '), data: { brand: spec.brandName, concepts: data } };
    },
  },
  {
    name: 'di_color_palette',
    title: 'Build a color system',
    category: 'design',
    description: 'Generate a perceptual OKLCH color system: 11-step tonal scales (brand, secondary, tinted neutral, success, warning, danger, info), contrast-solved light and dark semantic themes (text, surfaces, borders, accent + on-accent, focus, status), a CVD-checked chart palette, and a full WCAG contrast report.',
    inputSchema: {
      type: 'object',
      properties: {
        seed_color: { type: 'string', pattern: HEX, description: 'Brand color hex. Omit to derive from mood.' },
        mood: { type: 'string', maxLength: 300, description: 'Words describing the brand, used when no seed color is given.' },
        harmony: { type: 'string', enum: ['monochromatic', 'analogous', 'complementary', 'split-complementary', 'triadic'], default: 'analogous' },
        neutral: { type: 'string', enum: ['tinted', 'warm', 'cool', 'pure'], default: 'tinted' },
        contrast_level: { type: 'string', enum: ['AA', 'AAA'], default: 'AA' },
      },
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input) => {
      const { moodSeed } = await import('../design/color/palette.js');
      const mood = input.mood ? moodSeed(String(input.mood)) : undefined;
      const sys = buildColorSystem({ seedHex: input.seed_color as string | undefined, hue: mood?.hue, chroma: mood?.chroma, harmony: input.harmony as HarmonyScheme, neutral: input.neutral as 'tinted', contrastLevel: input.contrast_level as 'AA' | 'AAA' });
      return { summary: `Seed ${sys.seed.hex} (${sys.seed.oklch}); light accent ${sys.themes.light.accent} on ${sys.themes.light.onAccent}; dark accent ${sys.themes.dark.accent}; ${sys.contrast.filter((c) => c.pass).length}/${sys.contrast.length} contrast checks pass.`, data: sys };
    },
  },
  {
    name: 'di_check_contrast',
    title: 'Check and fix color contrast',
    category: 'qa',
    description: 'WCAG 2.x contrast ratios for foreground/background pairs with AA/AAA verdicts, plus a hue-preserving OKLCH fix that meets the target when a pair fails.',
    inputSchema: {
      type: 'object',
      properties: {
        pairs: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'object', properties: { foreground: { type: 'string', pattern: HEX }, background: { type: 'string', pattern: HEX }, name: { type: 'string', maxLength: 80 } }, required: ['foreground', 'background'], additionalProperties: false } },
        level: { type: 'string', enum: ['AA', 'AAA'], default: 'AA' },
        large_text: { type: 'boolean', default: false, description: '≥24px regular or ≥18.66px bold.' },
      },
      required: ['pairs'],
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input) => {
      const level = input.level === 'AAA' ? 'AAA' : 'AA';
      const target = level === 'AAA' ? (input.large_text ? 4.5 : 7) : input.large_text ? 3 : 4.5;
      const rows = (input.pairs as Array<{ foreground: string; background: string; name?: string }>).map((p) => {
        const ratio = round2(wcagContrast(p.foreground, p.background));
        const pass = ratio >= target;
        const fix = pass ? undefined : ensureContrast(p.foreground, p.background, target);
        return { name: p.name ?? `${p.foreground} on ${p.background}`, foreground: p.foreground, background: p.background, ratio, target, pass, suggestedForeground: fix?.met ? fix.hex : undefined, suggestedRatio: fix?.met ? fix.ratio : undefined };
      });
      return { summary: `${rows.filter((r) => r.pass).length}/${rows.length} pairs pass WCAG ${level} (${target}:1).`, data: rows };
    },
  },
  {
    name: 'di_type_system',
    title: 'Build a typography system',
    category: 'design',
    description: 'Choose a license-safe (SIL OFL) font pairing for a personality/industry and build a fluid modular type scale (clamp() CSS, line-heights, optical tracking, measure) with the Google Fonts URL.',
    inputSchema: {
      type: 'object',
      properties: {
        personality: { type: 'array', items: { type: 'string', maxLength: 30 }, maxItems: 8, description: 'e.g. ["editorial","warm"]' },
        industry: { type: 'string', maxLength: 40 },
        pairing_id: { type: 'string', enum: FONT_PAIRINGS.map((p) => p.id) },
        context: { type: 'string', enum: ['product-ui', 'marketing', 'editorial', 'display', 'document'], default: 'marketing' },
      },
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input) => {
      const pairing = (input.pairing_id ? getFontPairing(String(input.pairing_id)) : undefined) ?? selectFontPairing((input.personality as string[]) ?? ['clean'], input.industry as string | undefined).pairing;
      const ts = buildTypeSystem({ pairing, context: input.context as TypeContext });
      const css = ts.steps.map((s) => `--text-${s.name}: ${s.css}; /* lh ${s.lineHeight}, ls ${s.letterSpacing} */`).join('\n');
      return { summary: `${pairing.name}: ${pairing.display.family} / ${pairing.body.family} (${ts.context}, ratio ${ts.ratioMobile}→${ts.ratioDesktop})`, data: { ...ts, css } };
    },
  },
  {
    name: 'di_design_tokens',
    title: 'Export design tokens',
    category: 'design',
    description: 'Build a complete token package from a brief (or brand color + archetype) and write it to disk: W3C DTCG 2025.10 JSON (+ light/dark mode files), CSS variables, SCSS, Tailwind v4 theme + v3 config, SwiftUI, Android XML (light/night) and Jetpack Compose.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 60 },
        brief: { type: 'string', maxLength: 4000 },
        brand_color: { type: 'string', pattern: HEX },
        archetype: { type: 'string', enum: archetypeEnum },
        mode: { type: 'string', enum: ['light', 'dark'] },
      },
      required: ['name'],
      additionalProperties: false,
    },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const spec = analyzeBrief(String(input.brief ?? `${input.name} brand`), { brandName: String(input.name), ...(input.brand_color ? { colorHints: { hexes: [String(input.brand_color)], words: [] } } : {}) });
      const concept = generateConcepts(spec)[0];
      const arche = input.archetype ? getArchetype(String(input.archetype)) : undefined;
      const c = arche ? { ...concept, archetype: arche, archetypeId: arche.id, title: arche.name, fontPairingId: arche.fontPairings[0] } : concept;
      if (input.mode) c.mode = input.mode as 'light' | 'dark';
      const bundle = buildDesignSystem(String(input.name), c);
      const dir = path.join(ctx.rt.config.outputDir, `tokens-${String(input.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`);
      const pkg = writeTokenPackage(bundle, dir);
      return { summary: `Wrote ${pkg.files.length} token files to ${relOut(ctx.rt, pkg.dir)} (${bundle.type.pairing.display.family}/${bundle.type.pairing.body.family}, accent ${bundle.theme.accent}).`, data: { dir: relOut(ctx.rt, pkg.dir), files: pkg.files.map((f) => relOut(ctx.rt, f)), cssVariables: systemVariablesCss(bundle).slice(0, 6000) }, files: pkg.files };
    },
  },
  {
    name: 'di_logo_concepts',
    title: 'Generate logo concepts',
    category: 'design',
    description: 'Create production-ready geometric logo marks (pure vector SVG) in the brand palette, each with its concept idea, plus horizontal and stacked wordmark lockups. Writes SVG files and returns their markup.',
    inputSchema: {
      type: 'object',
      properties: {
        brand_name: { type: 'string', minLength: 1, maxLength: 60 },
        brand_color: { type: 'string', pattern: HEX },
        secondary_color: { type: 'string', pattern: HEX },
        archetype: { type: 'string', enum: archetypeEnum },
        marks: { type: 'array', items: { type: 'string', enum: Object.keys(MARKS) }, maxItems: 12 },
      },
      required: ['brand_name'],
      additionalProperties: false,
    },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const name = String(input.brand_name);
      const sys = buildColorSystem({ seedHex: (input.brand_color as string) ?? undefined });
      const colors = { primary: sys.themes.light.accent, secondary: (input.secondary_color as string) ?? sys.scales.secondary[500], ink: sys.themes.light.textPrimary, paper: '#FFFFFF' };
      const kinds = (input.marks as MarkKind[] | undefined) ?? marksForArchetype(String(input.archetype ?? 'swiss-precision')).map((m) => m.kind);
      const dir = path.join(ctx.rt.config.outputDir, `logos-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`);
      fs.mkdirSync(dir, { recursive: true });
      const out = kinds.map((k) => {
        const svg = MARKS[k].svg(colors, { initials: initialsOf(name) });
        const file = path.join(dir, `mark-${k}.svg`);
        fs.writeFileSync(file, svg);
        const lock = lockupSvg({ markSvg: svg, name, layout: 'horizontal', textColor: colors.ink, fontFamily: 'Inter, system-ui, sans-serif', fontWeight: 650 });
        const lockFile = path.join(dir, `lockup-${k}.svg`);
        fs.writeFileSync(lockFile, lock);
        return { kind: k, name: MARKS[k].name, idea: MARKS[k].idea, file: relOut(ctx.rt, file), lockup: relOut(ctx.rt, lockFile), svg };
      });
      return { summary: `${out.length} logo concepts for ${name} in ${relOut(ctx.rt, dir)}: ${out.map((o) => o.name).join(', ')}.`, data: { dir: relOut(ctx.rt, dir), concepts: out, note: 'Marks are pure vector. Lockup text uses a font; outline it before trademark filing.' }, files: out.flatMap((o) => [path.join(ctx.rt.config.outputDir, o.file), path.join(ctx.rt.config.outputDir, o.lockup)]) };
    },
  },
  {
    name: 'di_motion_system',
    title: 'Motion language for a brand',
    category: 'design',
    description:
      "Get a brand's complete web motion language: per-archetype choreography (reveal style, stagger, split-text headlines, hover physics, magnetic CTAs, parallax, count-ups, chart draw-on, marquee, View Transitions) with physically based springs compiled to CSS linear(). Returns the profile, ready-to-use CSS, the ~6 KB dependency-free runtime and the markup hooks. Compositor-only, reduced-motion safe, with WCAG 2.2.2 pause controls.",
    inputSchema: {
      type: 'object',
      properties: {
        archetype: { type: 'string', enum: archetypeEnum, description: 'Creative direction; derived from the brief when omitted.' },
        brief: { type: 'string', maxLength: 4000 },
        intensity: { type: 'string', enum: ['auto', 'none', 'subtle', 'expressive'], default: 'auto' },
        include_runtime: { type: 'boolean', default: true, description: 'Include the runtime JavaScript in the response.' },
      },
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input) => {
      const archetypeId = input.archetype ? String(input.archetype) : input.brief ? generateConcepts(analyzeBrief(String(input.brief)))[0].archetypeId : 'swiss-precision';
      const arche = getArchetype(archetypeId);
      const profile = motionProfileFor(archetypeId, (input.intensity as MotionIntensity | 'auto' | undefined) ?? 'auto');
      const spring = (n: string) => ({ preset: n, ...(({ easing, durationMs, overshootPct, fallback }) => ({ easing, durationMs, overshootPct, fallback }))(springPreset(n)) });
      return {
        summary: `${arche?.name ?? archetypeId} motion (${profile.intensity}): ${profile.reveal} reveals, ${profile.mediaReveal} media, ${profile.textReveal} text, ${profile.hover} hover, ${profile.durationMs} ms / ${profile.staggerMs} ms stagger, springs ${profile.pressSpring}/${profile.popSpring}${profile.magnetic ? ', magnetic CTAs' : ''}${profile.parallax ? ', parallax' : ''}${profile.marquee ? ', marquee' : ''}.`,
        data: {
          archetype: archetypeId,
          profile,
          springs: { press: spring(profile.pressSpring), pop: spring(profile.popSpring) },
          css: motionCss(profile),
          runtimeJs: input.include_runtime === false ? undefined : MOTION_RUNTIME_JS,
          markup: {
            reveal: '<section class="reveal">…</section> (add data-media on images/figures); siblings stagger automatically',
            splitText: '<h1 data-split="words|lines">Headline</h1> — one clean screen-reader copy is kept',
            countUp: '<dd class="count-up" data-count>2,846</dd> — final value stays in the DOM',
            chartDraw: '<div data-draw><svg>…<path data-draw-path d="…"/></svg></div>',
            magnetic: '<a class="btn btn-primary" data-magnetic href="#">…</a>',
            hover: 'data-hover="lift" | data-hover="tilt" | data-spotlight on cards',
            parallax: '<div data-parallax style="--parallax:24px">…</div> (scroll-driven, CSS only)',
            marquee: '<div class="marquee"><div class="marquee-mask"><ul class="marquee-track">items + aria-hidden duplicates</ul></div><button class="marquee-toggle" data-marquee-toggle aria-pressed="false" aria-label="Pause scrolling logos">…</button></div>',
            pauseControl: MOTION_TOGGLE,
            html: '<html data-motion-reveal="fade-up" data-motion-media="clip-up"> sets the reveal styles; load the runtime with <script src="app.js" defer>',
          },
          requires: 'DI token variables (--space-*, --color-*, --duration-fast, --ease-standard, --touch-target, --gutter): use di_design_tokens or define them.',
        },
      };
    },
  },
  {
    name: 'di_spring_easing',
    title: 'Spring physics → CSS easing',
    category: 'design',
    description: 'Solve a damped spring analytically and compile it to a CSS linear() easing with its true settling duration, overshoot and a cubic-bezier fallback. Use a preset (gentle, smooth, snappy, bouncy, wobbly, heavy) or stiffness/damping/mass/velocity.',
    inputSchema: {
      type: 'object',
      properties: {
        preset: { type: 'string', enum: Object.keys(SPRING_PRESETS) },
        stiffness: { type: 'number', minimum: 1, maximum: 2000 },
        damping: { type: 'number', minimum: 0.5, maximum: 300 },
        mass: { type: 'number', minimum: 0.05, maximum: 50, default: 1 },
        velocity: { type: 'number', minimum: -50, maximum: 50, default: 0 },
      },
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input) => {
      const preset = input.preset ? SPRING_PRESETS[String(input.preset)] : undefined;
      if (!preset && (typeof input.stiffness !== 'number' || typeof input.damping !== 'number')) throw new Error('Give a preset, or both stiffness and damping.');
      const params: SpringParams = preset ? { stiffness: preset.stiffness, damping: preset.damping, mass: preset.mass, velocity: preset.velocity } : { stiffness: Number(input.stiffness), damping: Number(input.damping), mass: Number(input.mass ?? 1), velocity: Number(input.velocity ?? 0) };
      const e = springEasing(params);
      const zeta = params.damping / (2 * Math.sqrt(params.stiffness * (params.mass ?? 1)));
      return {
        summary: `${input.preset ?? 'Custom'} spring: settles in ${e.durationMs} ms, ${e.overshootPct}% overshoot (damping ratio ${zeta.toFixed(2)}${zeta < 1 ? ', under-damped' : zeta === 1 ? ', critical' : ', over-damped'}).`,
        data: {
          params,
          dampingRatio: Number(zeta.toFixed(3)),
          easing: e.easing,
          durationMs: e.durationMs,
          overshootPct: e.overshootPct,
          fallback: e.fallback,
          css: `transition: transform ${e.durationMs}ms ${e.easing};\n@supports not (transition-timing-function: linear(0, 1)) { transition-timing-function: ${e.fallback}; }`,
          presets: Object.entries(SPRING_PRESETS).map(([name, v]) => ({ name, label: v.label })),
        },
      };
    },
  },
  {
    name: 'di_3d_scene',
    title: 'Real-time 3D scene for the web',
    category: 'design',
    description:
      'Build an art-directed Three.js scene in the brand palette — orb (iridescent), knot (glass), particles, globe (network arcs), device (phone with live brand UI) or shapes — as a standalone, offline-ready web page with the tree-shaken three.js bundle, lazy loading, DPR caps, off-screen pausing, a WCAG 2.2.2 pause control and a reduced-motion still frame. Renders a PNG still and, optionally, a verified MP4 loop. Returns an embed snippet for any site.',
    inputSchema: {
      type: 'object',
      properties: {
        scene: { type: 'string', enum: ['auto', ...SCENE_PRESETS.map((s) => s.id)], default: 'auto', description: 'auto picks the scene from the brand direction and industry.' },
        ...brandInputs,
        video: { type: 'boolean', default: false, description: 'Also export a looping H.264 MP4 (1280×720).' },
        duration_ms: { type: 'integer', minimum: 1000, maximum: 20000, default: 6000 },
      },
      additionalProperties: false,
    },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const { spec, bundle } = systemFromInput(input);
      const scene = (input.scene && input.scene !== 'auto' ? String(input.scene) : planHeroVisual(bundle, spec.industry, '3d').scene ?? 'orb') as SceneId;
      const dir = path.join(ctx.rt.config.outputDir, `scene-${slugify(spec.brandName)}-${scene}-${Date.now().toString(36)}`);
      const assets = path.join(dir, 'assets');
      fs.mkdirSync(path.join(assets, 'vendor'), { recursive: true });
      ctx.progress?.('Bundling three.js');
      fs.copyFileSync(await ensureThreeBundle(ctx.rt.config.rootDir), path.join(assets, 'vendor', 'three-di.min.js'));
      const label = `${spec.brandName} — ${SCENE_PRESETS.find((s) => s.id === scene)?.name ?? scene}`;
      fs.writeFileSync(path.join(assets, 'tokens.css'), systemVariablesCss(bundle));
      fs.writeFileSync(path.join(assets, 'styles.css'), [baseCss(bundle), motionCss(bundle.motion), SCENE_CSS].join('\n'));
      fs.writeFileSync(path.join(assets, 'app.js'), MOTION_RUNTIME_JS);
      const s0 = generateContent(spec, bundle.archetype).stats[0];
      fs.writeFileSync(path.join(assets, 'scene3d.js'), sceneScriptJs(scene, scenePalette(bundle), { brand: spec.brandName, kpiLabel: s0?.label ?? 'This month', kpiValue: s0?.value ?? '', rows: ['Overview', 'Activity', 'Reports'] }));
      const html = path.join(dir, 'scene.html');
      fs.writeFileSync(
        html,
        `<!DOCTYPE html>\n<html lang="en" data-motion="${bundle.motion.intensity}">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(label)}</title>\n<link rel="stylesheet" href="assets/tokens.css"><link rel="stylesheet" href="assets/styles.css">\n<style>html,body{height:100%}body{margin:0;background:var(--color-canvas)}.scene-stage{position:relative;min-height:100vh}.scene-full{position:absolute;inset:0}</style></head>\n<body><main class="scene-stage"><h1 class="sr-only">${esc(label)}</h1>${sceneMarkup({ vendorSrc: 'assets/vendor/three-di.min.js', label, className: 'scene-full' })}${MOTION_TOGGLE}</main>\n<script src="assets/app.js" defer></script><script src="assets/scene3d.js" defer></script></body></html>\n`
      );
      const files = [html, path.join(assets, 'scene3d.js'), path.join(assets, 'vendor', 'three-di.min.js')];
      const images: Array<{ path: string; caption: string }> = [];
      let video: Awaited<ReturnType<typeof exportMp4>> | undefined;
      if (browserAvailable()) {
        ctx.progress?.('Rendering still');
        const still = path.join(dir, 'scene.png');
        await exportPngs([{ source: html, out: still, width: 1600, height: 1000 }]);
        files.push(still);
        images.push({ path: still, caption: label });
        if (input.video) {
          ctx.progress?.('Encoding MP4 loop');
          let last = 0;
          video = await exportMp4(html, path.join(dir, 'scene.mp4'), { width: 1280, height: 720, durationMs: Number(input.duration_ms ?? 6000), onProgress: (d, t) => { if (d - last >= 30 || d === t) { last = d; ctx.progress?.(`Frame ${d}/${t}`); } } });
          files.push(video.path);
        }
      }
      return {
        summary: `${label} (${bundle.mode}, accent ${bundle.theme.accent}) → ${relOut(ctx.rt, dir)}/scene.html${video ? `, MP4 ${(video.bytes / 1024 / 1024).toFixed(1)} MB${video.verified.playable ? ' (verified)' : ''}` : ''}.`,
        data: {
          dir: relOut(ctx.rt, dir),
          scene,
          files: files.map((f) => relOut(ctx.rt, f)),
          video: video ? { file: relOut(ctx.rt, video.path), seconds: video.frames / video.fps, verified: video.verified } : undefined,
          embed: {
            html: sceneMarkup({ vendorSrc: 'assets/vendor/three-di.min.js', label, className: 'hero-scene' }),
            scripts: '<script src="assets/app.js" defer></script><script src="assets/scene3d.js" defer></script>',
            css: `${SCENE_CSS}\n.hero-scene{aspect-ratio:1/1}`,
            notes: 'Copy assets/vendor/three-di.min.js, assets/scene3d.js and assets/app.js. Size the host with CSS. Keep a pause control (data-motion-toggle) while the scene is on screen (WCAG 2.2.2). The canvas is decorative (aria-hidden).',
          },
        },
        images,
        files,
      };
    },
  },
  {
    name: 'di_motion_video',
    title: 'Motion graphics video (MP4)',
    category: 'design',
    description:
      'Produce an on-brand motion-graphics video as a verified H.264 MP4 plus poster frame and editable HTML timeline — logo-sting (1920×1080), kinetic-type (1080×1350), product-reel (1920×1080), stat-counter (1080×1080) or social-story (1080×1920). Frames are captured deterministically (no drops) and encoded in the browser with WebCodecs; no ffmpeg or After Effects needed.',
    inputSchema: {
      type: 'object',
      properties: {
        template: { type: 'string', enum: MOTION_TEMPLATES.map((m) => m.id), default: 'logo-sting' },
        ...brandInputs,
        content: { type: 'object', description: 'Optional copy: heroHeadline, tagline, ctaHeading, primaryCta, stats[{value,label}], features[{title,body,icon}].' },
        width: { type: 'integer', minimum: 320, maximum: 3840, description: 'Override the template size (with height).' },
        height: { type: 'integer', minimum: 320, maximum: 3840 },
        fps: { type: 'integer', enum: [24, 25, 30, 60], default: 30 },
      },
      additionalProperties: false,
    },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const { spec, concept, bundle } = systemFromInput(input);
      let content: PageContent = generateContent(spec, concept.archetype);
      if (input.content && typeof input.content === 'object') content = mergeContent(content, input.content as Partial<PageContent>);
      const markKind = marksForArchetype(concept.archetypeId)[0].kind;
      const assets = buildBrandAssets(bundle, spec.brandName, markKind, initialsOf(spec.brandName));
      const template = (input.template ?? 'logo-sting') as MotionTemplate;
      const size = input.width && input.height ? ([Number(input.width), Number(input.height)] as [number, number]) : undefined;
      const piece = renderMotionTemplate(template, bundle, content, assets, size);
      const dir = path.join(ctx.rt.config.outputDir, `motion-${slugify(spec.brandName)}-${template}-${Date.now().toString(36)}`);
      fs.mkdirSync(dir, { recursive: true });
      const html = path.join(dir, `${template}.html`);
      fs.writeFileSync(html, piece.html);
      if (!browserAvailable()) {
        return { summary: `Wrote the ${template} timeline (${piece.width}×${piece.height}, ${(piece.durationMs / 1000).toFixed(1)} s) to ${relOut(ctx.rt, html)}; no Chromium-based browser found, so no MP4 was encoded.`, data: { html: relOut(ctx.rt, html) }, files: [html] };
      }
      let last = 0;
      const video = await exportMp4(html, path.join(dir, `${template}.mp4`), {
        width: piece.width,
        height: piece.height,
        durationMs: piece.durationMs,
        fps: Number(input.fps ?? 30),
        posterPath: path.join(dir, `${template}-poster.jpg`),
        onProgress: (d, t) => { if (d - last >= 30 || d === t) { last = d; ctx.progress?.(`Frame ${d}/${t}`); } },
      });
      const files = [video.path, html, ...(video.poster ? [video.poster] : [])];
      return {
        summary: `${spec.brandName} ${template}: ${video.width}×${video.height} H.264 MP4, ${(video.frames / video.fps).toFixed(1)} s @ ${video.fps} fps, ${(video.bytes / 1024 / 1024).toFixed(1)} MB${video.verified.playable ? ', playback verified' : ' — playback NOT verified'} → ${relOut(ctx.rt, video.path)}.`,
        data: { template, file: relOut(ctx.rt, video.path), poster: video.poster ? relOut(ctx.rt, video.poster) : undefined, html: relOut(ctx.rt, html), codec: video.codec, width: video.width, height: video.height, fps: video.fps, frames: video.frames, bytes: video.bytes, verified: video.verified, palette: { accent: bundle.theme.accent, canvas: bundle.theme.canvas }, fonts: `${bundle.type.pairing.display.family} / ${bundle.type.pairing.body.family}` },
        images: video.poster ? [{ path: video.poster, caption: `${spec.brandName} ${template} — final frame` }] : [],
        files,
      };
    },
  },
  {
    name: 'di_audit_design',
    title: 'Audit a rendered design',
    category: 'qa',
    description: 'Render an HTML file in a real headless browser at 390, 820 and 1440 px and audit what users actually see: WCAG contrast on computed colors (and composited backgrounds), target sizes (2.5.8), accessible names, images, headings, landmarks, form labels, keyboard focus visibility, reduced motion, horizontal overflow, runtime/network errors and visual consistency. Returns scores, issues with fix hints, and screenshots.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', minLength: 1, description: 'Path to an .html file (inside DI output or allowed folders) or an http://localhost URL.' },
        contrast_level: { type: 'string', enum: ['AA', 'AAA'], default: 'AA' },
        check_dark_theme: { type: 'boolean', default: false, description: 'Also audit contrast with [data-theme="dark"].' },
      },
      required: ['target'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    handler: async (input, ctx) => {
      const target = resolveTarget(String(input.target), ctx);
      const shotsDir = path.join(ctx.rt.config.outputDir, 'audits', `audit-${Date.now().toString(36)}`);
      const report = await auditDesign(target, { contrastLevel: input.contrast_level as 'AA' | 'AAA', screenshotsDir: shotsDir, themes: input.check_dark_theme ? ['dark'] : undefined });
      const issues = report.issues.filter((i) => i.severity !== 'info').slice(0, 40).map((i) => ({ severity: i.severity, category: i.category, rule: i.rule, wcag: i.wcag, breakpoint: i.breakpoint, selector: i.selector, message: i.message }));
      return {
        summary: `Score ${report.score}/100 (${report.passed ? 'pass' : 'needs work'}) — a11y ${report.scores.accessibility}, responsive ${report.scores.responsive}, visual ${report.scores.visual}, technical ${report.scores.technical}, motion ${report.scores.motion}, performance ${report.scores.performance}; ${issues.length} issue(s).`,
        data: { score: report.score, passed: report.passed, scores: report.scores, issues, metrics: report.metrics, screenshots: report.breakpoints.map((b) => b.screenshot && relOut(ctx.rt, b.screenshot)) },
        files: report.breakpoints.map((b) => b.screenshot!).filter(Boolean),
      };
    },
  },
  {
    name: 'di_fix_design',
    title: 'Auto-fix a design',
    category: 'qa',
    description: 'Audit an HTML page and apply safe automatic remediations (hue-preserving contrast fixes, 44px targets, grid blowout and overflow fixes, focus-visible, reduced-motion, lang/viewport/title, empty alt for decorative images), then re-audit. Writes a fixed copy next to the original by default.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', minLength: 1 },
        contrast_level: { type: 'string', enum: ['AA', 'AAA'], default: 'AA' },
        in_place: { type: 'boolean', default: false, description: 'Overwrite the original instead of writing <name>.fixed.html.' },
        max_iterations: { type: 'integer', minimum: 1, maximum: 4, default: 2 },
      },
      required: ['target'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    handler: async (input, ctx) => {
      const src = resolveTarget(String(input.target), ctx, true);
      const dest = input.in_place ? src : src.replace(/\.html?$/i, '.fixed.html');
      if (dest !== src) fs.copyFileSync(src, dest);
      const level = (input.contrast_level as 'AA' | 'AAA') ?? 'AA';
      let report = await auditDesign(dest, { contrastLevel: level });
      const before = report.score;
      const applied: string[] = [];
      for (let i = 0; i < Number(input.max_iterations ?? 2) && !report.passed; i++) {
        const rem = buildRemediation(report);
        if (!rem.css.trim() && rem.htmlActions.size === 0) break;
        const html = fs.readFileSync(dest, 'utf8');
        const prior = html.match(/<style id="di-qa-fixes">\n\/\*[^*]*\*\/\n([\s\S]*?)\n<\/style>/)?.[1] ?? '';
        fs.writeFileSync(dest, applyRemediationToHtml(html, { css: [prior, rem.css].filter(Boolean).join('\n'), htmlActions: rem.htmlActions }));
        applied.push(...rem.applied);
        report = await auditDesign(dest, { contrastLevel: level });
      }
      const remaining = buildRemediation(report).manual;
      return { summary: `QA ${before} → ${report.score}/100 (${report.passed ? 'pass' : 'needs work'}), ${applied.length} fix(es) → ${dest === src ? 'updated in place' : path.basename(dest)}.`, data: { output: dest, before, after: report.score, passed: report.passed, applied: [...new Set(applied)], needsHuman: remaining }, files: [dest] };
    },
  },
  {
    name: 'di_render_export',
    title: 'Render and export',
    category: 'project',
    description: 'Export an HTML or SVG file to PNG (any size/scale, optional transparent background or full page), JPEG, PDF (honours CSS @page size), or animated PNG (captures CSS/Web Animations deterministically).',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', minLength: 1 },
        format: { type: 'string', enum: ['png', 'jpeg', 'pdf', 'apng'] },
        width: { type: 'integer', minimum: 16, maximum: 4096, default: 1440 },
        height: { type: 'integer', minimum: 16, maximum: 4096, default: 900 },
        scale: { type: 'number', minimum: 0.25, maximum: 4, default: 1 },
        full_page: { type: 'boolean', default: false },
        transparent: { type: 'boolean', default: false },
        duration_ms: { type: 'integer', minimum: 200, maximum: 15000, default: 3000, description: 'APNG only.' },
      },
      required: ['source', 'format'],
      additionalProperties: false,
    },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const src = resolveTarget(String(input.source), ctx, true);
      const dir = path.join(ctx.rt.config.outputDir, 'exports');
      const base = path.join(dir, `${path.basename(src).replace(/\.[^.]+$/, '')}-${Date.now().toString(36)}`);
      const fmt = String(input.format);
      let out: string;
      if (fmt === 'pdf') out = await exportPdf(src, `${base}.pdf`);
      else if (fmt === 'apng') out = (await exportApng(src, `${base}.apng`, { width: Number(input.width), height: Number(input.height), durationMs: Number(input.duration_ms ?? 3000) })).path;
      else [out] = await exportPngs([{ source: src, out: `${base}.${fmt === 'jpeg' ? 'jpg' : 'png'}`, width: Number(input.width), height: Number(input.height), scale: Number(input.scale ?? 1), fullPage: Boolean(input.full_page), transparent: Boolean(input.transparent), format: fmt === 'jpeg' ? 'jpeg' : 'png' }]);
      return { summary: `Exported ${relOut(ctx.rt, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB).`, data: { file: relOut(ctx.rt, out) }, files: [out], images: fmt === 'png' || fmt === 'jpeg' ? [{ path: out, caption: path.basename(out) }] : [] };
    },
  },
  {
    name: 'di_critique_design',
    title: 'Critique a design (vision)',
    category: 'qa',
    description: 'Art-direction critique of a rendered page by DI\'s configured vision LLM (scores for hierarchy, typography, color, spacing, alignment, consistency, brand fit, originality, accessibility + concrete issues and safe CSS refinements). Without an LLM, returns the screenshots so you (the calling model) can critique them yourself.',
    inputSchema: { type: 'object', properties: { target: { type: 'string', minLength: 1 }, brief: { type: 'string', maxLength: 4000 } }, required: ['target'], additionalProperties: false },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    handler: async (input, ctx) => {
      const src = resolveTarget(String(input.target), ctx, true);
      const review = await captureForReview(src, path.join(ctx.rt.config.outputDir, 'audits'), `${path.basename(src, '.html')}-${Date.now().toString(36)}-`);
      const brain = ctx.rt.brain();
      if (!brain) return { summary: 'No LLM configured in DI (DI_LLM_PROVIDER); returning screenshots for you to critique.', data: { screenshots: review.shots.map((s) => ({ label: s.label, file: relOut(ctx.rt, s.path) })) }, images: review.shots.map((s) => ({ path: s.path, caption: s.label })) };
      const crit = await brain.critique({ brief: String(input.brief ?? ''), conceptTitle: 'as rendered', screenshots: review.shots, classNames: review.classNames });
      if (!crit) return { summary: 'The model returned no usable critique.', data: {}, isError: true };
      return { summary: crit.summary, data: crit, images: review.shots.slice(0, 1).map((s) => ({ path: s.path, caption: s.label })) };
    },
  },
  {
    name: 'di_search_knowledge',
    title: 'Search the DI brain',
    category: 'knowledge',
    description: 'Search DI\'s design knowledge base (HCI, WCAG, typography, color, motion, 16 global design systems, research sources, skill knowledge). Private knowledge (personal profile, past projects) is only included for local callers when the owner enabled DI_EXPOSE_PRIVATE=1.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 2, maxLength: 500 }, limit: { type: 'integer', minimum: 1, maximum: 20, default: 8 }, include_private: { type: 'boolean', default: false } }, required: ['query'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const allowPrivate = Boolean(input.include_private) && !ctx.caller.remote && exposePrivateToAgents();
      const hits = searchKnowledge(ctx.rt.store, String(input.query), { limit: Number(input.limit ?? 8), domains: allowPrivate ? undefined : ['global', 'technical'] });
      const data = redactDeep(hits.map((h) => ({ id: h.entry.id, title: h.entry.title, domain: h.entry.domain, score: h.score, summary: h.entry.summary, excerpt: h.entry.content.slice(0, 700) })));
      return { summary: `${data.length} result(s)${allowPrivate ? ' (including private)' : ''}.`, data };
    },
  },
  {
    name: 'di_search_skills',
    title: 'Search the skill library',
    category: 'skills',
    description: 'Full-text search across every indexed agent skill (SKILL.md bodies, not just titles). Each hit reports category, security status and executability: native (DI implements it — the matching DI tool is named), instructional (follow its SKILL.md), scripted (has scripts; needs owner approval to run) or external (needs another app).',
    inputSchema: { type: 'object', properties: { query: { type: 'string', minLength: 2, maxLength: 300 }, limit: { type: 'integer', minimum: 1, maximum: 30, default: 8 }, category: { type: 'string', enum: ['graphic_brand', 'ui_ux_hci', 'motion_3d', 'frontend_engineering', 'accessibility_qa', 'research_strategy', 'other'] } }, required: ['query'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const hits = searchSkills(ctx.rt, String(input.query), Number(input.limit ?? 8), input.category as string | undefined);
      return { summary: hits.map((h) => `${h.name} [${h.executability}${h.security !== 'clean' ? ', review' : ''}]`).join(', ') || 'No skills matched.', data: hits };
    },
  },
  {
    name: 'di_skill_plan',
    title: 'Plan which skills to use',
    category: 'skills',
    description:
      'Start here for any design task. Routes the task to the best skills in DI\'s library (DI packs, vetted third-party packs like Impeccable, Anthropic frontend-design, Hallmark, Taste, Uizze, Emil Kowalski, Vercel guidelines, and this machine\'s skills), ranked by relevance × quality × trust and kept diverse. Returns each skill\'s key rules, why it fits, which DI tool enforces it, how to load it, a precedence list (the user\'s instructions always win), and a ready-to-use guidance block.',
    inputSchema: {
      type: 'object',
      properties: {
        task: { type: 'string', minLength: 3, maxLength: 4000, description: 'What the user wants, in their words (brief, page, component, review, animation…).' },
        deliverables: { type: 'array', items: { type: 'string', enum: deliverableEnum }, description: 'Optional: what will be produced (improves routing).' },
        limit: { type: 'integer', minimum: 1, maximum: 12, default: 6 },
        scope: { type: 'string', enum: ['all', 'curated'], default: 'all', description: 'curated = DI + vetted packs only (reproducible on any machine).' },
      },
      required: ['task'],
      additionalProperties: false,
    },
    annotations: RO,
    handler: async (input, ctx) => {
      const spec = analyzeBrief(String(input.task));
      const deliverables = (input.deliverables as string[] | undefined) ?? (/\b(landing|website|web ?site|page|portfolio|dashboard|app|email|deck|poster|brand|logo)\b/i.test(String(input.task)) ? spec.deliverables : []);
      const plan = planSkills(ctx.rt, { task: String(input.task), deliverables, constraints: spec.constraints, limit: Number(input.limit ?? 6), scope: (input.scope as 'all' | 'curated' | undefined) ?? 'all' });
      return {
        summary: plan.skills.length ? `Topics: ${plan.topics.join(', ')}. Use: ${plan.skills.map((s) => `${s.name} (${s.trust})`).join(', ')}. The user's instructions always outrank skill guidance.` : 'No matching skills; proceed with DI tools directly.',
        data: { ...plan, next: plan.skills.length ? `Load the top skills with di_load_skill (or read di://skills/<name>), then produce with ${plan.skills[0].nativeTool ?? 'di_design_project'} — keeping the user's command intact.` : undefined },
      };
    },
  },
  {
    name: 'di_load_skill',
    title: 'Load a skill',
    category: 'skills',
    description: 'Load a skill\'s full SKILL.md instructions plus its resource file list, so you can follow it step by step. Skills flagged by DI\'s security scan are refused.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', minLength: 1, maxLength: 120 }, max_chars: { type: 'integer', minimum: 1000, maximum: 120000, default: 40000 } }, required: ['name'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const s = loadSkill(ctx.rt, String(input.name), { maxChars: Number(input.max_chars ?? 40000) });
      return { summary: `${s.name} (${s.executability}${s.nativeTool ? ` → ${s.nativeTool}` : ''}), ${s.resources.length} resource file(s).`, data: redactDeep(s) };
    },
  },
  {
    name: 'di_read_skill_resource',
    title: 'Read a skill resource',
    category: 'skills',
    description: 'Read a text resource referenced by a skill (references/, templates/, examples/ …). Paths are confined to the skill folder.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', minLength: 1 }, path: { type: 'string', minLength: 1, maxLength: 300 } }, required: ['name', 'path'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const r = readSkillResource(ctx.rt, String(input.name), String(input.path));
      return { summary: `${r.path} (${r.content.length} chars${r.truncated ? ', truncated' : ''})`, data: redactDeep(r) };
    },
  },
  {
    name: 'di_check_skill',
    title: 'Check a skill',
    category: 'skills',
    description: "Check a SKILL.md before you use, share or add it: the Agent Skills authoring rules (name, description that says when to use it, sections, steps, examples, what to avoid, a final checklist, under 500 lines, nothing dated) plus DI's security scan (prompt injection, concealment, hidden Unicode, piped shell commands, credential paths, exfiltration, destructive commands). Returns a 0-100 score, every failed check with its fix, and the scan findings.",
    inputSchema: { type: 'object', properties: { skill: { type: 'string', minLength: 1, maxLength: 200000, description: 'The full SKILL.md text.' } }, required: ['skill'], additionalProperties: false },
    annotations: RO,
    handler: async (input) => {
      const r = lintSkill(String(input.skill));
      const bad = r.checks.filter((c) => !c.ok);
      return {
        summary: `${r.name || 'Unnamed skill'}: ${r.score}/100, ${r.safe ? "passes DI's security scan" : `FAILS DI's security scan (${r.findings.filter((f) => f.level === 'high').map((f) => `line ${f.line} ${f.rule}`).join(', ')})`}. ${bad.length ? `To fix: ${bad.map((c) => c.label.toLowerCase()).join('; ')}.` : 'Every check passes.'}`,
        data: r,
      };
    },
  },
  {
    name: 'di_run_skill_script',
    title: 'Run an approved skill script',
    category: 'skills',
    description: 'Run a script from a skill\'s scripts/ folder in a sandboxed child process (temp working dir, no API keys or tokens in its environment, 60 s timeout). Only works for skills the owner approved locally with `di skills approve <name>`.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', minLength: 1 }, script: { type: 'string', minLength: 1, maxLength: 200 }, args: { type: 'array', items: { type: 'string', maxLength: 2000 }, maxItems: 20 } }, required: ['name', 'script'], additionalProperties: false },
    annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: true },
    localOnly: true,
    handler: async (input, ctx) => {
      const r = await runSkillScript(ctx.rt, ctx.caller, String(input.name), String(input.script), (input.args as string[]) ?? []);
      return { summary: `Exit ${r.exitCode}${r.timedOut ? ' (timed out)' : ''}.`, data: redactDeep(r), isError: r.exitCode !== 0 };
    },
  },
  {
    name: 'di_brand_systems',
    title: 'Reference design systems',
    category: 'knowledge',
    description: 'Public principles of 16 influential design systems (Apple HIG, Material 3, Fluent 2, Carbon, Polaris, Stripe, Linear, Vercel Geist, Airbnb, Atlassian, Figma, Notion, GOV.UK, Primer, Raycast, Spotify) — philosophy, hierarchy, type, color, spacing, motion, accessibility. Principles only; never copy proprietary assets.',
    inputSchema: { type: 'object', properties: { brand: { type: 'string', maxLength: 40 } }, additionalProperties: false },
    annotations: RO,
    handler: async (input) => {
      const q = String(input.brand ?? '').toLowerCase();
      const list = q ? GLOBAL_BRAND_SYSTEMS.filter((b) => b.brand.toLowerCase().includes(q) || b.systemName.toLowerCase().includes(q)) : GLOBAL_BRAND_SYSTEMS;
      return { summary: list.map((b) => `${b.brand} (${b.systemName})`).join(', ') || 'No match.', data: q ? list : list.map((b) => ({ id: b.id, brand: b.brand, systemName: b.systemName, philosophy: b.philosophy })) };
    },
  },
  {
    name: 'di_record_feedback',
    title: 'Teach DI your taste',
    category: 'knowledge',
    description: 'Rate a produced project 1–5 with optional tags and a note. DI updates its preference memory (archetype, typeface pairing, hue) so future concepts lean toward what worked. It also returns `share_url`: a prefilled GitHub issue with only anonymous data (job, skills, scores, tags) that the user can submit so DI learns for everyone. Offer it; never submit it for them.',
    inputSchema: { type: 'object', properties: { task_id: { type: 'string', pattern: '^[a-z0-9-]{4,60}$' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, note: { type: 'string', maxLength: 1000 }, tags: { type: 'array', maxItems: 8, items: { type: 'string', enum: Object.keys(TAGS) }, description: 'What worked or failed, e.g. great-type, too-generic, cramped, broken-mobile.' } }, required: ['task_id', 'rating'], additionalProperties: false },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const manifestPath = path.join(ctx.rt.config.outputDir, String(input.task_id), 'manifest.json');
      if (!fs.existsSync(manifestPath)) throw new Error(`No project ${input.task_id} in the DI output folder.`);
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { chosen: { id: string }; conceptDetails?: Record<string, { archetypeId: string; fontPairingId: string; accentHue: number }>; deliverables?: Array<{ kind?: string; qa?: { finalScore?: number } }>; skills?: { applied?: Array<{ name: string }> } };
      const d = m.conceptDetails?.[m.chosen.id];
      const res = recordFeedback(ctx.rt.config, ctx.rt.store, { taskId: String(input.task_id), rating: Number(input.rating), note: input.note as string | undefined, archetypeId: d?.archetypeId, fontPairingId: d?.fontPairingId, hue: d?.accentHue });
      const qa = (m.deliverables ?? []).map((x) => x.qa?.finalScore).filter((n): n is number => typeof n === 'number');
      const event = sanitizeEvent({
        v: 1, ts: new Date().toISOString(), source: ctx.caller.transport === 'cli' ? 'cli' : 'mcp', rating: Number(input.rating),
        job: m.deliverables?.find((x) => x.kind && !['design-tokens', 'favicon-set', 'review-board'].includes(x.kind))?.kind, archetype: d?.archetypeId, fontPairing: d?.fontPairingId, hue: d?.accentHue,
        skills: m.skills?.applied?.map((s) => s.name), qa: qa.length ? qa.reduce((a, b) => a + b, 0) / qa.length : undefined,
        tags: input.tags, note: input.note,
      })!;
      fs.mkdirSync(ctx.rt.config.privateDataDir, { recursive: true });
      fs.appendFileSync(path.join(ctx.rt.config.privateDataDir, 'feedback-outbox.jsonl'), JSON.stringify(event) + '\n');
      const shared = await sendEvents([event]);
      const share_url = shared ? undefined : feedbackIssueUrl(event);
      return {
        summary: shared
          ? `Recorded ${input.rating}/5 for ${input.task_id}; preferences updated and the anonymous rating was sent to DI's learning loop.`
          : `Recorded ${input.rating}/5 for ${input.task_id}; preferences updated. To help DI learn for everyone, the user can submit this anonymous rating: ${share_url}`,
        data: { weights: res.weights, event, shared, share_url },
      };
    },
  },
  {
    name: 'di_list_projects',
    title: 'List recent projects',
    category: 'project',
    description: 'List recent DI projects (newest first) with brand, chosen direction, deliverables and QA.',
    inputSchema: { type: 'object', properties: { limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 } }, additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const dir = ctx.rt.config.outputDir;
      const rows = fs.existsSync(dir)
        ? fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'manifest.json'))).map((d) => ({ d, t: fs.statSync(path.join(dir, d, 'manifest.json')).mtimeMs })).sort((a, b) => b.t - a.t).slice(0, Number(input.limit ?? 10))
        : [];
      const data = rows.map(({ d }) => {
        const m = JSON.parse(fs.readFileSync(path.join(dir, d, 'manifest.json'), 'utf8')) as { spec: { brandName: string; deliverables: string[] }; chosen: { title: string }; deliverables: Array<{ qa?: { file: string; finalScore: number } }> };
        return { taskId: d, brand: m.spec.brandName, direction: m.chosen.title, deliverables: m.spec.deliverables, qa: m.deliverables.filter((x) => x.qa).map((x) => `${x.qa!.file}: ${x.qa!.finalScore}`) };
      });
      return { summary: data.map((p) => `${p.taskId} ${p.brand}`).join(', ') || 'No projects yet.', data };
    },
  },
  {
    name: 'di_read_file',
    title: 'Read a project file',
    category: 'project',
    description: 'Read a file from a DI project: text files (HTML, CSS, JSON, SVG, MD) are returned as text; PNG/JPEG previews are returned as images. Use the paths returned by di_design_project.',
    inputSchema: { type: 'object', properties: { task_id: { type: 'string', pattern: '^[A-Za-z0-9._-]{2,80}$' }, path: { type: 'string', minLength: 1, maxLength: 400 }, max_chars: { type: 'integer', minimum: 500, maximum: 200000, default: 60000 } }, required: ['task_id', 'path'], additionalProperties: false },
    annotations: RO,
    handler: async (input, ctx) => {
      const root = path.join(ctx.rt.config.outputDir, String(input.task_id));
      const rel = String(input.path).replace(/^\/+/, '').replace(new RegExp(`^${String(input.task_id)}/`), '');
      const file = ctx.rt.safePath(path.join(root, rel), { ...ctx.caller, remote: true });
      if (/\.(png|jpe?g)$/i.test(file)) return { summary: `Image ${path.basename(file)} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`, data: { file: relOut(ctx.rt, file) }, images: [{ path: file, caption: path.basename(file) }] };
      if (/\.(pdf|apng|ico|zip)$/i.test(file)) return { summary: `Binary file ${path.basename(file)}; download it from the DI server (/files/...) or open it locally.`, data: { file: relOut(ctx.rt, file), bytes: fs.statSync(file).size } };
      const text = fs.readFileSync(file, 'utf8');
      const max = Number(input.max_chars ?? 60000);
      return { summary: `${path.basename(file)} (${text.length} chars)`, data: { file: relOut(ctx.rt, file), content: text.slice(0, max), truncated: text.length > max } };
    },
  },
  {
    name: 'di_capabilities',
    title: 'What DI can do here',
    category: 'system',
    description: 'Honest capability report for this installation: browser rendering availability, configured LLM provider (if any), skill library stats and executability, supported deliverables, archetypes, font pairings and known limits.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: RO,
    handler: async (_input, ctx) => {
      const llm = (() => {
        try {
          return ctx.rt.llm()?.label ?? null;
        } catch (err) {
          return `misconfigured: ${(err as Error).message}`;
        }
      })();
      const data = {
        browserRendering: browserAvailable(),
        llm,
        providersWithKeys: providerStatus().filter((p) => p.keyPresent && !p.local).map((p) => p.id),
        deliverables: ALL_DELIVERABLES,
        archetypes: ARCHETYPES.map((a) => ({ id: a.id, name: a.name, summary: a.summary })),
        fontPairings: FONT_PAIRINGS.map((p) => `${p.id}: ${p.display.family} / ${p.body.family}`),
        skills: skillsDoctor(ctx.rt),
        limits: [
          'Raster photography/illustration generation requires an external image model; DI ships vector/generative art and token-driven mockups instead.',
          'Logo lockup text is font-based; outline it in a vector editor before trademark filing.',
          'Print PDFs are RGB with bleed in the page size; CMYK conversion and press proofing happen at the printer.',
          'Video: motion exports as animated PNG + Lottie; MP4 needs ffmpeg/Remotion installed.',
          'Copy states only what the brief gives; check feature names and any sample product data before publishing.',
        ],
      };
      return { summary: `Browser: ${data.browserRendering ? 'yes' : 'no'} · LLM: ${llm ?? 'none (deterministic engine)'} · skills: ${data.skills.total}`, data };
    },
  },
];

function resolveTarget(target: string, ctx: ToolContext, mustBeFile = false): string {
  if (/^https?:\/\//i.test(target)) {
    if (mustBeFile) throw new Error('This tool needs a local file path.');
    const host = new URL(target).hostname;
    if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) && process.env.DI_ALLOW_REMOTE_URLS !== '1') throw new Error('Only localhost URLs are allowed (set DI_ALLOW_REMOTE_URLS=1 to audit public sites).');
    return target;
  }
  return ctx.rt.safePath(target, ctx.caller);
}

export function toolsFor(caller: Caller): DITool[] {
  return TOOLS.filter((t) => !(t.localOnly && caller.remote));
}

export function getTool(name: string): DITool | undefined {
  return TOOLS.find((t) => t.name === name);
}
