/**
 * DI Autonomous Design Pipeline.
 *
 * brief -> spec -> 3 concepts -> chosen direction -> verified design system -> content ->
 * deliverables -> rendered QA (audit -> remediate -> re-audit) -> optional AI vision critique
 * (patch kept only if QA does not regress) -> exports (PNG/PDF/APNG/ICO/tokens) -> manifest,
 * review board and learning. Works fully offline; an LLM "brain" only raises the ceiling.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import { searchKnowledge } from '../knowledge/search.js';
import { effectivePreferences } from '../knowledge/preferences.js';
import { analyzeBrief, type DeliverableKind } from '../design/direction/brief.js';
import { generateConcepts, type CreativeConcept } from '../design/direction/concepts.js';
import { getArchetype } from '../design/direction/archetypes.js';
import { buildDesignSystem, systemVariablesCss, type DesignSystemBundle } from '../design/system.js';
import { baseCss } from '../design/components/base-css.js';
import { generateContent, mergeContent, type PageContent } from '../design/compose/content.js';
import { renderLanding, renderPortfolio, renderProductPage, renderDashboard, renderAppScreens, renderStyleguide, esc, planHeroVisual, scenePalette } from '../design/compose/web.js';
import { buildBrandAssets, renderBrandGuidelines, renderBusinessCard, renderPoster, renderSocialSet, renderDeck, renderEmail, renderArtSet, type BrandAssets } from '../design/compose/print.js';
import { MOTION_TEMPLATES, renderLoaders, renderMotionTemplate, type MotionTemplate } from '../design/compose/motion-graphics.js';
import { motionCss, MOTION_RUNTIME_JS } from '../design/motion/motion-system.js';
import { SHADER_CSS, shaderRuntimeJs } from '../design/three/shaders.js';
import { SCENE_CSS, ensureThreeBundle, sceneScriptJs } from '../design/three/scenes.js';
import { exportMp4 } from '../render/video.js';
import { MARKS, initialsOf, marksForArchetype } from '../design/brand/logo.js';
import { writeTokenPackage } from '../design/tokens/exporters.js';
import { hexToOklch } from '../design/color/oklch.js';
import { auditDesign, buildRemediation, applyRemediationToHtml, scoreIssues, type DesignAuditReport } from '../render/audit.js';
import { captureForReview, exportFaviconSet, exportPdf, exportPngs } from '../render/export.js';
import { browserAvailable, withBrowser } from '../render/browser.js';
import { auditAntiSlop } from '../evaluation/anti-slop.js';
import { generateMotionArtifacts } from '../production/motion-engine.js';
import { renderReviewBoard } from './review-board.js';
import type { DeliverableRecord, ProjectRequest, ProjectResult, QaSummary } from './types.js';

function rel(root: string, p: string): string {
  return path.relative(root, p).replace(/\\/g, '/');
}

/** Rewrites asset paths for files written one folder below the project root. */
function relocate(html: string): string {
  return html.replace(/(href|src)="assets\//g, '$1="../assets/');
}

function write(p: string, content: string | Buffer): string {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
  return p;
}

function summarize(report: DesignAuditReport) {
  return report.issues
    .filter((i) => i.severity !== 'info' && i.severity !== 'minor')
    .slice(0, 25)
    .map((i) => ({ severity: i.severity, rule: i.rule, message: i.message }));
}

async function qaLoop(
  file: string,
  opts: { root: string; contrastLevel: 'AA' | 'AAA'; maxIterations: number; themes?: Array<'light' | 'dark'>; title: string; ignoreRules?: string[] }
): Promise<{ qa: QaSummary; report: DesignAuditReport }> {
  const shotsDir = path.join(opts.root, 'screens');
  const prefix = `${path.basename(file, '.html')}-`;
  const filterReport = (r: DesignAuditReport) => {
    if (!opts.ignoreRules?.length) return r;
    r.issues = r.issues.filter((i) => !opts.ignoreRules!.includes(i.rule));
    // Score and verdict must reflect only the rules that apply to this deliverable type.
    const { score, scores } = scoreIssues(r.issues);
    r.score = score;
    r.scores = scores;
    r.passed = !r.issues.some((i) => i.severity === 'critical' || (i.severity === 'serious' && i.category !== 'technical')) && score >= 85;
    return r;
  };
  let report = filterReport(await auditDesign(file, { contrastLevel: opts.contrastLevel, screenshotsDir: shotsDir, screenshotPrefix: prefix, themes: opts.themes }));
  const initialScore = report.score;
  const fixesApplied: string[] = [];
  let manual: string[] = [];
  for (let i = 0; i < opts.maxIterations && (!report.passed || report.score < 96); i++) {
    const rem = buildRemediation(report);
    manual = rem.manual;
    if (!rem.css.trim() && rem.htmlActions.size === 0) break;
    const html = fs.readFileSync(file, 'utf8');
    const priorCss = html.match(/<style id="di-qa-fixes">\n\/\*[^*]*\*\/\n([\s\S]*?)\n<\/style>/)?.[1] ?? '';
    const next = applyRemediationToHtml(html, { css: [priorCss, rem.css].filter(Boolean).join('\n'), htmlActions: rem.htmlActions }, opts.title);
    if (next === html) break;
    fs.writeFileSync(file, next, 'utf8');
    fixesApplied.push(...rem.applied);
    report = filterReport(await auditDesign(file, { contrastLevel: opts.contrastLevel, screenshotsDir: shotsDir, screenshotPrefix: prefix, themes: opts.themes }));
  }
  const final = buildRemediation(report);
  return {
    report,
    qa: {
      file: rel(opts.root, file),
      initialScore,
      finalScore: report.score,
      passed: report.passed,
      scores: report.scores,
      fixesApplied: [...new Set(fixesApplied)],
      manualFollowUps: [...new Set([...manual, ...final.manual])].slice(0, 12),
      remainingIssues: summarize(report),
      screenshots: report.breakpoints.map((b) => b.screenshot).filter((s): s is string => Boolean(s)).map((s) => rel(opts.root, s)),
    },
  };
}

function applyOverride(c: CreativeConcept, o: ProjectRequest['conceptOverride']): CreativeConcept {
  if (!o) return c;
  const archetype = o.archetypeId ? getArchetype(o.archetypeId) ?? c.archetype : c.archetype;
  return {
    ...c,
    archetype,
    archetypeId: archetype.id,
    title: archetype.name,
    mode: o.mode ?? c.mode,
    fontPairingId: o.fontPairingId ?? (o.archetypeId ? archetype.fontPairings[0] : c.fontPairingId),
    colorInput: o.seedHex ? { ...c.colorInput, seedHex: o.seedHex, hue: undefined, chroma: undefined } : c.colorInput,
  };
}

export async function runDesignProject(config: DIConfig, store: KnowledgeStore | undefined, req: ProjectRequest): Promise<ProjectResult> {
  const started = Date.now();
  const progress = req.onProgress ?? (() => undefined);
  const taskId = `di-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex')}`;
  const root = req.outputDir ?? path.join(config.outputDir, taskId);
  fs.mkdirSync(path.join(root, 'assets'), { recursive: true });
  const warnings: string[] = [];
  const llmSteps: string[] = [];
  const brain = req.brain;

  // 1. Understand
  progress('Understanding the brief');
  let spec = analyzeBrief(req.brief, { ...(req.brandName ? { brandName: req.brandName } : {}), ...(req.deliverables?.length ? { deliverables: req.deliverables } : {}) });
  const knowledge = store ? searchKnowledge(store, `${spec.industry} ${spec.tone.join(' ')} ${spec.deliverables.join(' ')}`, { limit: 6, domains: req.includePrivateContext ? undefined : ['global', 'technical'] }) : [];
  const context = knowledge.map((k) => `- ${k.entry.title}: ${k.entry.summary}`).join('\n');
  if (brain) {
    try {
      const refined = await brain.refineSpec(spec, context);
      if (refined) {
        const keepDeliverables = req.deliverables?.length ? spec.deliverables : undefined;
        spec = { ...spec, ...refined, raw: spec.raw, ...(keepDeliverables ? { deliverables: keepDeliverables } : {}), ...(req.brandName ? { brandName: req.brandName } : {}) };
        llmSteps.push('Brief refined by LLM');
      }
    } catch (err) {
      warnings.push(`LLM brief refinement skipped: ${(err as Error).message}`);
    }
  }

  // 1b. Skills: the router picks the skills that fit this brief. They guide the creative brain and are returned to
  // the calling agent; the user's own instructions always outrank them (see PRECEDENCE in skills/router.ts).
  let skillPlan: ReturnType<NonNullable<ProjectRequest['planSkills']>> | undefined;
  if (req.planSkills) {
    try {
      progress('Choosing skills');
      skillPlan = req.planSkills({ task: spec.raw, deliverables: spec.deliverables, constraints: spec.constraints });
    } catch (err) {
      warnings.push(`Skill routing skipped: ${(err as Error).message}`);
    }
  }
  const skillGuidance = skillPlan?.guidance ?? '';

  // 2. Direction
  progress('Developing creative directions');
  const prefs = effectivePreferences(config);
  const concepts = generateConcepts(spec, prefs);
  let chosenIndex = Math.min(Math.max(req.conceptIndex ?? 0, 0), concepts.length - 1);
  let directionRationale: string[] = [];
  if (brain && req.conceptIndex === undefined && !req.conceptOverride) {
    try {
      const art = await brain.artDirect(spec, concepts, [context, skillGuidance].filter(Boolean).join('\n\n'));
      if (art && art.chosenIndex >= 0 && art.chosenIndex < concepts.length) {
        chosenIndex = art.chosenIndex;
        directionRationale = art.rationale;
        llmSteps.push(`Art direction chose concept ${concepts[chosenIndex].id}`);
      }
    } catch (err) {
      warnings.push(`LLM art direction skipped: ${(err as Error).message}`);
    }
  }
  const chosen = applyOverride(concepts[chosenIndex], req.conceptOverride);
  if (directionRationale.length) chosen.rationale = [...directionRationale, ...chosen.rationale];

  // 3. System
  progress('Building the design system');
  const bundle: DesignSystemBundle = buildDesignSystem(spec.brandName, chosen, { motion: req.motion ?? 'auto' });
  // Hero visual: explicit request > brief keywords (3D/WebGL/shader) > archetype + industry plan.
  const briefVisual = /\b(3d|3-d|three\.?js|webgl|immersive|spatial)\b/i.test(spec.raw) ? '3d' : /\b(shaders?|gradient mesh|animated (background|gradient)|generative background)\b/i.test(spec.raw) ? 'shader' : 'auto';
  bundle.visual = planHeroVisual(bundle, spec.industry, req.heroVisual ?? briefVisual);
  let threeVendor: string | undefined;
  if (bundle.visual.kind === 'scene') {
    try {
      threeVendor = await ensureThreeBundle(config.rootDir);
    } catch (err) {
      // Never ship an empty hero: fall back to a live shader (or the static plan) when three.js can't be bundled.
      warnings.push(`3D scene unavailable (${(err as Error).message}); using a shader hero instead.`);
      bundle.visual = planHeroVisual(bundle, spec.industry, req.heroVisual === '3d' || briefVisual === '3d' ? 'shader' : 'auto');
      if (bundle.visual.kind === 'scene') bundle.visual = { kind: 'art' };
    }
  }
  const conceptSystems = concepts.map((c, i) => (i === chosenIndex ? bundle : buildDesignSystem(spec.brandName, c)));
  if (!bundle.colors.allContrastPass) warnings.push('Some color pairs could not reach the contrast target; see tokens.');
  const cvdWarnings = bundle.colors.cvd.filter((c) => !c.distinguishable).map((c) => `${c.labels.join('/')} close under ${c.worstType} (ΔE ${c.worstDeltaE}) — pair color with icons/labels`);

  // 4. Content
  progress('Writing content');
  let content: PageContent = generateContent(spec, chosen.archetype);
  if (brain) {
    try {
      const copy = await brain.writeCopy(spec, chosen, content, skillGuidance || undefined);
      if (copy) {
        content = mergeContent(content, copy);
        llmSteps.push('Copy written by LLM');
      }
    } catch (err) {
      warnings.push(`LLM copywriting skipped: ${(err as Error).message}`);
    }
  }
  if (req.content) {
    content = mergeContent(content, req.content);
    llmSteps.push('Copy supplied by the calling agent');
  }
  const slop = auditAntiSlop(JSON.stringify(content));
  if (!slop.clean) {
    warnings.push(...slop.findings.map((f) => `Copy check: ${f}`));
  }

  // 5. Shared assets
  const markOptions = marksForArchetype(chosen.archetypeId);
  const initials = initialsOf(spec.brandName);
  const assets: BrandAssets = buildBrandAssets(bundle, spec.brandName, markOptions[0].kind, initials);
  write(path.join(root, 'assets', 'tokens.css'), systemVariablesCss(bundle));
  write(path.join(root, 'assets', 'styles.css'), [baseCss(bundle), motionCss(bundle.motion), SHADER_CSS, SCENE_CSS].join('\n'));
  write(path.join(root, 'assets', 'app.js'), MOTION_RUNTIME_JS);
  write(path.join(root, 'assets', 'logo-mark.svg'), assets.markSvg);
  const tokenPkg = writeTokenPackage(bundle, root);

  const deliverables: DeliverableRecord[] = [];
  deliverables.push({ kind: 'design-tokens', title: 'Design tokens (DTCG, CSS, SCSS, Tailwind, SwiftUI, Android, Compose)', files: tokenPkg.files.map((f) => rel(root, f)), previews: [], notes: ['W3C DTCG 2025.10 JSON plus platform exports; light and dark themes.'] });

  const render = req.render ?? browserAvailable();
  if (!render) warnings.push('No Chromium-based browser found: deliverables were generated but not rendered, audited or exported.');
  const maxIt = req.maxFixIterations ?? 2;
  const kinds = new Set<DeliverableKind>(spec.deliverables);

  const pages: Array<{ kind: DeliverableKind; title: string; file: string; themes?: Array<'light' | 'dark'>; ignore?: string[] }> = [];
  const pdfJobs: Array<{ kind: DeliverableKind; title: string; html: string; pdf: string; preview?: { w: number; h: number } }> = [];

  progress('Composing deliverables');
  if (kinds.has('landing-page')) pages.push({ kind: 'landing-page', title: 'Landing page', file: write(path.join(root, 'index.html'), renderLanding(bundle, content, assets.markSvg)) });
  if (kinds.has('portfolio')) pages.push({ kind: 'portfolio', title: 'Portfolio site', file: write(path.join(root, 'portfolio.html'), renderPortfolio(bundle, content, assets.markSvg)) });
  if (kinds.has('ecommerce')) pages.push({ kind: 'ecommerce', title: 'Product page', file: write(path.join(root, 'product.html'), renderProductPage(bundle, content, assets.markSvg)) });
  if (kinds.has('dashboard')) pages.push({ kind: 'dashboard', title: 'Web app dashboard', file: write(path.join(root, 'dashboard.html'), renderDashboard(bundle, content, assets.markSvg)), themes: [bundle.mode === 'light' ? 'dark' : 'light'] });
  if (kinds.has('design-system') || kinds.has('brand-identity')) pages.push({ kind: 'design-system', title: 'Living style guide', file: write(path.join(root, 'styleguide.html'), renderStyleguide(bundle, content, assets.markSvg)) });
  if (kinds.has('mobile-app')) {
    for (const s of renderAppScreens(bundle, content, assets.markSvg)) pages.push({ kind: 'mobile-app', title: `App screen: ${s.name}`, file: write(path.join(root, `app-${s.name}.html`), s.html) });
  }
  if (kinds.has('email')) pages.push({ kind: 'email', title: 'Email template', file: write(path.join(root, 'email', 'email.html'), renderEmail(bundle, content, assets)), ignore: ['landmark-main', 'single-h1', 'skip-link', 'target-size-enhanced', 'form-label-visible'] });

  if (kinds.has('brand-identity')) {
    const logoDir = path.join(root, 'brand', 'logo');
    const files: string[] = [];
    for (const m of markOptions) {
      files.push(write(path.join(logoDir, 'concepts', `mark-${m.kind}.svg`), m.svg(assets.colors, { initials, fontFamily: `${bundle.type.pairing.display.family}, sans-serif`, fontWeight: bundle.type.pairing.headingWeight })));
    }
    files.push(write(path.join(logoDir, 'mark-color.svg'), assets.markSvg));
    files.push(write(path.join(logoDir, 'mark-mono.svg'), assets.monoSvg));
    files.push(write(path.join(logoDir, 'mark-reversed.svg'), assets.reversedSvg));
    files.push(write(path.join(logoDir, 'lockup-horizontal.svg'), assets.lockupHorizontal));
    files.push(write(path.join(logoDir, 'lockup-stacked.svg'), assets.lockupStacked));
    const sheet = write(path.join(root, 'brand', 'logo-concepts.html'), relocate(logoConceptSheet(bundle, spec.brandName, markOptions.map((m) => ({ name: m.name, idea: m.idea, svg: m.svg(assets.colors, { initials, fontFamily: `${bundle.type.pairing.display.family}, sans-serif`, fontWeight: bundle.type.pairing.headingWeight }) })))));
    deliverables.push({ kind: 'brand-identity', title: 'Logo system', files: [...files, sheet].map((f) => rel(root, f)), previews: [], notes: [`Primary mark: ${MARKS[assets.markKind].name} — ${MARKS[assets.markKind].idea}`, 'Geometric marks are pure vector paths. Wordmark text uses the display typeface: outline it in a vector editor before trademark filing.'] });
    pdfJobs.push({ kind: 'brand-identity', title: 'Brand guidelines', html: write(path.join(root, 'brand', 'guidelines.html'), relocate(renderBrandGuidelines(bundle, content, assets))), pdf: path.join(root, 'brand', 'guidelines.pdf'), preview: { w: 1123, h: 794 } });
    kinds.add('business-card');
  }
  if (kinds.has('business-card')) pdfJobs.push({ kind: 'business-card', title: 'Business card (85×55 mm + 3 mm bleed)', html: write(path.join(root, 'brand', 'business-card.html'), relocate(renderBusinessCard(bundle, content, assets))), pdf: path.join(root, 'brand', 'business-card.pdf'), preview: { w: 344, h: 231 } });
  if (kinds.has('poster')) pdfJobs.push({ kind: 'poster', title: 'Poster (A3)', html: write(path.join(root, 'print', 'poster.html'), relocate(renderPoster(bundle, content, assets))), pdf: path.join(root, 'print', 'poster.pdf'), preview: { w: 1123, h: 1587 } });
  if (kinds.has('presentation')) pdfJobs.push({ kind: 'presentation', title: 'Presentation deck (16:9)', html: write(path.join(root, 'deck', 'deck.html'), relocate(renderDeck(bundle, content, assets))), pdf: path.join(root, 'deck', 'deck.pdf'), preview: { w: 1920, h: 1080 } });

  // Live visuals: ship only the runtimes the composed pages actually use.
  const pageHtml = pages.map((p) => fs.readFileSync(p.file, 'utf8')).join('\n');
  if (pageHtml.includes('data-shader=')) write(path.join(root, 'assets', 'shader-bg.js'), shaderRuntimeJs());
  if (pageHtml.includes('data-scene3d') && bundle.visual?.scene && threeVendor) {
    fs.mkdirSync(path.join(root, 'assets', 'vendor'), { recursive: true });
    fs.copyFileSync(threeVendor, path.join(root, 'assets', 'vendor', 'three-di.min.js'));
    const s0 = content.stats[0];
    write(path.join(root, 'assets', 'scene3d.js'), sceneScriptJs(bundle.visual.scene, scenePalette(bundle), { brand: content.brand, kpiLabel: s0?.label ?? 'This month', kpiValue: s0?.value ?? '', rows: content.features.slice(0, 3).map((f) => f.title) }));
  }

  // 6. Render, audit, remediate, export
  const qaReports: Array<{ page: (typeof pages)[number]; report?: DesignAuditReport; qa?: QaSummary }> = pages.map((p) => ({ page: p }));
  let critiqueOut: ProjectResult['critique'];
  let previewFile: string | undefined;
  if (render) {
    await withBrowser(async () => {
      for (const entry of qaReports) {
        progress(`Rendering & auditing ${entry.page.title}`);
        try {
          const { qa, report } = await qaLoop(entry.page.file, { root, contrastLevel: spec.contrastLevel, maxIterations: maxIt, themes: entry.page.themes, title: `${spec.brandName}`, ignoreRules: entry.page.ignore });
          entry.qa = qa;
          entry.report = report;
        } catch (err) {
          warnings.push(`QA failed for ${entry.page.title}: ${(err as Error).message}`);
        }
      }

      // Optional AI vision critique on the primary page; a patch survives only if QA does not regress.
      const primary = qaReports.find((e) => e.report && ['landing-page', 'portfolio', 'ecommerce', 'dashboard'].includes(e.page.kind)) ?? qaReports.find((e) => e.report);
      if (brain && req.critique && primary?.report) {
        progress('AI vision critique');
        try {
          const review = await captureForReview(primary.page.file, path.join(root, 'screens'), `${path.basename(primary.page.file, '.html')}-`);
          const crit = await brain.critique({ brief: spec.raw, conceptTitle: chosen.title, screenshots: review.shots, classNames: review.classNames, guidance: skillGuidance || undefined });
          if (crit) {
            llmSteps.push('Vision critique by LLM');
            const applied: string[] = [];
            const rejected: string[] = [];
            const safePatches = crit.cssPatches.filter((p) => /^[\w\s.#:>()\-,[\]="'*+~^$|]+$/.test(p.selector) && !/[{}<]|url\(|expression|@import/i.test(p.declarations)).slice(0, 8);
            if (safePatches.length) {
              const before = fs.readFileSync(primary.page.file, 'utf8');
              const patchCss = safePatches.map((p) => `${p.selector}{${p.declarations}}`).join('\n');
              const patched = before.replace('</head>', `<style id="di-critique">\n/* AI vision critique patches */\n${patchCss}\n</style>\n</head>`);
              fs.writeFileSync(primary.page.file, patched, 'utf8');
              const after = await auditDesign(primary.page.file, { contrastLevel: spec.contrastLevel, screenshotsDir: path.join(root, 'screens'), screenshotPrefix: `${path.basename(primary.page.file, '.html')}-` });
              if (after.score >= primary.report.score && (after.passed || !primary.report.passed)) {
                applied.push(...safePatches.map((p) => `${p.selector} — ${p.reason}`));
                primary.report = after;
                if (primary.qa) {
                  primary.qa.finalScore = after.score;
                  primary.qa.passed = after.passed;
                  primary.qa.remainingIssues = summarize(after);
                }
              } else {
                fs.writeFileSync(primary.page.file, before, 'utf8');
                await auditDesign(primary.page.file, { contrastLevel: spec.contrastLevel, screenshotsDir: path.join(root, 'screens'), screenshotPrefix: `${path.basename(primary.page.file, '.html')}-` });
                rejected.push(...safePatches.map((p) => `${p.selector} — reverted (QA score ${after.score} < ${primary.report!.score})`));
              }
            }
            critiqueOut = { ...crit, appliedPatches: applied, rejectedPatches: rejected };
          }
        } catch (err) {
          warnings.push(`Vision critique skipped: ${(err as Error).message}`);
        }
      }

      if (primary) {
        try {
          const previewPath = path.join(root, 'screens', `${path.basename(primary.page.file, '.html')}-preview.jpg`);
          await exportPngs([{ source: primary.page.file, out: previewPath, width: 1440, height: 900, format: 'jpeg' }]);
          previewFile = previewPath;
        } catch {
          // preview is a convenience for agents; never fail the run on it
        }
      }

      for (const job of pdfJobs) {
        progress(`Exporting ${job.title}`);
        try {
          await exportPdf(job.html, job.pdf);
          const previews: string[] = [];
          if (job.preview) {
            const png = job.pdf.replace(/\.pdf$/, '-preview.png');
            await exportPngs([{ source: job.html, out: png, width: job.preview.w, height: job.preview.h, scale: job.preview.w > 1500 ? 0.5 : job.preview.w < 600 ? 2 : 0.75, media: 'print' }]);
            previews.push(rel(root, png));
          }
          deliverables.push({ kind: job.kind, title: job.title, files: [rel(root, job.html), rel(root, job.pdf)], previews, notes: job.kind === 'business-card' || job.kind === 'poster' ? ['PDF is RGB with bleed in the page size; ask your printer for CMYK conversion and proof.'] : [] });
        } catch (err) {
          warnings.push(`PDF export failed for ${job.title}: ${(err as Error).message}`);
        }
      }

      if (kinds.has('brand-identity')) {
        progress('Exporting favicon & app icons');
        try {
          const icons = await exportFaviconSet(path.join(root, 'assets', 'logo-mark.svg'), path.join(root, 'brand', 'icons'), { name: spec.brandName, themeColor: bundle.colors.themes.light.accent, background: '#FFFFFF' });
          deliverables.push({ kind: 'favicon-set', title: 'Favicon & app icons', files: icons.map((f) => rel(root, f)), previews: [rel(root, path.join(root, 'brand', 'icons', 'icon-512.png'))], notes: ['favicon.ico (16/32/48), SVG favicon, Apple touch icon, PWA icons + manifest, <head> snippet.'] });
          const conceptsPng = path.join(root, 'brand', 'logo-concepts.png');
          await exportPngs([{ source: path.join(root, 'brand', 'logo-concepts.html'), out: conceptsPng, width: 1280, height: 800, fullPage: true }]);
          const logo = deliverables.find((d) => d.kind === 'brand-identity' && d.title === 'Logo system');
          if (logo) logo.previews.push(rel(root, conceptsPng));
        } catch (err) {
          warnings.push(`Icon export failed: ${(err as Error).message}`);
        }
      }

      if (kinds.has('social-campaign')) {
        progress('Rendering social set');
        const social = renderSocialSet(bundle, content, assets);
        const dir = path.join(root, 'social');
        const jobs = social.map((s) => ({ source: write(path.join(dir, `${s.name}.html`), relocate(s.html)), out: path.join(dir, `${s.name}.png`), width: s.width, height: s.height }));
        try {
          const pngs = await exportPngs(jobs);
          deliverables.push({ kind: 'social-campaign', title: 'Social media set', files: [...jobs.map((j) => rel(root, j.source)), ...pngs.map((p) => rel(root, p))], previews: pngs.map((p) => rel(root, p)), notes: social.map((s) => `${s.name}: ${s.platform}`) });
        } catch (err) {
          warnings.push(`Social export failed: ${(err as Error).message}`);
        }
      }

      if (kinds.has('motion')) {
        // Motion graphics: deterministic CSS timelines rendered frame-by-frame to verified H.264 MP4.
        const dir = path.join(root, 'motion');
        const wanted: MotionTemplate[] = req.motionTemplates?.length ? req.motionTemplates : MOTION_TEMPLATES.map((m) => m.id);
        for (const id of wanted) {
          const def = MOTION_TEMPLATES.find((m) => m.id === id);
          if (!def) continue;
          progress(`Rendering motion: ${def.name}`);
          const piece = renderMotionTemplate(id, bundle, content, assets);
          const html = write(path.join(dir, `${id}.html`), piece.html);
          try {
            const video = await exportMp4(html, path.join(dir, `${id}.mp4`), { width: piece.width, height: piece.height, durationMs: piece.durationMs, posterPath: path.join(dir, `${id}-poster.jpg`) });
            deliverables.push({
              kind: 'motion',
              title: `Motion: ${def.name}`,
              files: [rel(root, video.path), rel(root, html)],
              previews: video.poster ? [rel(root, video.poster)] : [],
              notes: [`${video.width}×${video.height} H.264 MP4 (${video.codec}), ${video.fps} fps, ${(video.frames / video.fps).toFixed(1)} s, ${(video.bytes / 1024 / 1024).toFixed(1)} MB — ${video.verified.playable ? 'playback verified in the browser' : 'playback NOT verified'}.`, def.description],
            });
          } catch (err) {
            warnings.push(`MP4 export failed for ${def.name}: ${(err as Error).message}`);
            deliverables.push({ kind: 'motion', title: `Motion: ${def.name}`, files: [rel(root, html)], previews: [], notes: ['Live HTML timeline only (this browser could not encode MP4).'] });
          }
        }
        const loaders = write(path.join(dir, 'loaders.html'), renderLoaders(bundle, content));
        const lottie = write(path.join(dir, 'badge.lottie.json'), JSON.stringify(generateMotionArtifacts(bundle.theme.accent).lottieJson, null, 2));
        deliverables.push({ kind: 'motion', title: 'Loading states & Lottie badge', files: [rel(root, loaders), rel(root, lottie)], previews: [], notes: ['Five brand loaders with copy-paste CSS, plus a Lottie badge animation.'] });
      }

      if (kinds.has('generative-art')) {
        progress('Rendering artwork');
        const art = renderArtSet(bundle, spec.brandName);
        const dir = path.join(root, 'art');
        const jobs = art.map((a) => ({ source: write(path.join(dir, `${a.name}.svg`), a.svg), out: path.join(dir, `${a.name}.png`), width: 1600, height: 1200 }));
        try {
          const pngs = await exportPngs(jobs);
          deliverables.push({ kind: 'generative-art', title: 'Generative artwork set', files: [...jobs.map((j) => rel(root, j.source)), ...pngs.map((p) => rel(root, p))], previews: pngs.map((p) => rel(root, p)), notes: ['Seeded and reproducible; SVG masters scale to any print size.'] });
        } catch (err) {
          warnings.push(`Artwork export failed: ${(err as Error).message}`);
        }
      }
    });
  } else {
    for (const job of pdfJobs) deliverables.push({ kind: job.kind, title: job.title, files: [rel(root, job.html)], previews: [], notes: ['Not exported to PDF (no browser available).'] });
  }

  for (const entry of qaReports) {
    deliverables.push({
      kind: entry.page.kind,
      title: entry.page.title,
      files: [rel(root, entry.page.file)],
      previews: entry.qa?.screenshots ?? [],
      notes: entry.qa ? [`QA ${entry.qa.initialScore} → ${entry.qa.finalScore}/100 (${entry.qa.passed ? 'pass' : 'needs attention'})`] : [],
      qa: entry.qa,
    });
  }

  // 7. Manifest, README, review board, learning
  const conceptSummaries = concepts.map((c, i) => ({
    id: c.id,
    title: c.title,
    archetypeId: c.archetypeId,
    score: c.score,
    tagline: c.tagline,
    accent: conceptSystems[i].theme.accent,
    fonts: `${conceptSystems[i].type.pairing.display.family} / ${conceptSystems[i].type.pairing.body.family}`,
    mode: c.mode,
  }));
  const result: ProjectResult = {
    taskId,
    outputDir: root,
    spec,
    concepts: conceptSummaries,
    chosen: { id: chosen.id, title: chosen.title, archetypeId: chosen.archetypeId, rationale: chosen.rationale },
    system: { accent: bundle.theme.accent, fonts: `${bundle.type.pairing.display.family} / ${bundle.type.pairing.body.family}`, mode: bundle.mode, contrastAllPass: bundle.colors.allContrastPass, cvdWarnings },
    deliverables,
    critique: critiqueOut,
    warnings,
    llm: { used: llmSteps.length > 0, label: brain?.label, steps: llmSteps },
    manifestPath: path.join(root, 'manifest.json'),
    reviewBoard: path.join(root, 'review.html'),
    preview: previewFile,
    ...(skillPlan ? { skills: { topics: skillPlan.topics, applied: skillPlan.skills } } : {}),
    durationMs: 0,
  };

  write(result.reviewBoard, renderReviewBoard(bundle, conceptSystems, result, content));
  if (render) {
    try {
      await exportPngs([{ source: result.reviewBoard, out: path.join(root, 'review.png'), width: 1440, height: 900, fullPage: true }]);
    } catch (err) {
      warnings.push(`Review board render failed: ${(err as Error).message}`);
    }
  }

  if (store) {
    const learning = store.upsert({
      id: `project-${taskId}`,
      domain: 'project_specific',
      category: 'production_run',
      title: `${spec.brandName}: ${chosen.title}`,
      summary: `${spec.deliverables.join(', ')} — ${chosen.title} (${bundle.type.pairing.display.family}/${bundle.type.pairing.body.family}, accent ${bundle.theme.accent})`,
      content: JSON.stringify({ brief: spec.raw, industry: spec.industry, tone: spec.tone, concept: chosen.archetypeId, font: chosen.fontPairingId, accentHue: Math.round(hexToOklch(bundle.theme.accent).h), qa: deliverables.filter((d) => d.qa).map((d) => ({ file: d.qa!.file, score: d.qa!.finalScore, passed: d.qa!.passed })) }, null, 2),
      tags: ['production', chosen.archetypeId, spec.industry, ...spec.deliverables],
      source: { type: 'evaluation', ref: taskId, confidence: 'confirmed' },
    });
    result.learningEntryId = learning.id;
  }

  result.durationMs = Date.now() - started;
  const manifest = {
    ...result,
    outputDir: '.',
    manifestPath: 'manifest.json',
    reviewBoard: 'review.html',
    generator: 'DESIGN INTELLIGENCE',
    contentNotice: 'Copy, metrics, testimonials and partner names are sample content generated from the brief. Replace them with real, verified material before publishing.',
    feedback: `Rate this run to teach DI your taste: di feedback ${taskId} <1-5> "what worked / what didn't"`,
    conceptDetails: { [chosen.id]: { archetypeId: chosen.archetypeId, fontPairingId: chosen.fontPairingId, accentHue: Math.round(hexToOklch(bundle.theme.accent).h) } },
  };
  write(result.manifestPath, JSON.stringify(manifest, null, 2));
  write(path.join(root, 'README.md'), projectReadme(result));
  progress('Done');
  return result;
}

function logoConceptSheet(b: DesignSystemBundle, name: string, marks: Array<{ name: string; idea: string; svg: string }>): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(name)} — logo concepts</title><link rel="stylesheet" href="${esc(b.type.fontsUrl)}"><link rel="stylesheet" href="assets/tokens.css"><link rel="stylesheet" href="assets/styles.css">
<style>body{padding:48px}.sheet{display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}.tile{background:var(--color-surface);border:1px solid var(--color-border-subtle);border-radius:var(--radius-lg);padding:28px;display:grid;gap:16px}.tile .art{display:grid;place-items:center;height:180px;background:var(--color-surface-sunken);border-radius:var(--radius-md)}.tile svg{width:110px;height:110px}h1{margin-bottom:32px}</style></head>
<body><main><h1>${esc(name)} — logo concepts</h1><div class="sheet">${marks.map((m, i) => `<section class="tile" aria-labelledby="m${i}"><div class="art">${m.svg}</div><h2 id="m${i}" style="font-size:var(--text-xl)">${i === 0 ? '★ ' : ''}${esc(m.name)}</h2><p class="muted">${esc(m.idea)}</p></section>`).join('')}</div></main></body></html>`;
}

function projectReadme(r: ProjectResult): string {
  const lines = [
    `# ${r.spec.brandName} — DESIGN INTELLIGENCE project \`${r.taskId}\``,
    '',
    `**Brief:** ${r.spec.raw}`,
    '',
    `**Chosen direction:** Concept ${r.chosen.id} — ${r.chosen.title} (${r.system.fonts}, accent ${r.system.accent}, ${r.system.mode} mode)`,
    '',
    '## Deliverables',
    '',
    ...r.deliverables.map((d) => `- **${d.title}** — ${d.files.slice(0, 4).map((f) => `\`${f}\``).join(', ')}${d.files.length > 4 ? ` (+${d.files.length - 4} more)` : ''}${d.qa ? ` — QA ${d.qa.finalScore}/100 ${d.qa.passed ? '✅' : '⚠️'}` : ''}`),
    '',
    '## Concepts explored',
    '',
    ...r.concepts.map((c) => `- Concept ${c.id}: **${c.title}** — score ${c.score} — ${c.fonts}, accent ${c.accent}`),
    ...(r.skills?.applied.length
      ? ['', '## Skills applied', '', 'Your brief always takes precedence; these skills guided craft where they did not conflict with it.', '', ...r.skills.applied.map((s) => `- **${s.name}** (${s.trust === 'di' ? 'DI pack' : s.trust === 'vetted' ? 'vetted pack' : 'local, unreviewed'}) — ${s.topics.join(', ')}. Enforced by: ${s.enforcedBy}.`)]
      : []),
    '',
    '## Quality',
    '',
    ...r.deliverables.filter((d) => d.qa).map((d) => `- \`${d.qa!.file}\`: ${d.qa!.initialScore} → ${d.qa!.finalScore}/100; fixes: ${d.qa!.fixesApplied.length}; follow-ups: ${d.qa!.manualFollowUps.length}`),
    '',
    r.warnings.length ? '## Warnings\n\n' + r.warnings.map((w) => `- ${w}`).join('\n') : '',
    '',
    '> Copy, metrics, testimonials and partner names are sample content generated from the brief. Replace them with real, verified material before publishing.',
    '',
    `Open \`review.html\` for the presentation board. Teach DI your taste: \`di feedback ${r.taskId} 5 "what you liked"\`.`,
  ];
  return lines.join('\n') + '\n';
}
