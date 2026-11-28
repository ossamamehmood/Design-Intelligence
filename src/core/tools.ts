/**
 * DI Tool Registry — the single source of truth for every way an AI can use DESIGN INTELLIGENCE.
 * MCP (stdio + Streamable HTTP), REST + OpenAPI, OpenAI/Anthropic/Gemini function calling,
 * the CLI (`di call`) and DI's own agent loop are all generated from this list.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { JsonSchema } from './schema.js';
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
import { auditDesign, buildRemediation, applyRemediationToHtml } from '../render/audit.js';
import { exportApng, exportPdf, exportPngs, captureForReview } from '../render/export.js';
import { browserAvailable } from '../render/browser.js';
import { providerStatus } from '../ai/providers.js';
import { exposePrivateToAgents, redactDeep } from '../ai/privacy.js';
import { loadSkill, readSkillResource, runSkillScript, searchSkills, skillsDoctor } from '../skills/runtime.js';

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

export const TOOLS: DITool[] = [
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
        critique: r.critique ? { summary: r.critique.summary, scores: r.critique.scores, applied: r.critique.appliedPatches, reverted: r.critique.rejectedPatches } : undefined,
        llm: r.llm,
        warnings: r.warnings,
        reviewBoard: `${relOut(ctx.rt, r.outputDir)}/review.html`,
        contentNotice: 'Copy/metrics/testimonials are sample content — replace with real, verified material before publishing.',
        nextSteps: [`Read files with di_read_file (task_id "${r.taskId}")`, `Record taste feedback with di_record_feedback (task_id "${r.taskId}")`],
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
      const { loadPreferences } = await import('../knowledge/preferences.js');
      const concepts = generateConcepts(spec, loadPreferences(ctx.rt.config).weights);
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
        summary: `Score ${report.score}/100 (${report.passed ? 'pass' : 'needs work'}) — a11y ${report.scores.accessibility}, responsive ${report.scores.responsive}, visual ${report.scores.visual}, technical ${report.scores.technical}, motion ${report.scores.motion}; ${issues.length} issue(s).`,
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
    description: 'Rate a produced project 1–5 with an optional note. DI updates its preference memory (archetype, typeface pairing, hue) so future concepts lean toward what worked and away from what didn\'t.',
    inputSchema: { type: 'object', properties: { task_id: { type: 'string', pattern: '^[a-z0-9-]{4,60}$' }, rating: { type: 'integer', minimum: 1, maximum: 5 }, note: { type: 'string', maxLength: 1000 } }, required: ['task_id', 'rating'], additionalProperties: false },
    annotations: WRITES,
    handler: async (input, ctx) => {
      const manifestPath = path.join(ctx.rt.config.outputDir, String(input.task_id), 'manifest.json');
      if (!fs.existsSync(manifestPath)) throw new Error(`No project ${input.task_id} in the DI output folder.`);
      const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { chosen: { id: string }; conceptDetails?: Record<string, { archetypeId: string; fontPairingId: string; accentHue: number }> };
      const d = m.conceptDetails?.[m.chosen.id];
      const res = recordFeedback(ctx.rt.config, ctx.rt.store, { taskId: String(input.task_id), rating: Number(input.rating), note: input.note as string | undefined, archetypeId: d?.archetypeId, fontPairingId: d?.fontPairingId, hue: d?.accentHue });
      return { summary: `Recorded ${input.rating}/5 for ${input.task_id}; preferences updated.`, data: { weights: res.weights } };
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
          'Copy, metrics and testimonials are sample content until replaced with real material.',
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
