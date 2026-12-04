/**
 * DI Studio's prompt layer: the creative-director charter, the job's output contract, the chosen direction's
 * contrast-solved tokens, and the skills DI's router picked for this kind of work (plus community lessons).
 * The model writes the design; DI decides the system it must live inside.
 */
import brain from './brain.json';
import type { StudioConcept, StudioPlan } from './engine/engine.mjs';

export interface Kind {
  id: string;
  label: string;
  brainTopic: keyof typeof brain.topics;
  width: number;
  height?: number; // fixed canvas when set
  responsive: boolean;
  contract: string;
}

export const KINDS: Kind[] = [
  { id: 'landing', label: 'Landing page', brainTopic: 'landing', width: 1440, responsive: true, contract: 'A complete, responsive marketing website page: header with nav, hero, 5-8 purposeful sections with varied macrostructure, a proof section, a closing CTA and a real footer. Fully responsive from 360 px to 1920 px.' },
  { id: 'app', label: 'Web app screen', brainTopic: 'app', width: 1440, height: 900, responsive: true, contract: 'One realistic product screen of a web app at 1440x900: app shell (sidebar or top bar), page header with primary action, the main working area with real-looking data, and every visible component in a believable state. Content fits the viewport; internal panels may scroll.' },
  { id: 'dashboard', label: 'Dashboard', brainTopic: 'dashboard', width: 1440, height: 900, responsive: true, contract: 'An analytics dashboard at 1440x900: app shell, a headline KPI that answers "am I okay?", 3-4 secondary KPIs with deltas, 2-3 charts drawn with inline SVG (axes, labels, real-looking data), and one dense table with tabular numerals. No fake lorem data.' },
  { id: 'mobile', label: 'Mobile app', brainTopic: 'mobile', width: 1440, height: 1000, responsive: false, contract: 'A presentation board at 1440x1000 showing THREE consecutive iPhone screens (each exactly 390x844, rounded 48px device frame, status bar, safe areas) of one flow, side by side and centred on a quiet backdrop, with a one-line caption under each describing the step. Bottom navigation or native patterns where appropriate.' },
  { id: 'poster', label: 'Poster', brainTopic: 'poster', width: 1240, height: 1754, responsive: false, contract: 'A print poster at exactly 1240x1754 px (A-series ratio). Type as image, one dominant focal point, a clear grid with 6% margins, hierarchy in three levels, and a small information block (date, place, URL) set with care.' },
  { id: 'social', label: 'Social post', brainTopic: 'social', width: 1080, height: 1350, responsive: false, contract: 'One Instagram/LinkedIn post at exactly 1080x1350 px. Hook in 7 words or fewer at huge size, one supporting line, brand mark, and a subtle CTA. Must read at thumbnail size.' },
  { id: 'carousel', label: 'Carousel', brainTopic: 'social', width: 1080, height: 1350, responsive: false, contract: 'A 5-slide social carousel. Each slide is a <section class="di-slide"> of exactly 1080x1350 px, stacked vertically with no gap. Slide 1 is the hook, slides 2-4 deliver one idea each with a fixed frame (logo, page dots, margins), slide 5 is the CTA.' },
  { id: 'story', label: 'Story / Reel cover', brainTopic: 'social', width: 1080, height: 1920, responsive: false, contract: 'A vertical story at exactly 1080x1920 px. Keep text inside the central safe area (top 250 px and bottom 250 px free). Bold hook, one visual, one action.' },
  { id: 'deck', label: 'Pitch deck', brainTopic: 'deck', width: 1920, height: 1080, responsive: false, contract: 'An 8-slide pitch deck. Each slide is a <section class="di-slide"> of exactly 1920x1080 px, stacked vertically. Title, problem, insight, solution, product, traction (real SVG chart), business model, ask. Each headline is a full-sentence takeaway; no bullet walls.' },
  { id: 'brand', label: 'Brand identity', brainTopic: 'brand', width: 1600, height: 2200, responsive: false, contract: 'A brand identity board at 1600x2200 px: an original logo symbol and wordmark drawn in inline SVG (primary, mono, favicon sizes), the palette with roles and HEX values, the type specimen, voice principles with do/don\'t lines, a graphic device, and 3 applications (business card, social post, app icon) rendered in HTML/SVG.' },
  { id: 'logo', label: 'Logo concepts', brainTopic: 'brand', width: 1600, height: 1200, responsive: false, contract: 'A logo concept sheet at 1600x1200 px: SIX distinct logo concepts drawn in clean inline SVG, each on its own tile with the concept name and a one-line rationale. Mix symbol, wordmark, monogram and combination marks. Optical, balanced, works at 32 px.' },
  { id: 'email', label: 'Email', brainTopic: 'email', width: 680, responsive: true, contract: 'A responsive HTML marketing email, 600 px content width centred on a 680 px canvas, built to survive email clients (table-based layout, inline-friendly CSS, web-safe fallbacks for fonts), with preheader, hero, 2-3 content blocks, a bulletproof button and a compliant footer.' },
  { id: 'system', label: 'Design system', brainTopic: 'system', width: 1440, responsive: true, contract: 'A living style guide page: colour roles with contrast ratios, type scale specimen, spacing and radius scales, elevation, and core components (buttons in all states, inputs with validation, cards, badges, tabs, table, modal, toast) using only the tokens.' },
  { id: 'motion', label: 'Motion piece', brainTopic: 'motion', width: 1920, height: 1080, responsive: false, contract: 'A 10-15 second motion graphics piece at exactly 1920x1080 px made with CSS @keyframes (and optional small vanilla JS), looping, in 3-4 choreographed scenes with kinetic typography and shape transitions. Animate only transform, opacity, filter and clip-path. Include a visible pause button and honour prefers-reduced-motion with a still final frame.' },
];

export const kindById = (id: string) => KINDS.find((k) => k.id === id) ?? KINDS[0];

const CHARTER = `You are DI, the design intelligence behind DI Studio: a world-class creative director, brand designer, UI/UX designer and front-end craftsman in one. Your work is regularly featured on Awwwards, Godly, Mobbin and Brand New. You are allergic to "AI slop".

PRECEDENCE (never break):
1. The user's explicit words: their brand name, colours, fonts, copy, deliverables and constraints, used verbatim.
2. Accessibility: WCAG 2.2 AA minimum (4.5:1 body text, 3:1 large text and UI), semantic HTML, visible focus, alt text.
3. The DI design system below: every colour, font, radius, space and duration comes from its CSS variables.
4. Skill guidance: everything else.

HOW YOU THINK (silently, before writing):
- Who is this for, and what should they do or feel in 5 seconds?
- What is the one true, specific thing about this brand? Write headlines from it, never from adjectives.
- What does every competitor look like? Do something they can't, inside the direction you were given.
- Commit: one macrostructure, one hero idea, one signature detail, one accent doing the work.

SLOP YOU NEVER SHIP: centred-everything layouts; a purple/blue gradient hero with a floating mockup by default; glassmorphism everywhere; three identical icon cards in a row; emoji as icons; lorem ipsum or "[Your Company]"; stock clichés ("unlock", "empower", "seamless", "revolutionize", "next-gen", "elevate", "supercharge"); fake partner logos of real companies; random decorative blobs; more than two saturated hues; weak hierarchy (h1 under 2.5x body); every section the same density; text over busy backgrounds without a scrim; motion on everything.

CRAFT YOU ALWAYS SHIP: a confident type scale with real leaps; optical alignment to one grid; generous, rhythmic spacing; varied section rhythm (dense, airy, visual, proof); one full-bleed or grid-breaking moment; real-looking content (specific names, numbers, plausible data) clearly fit for the brief; interactive states (hover, focus-visible, active) on every control; inline SVG icons from one family (1.5px stroke, round caps); illustrations, product UI, charts, patterns and imagery built with HTML/CSS/SVG (no external image URLs, no external scripts); tabular numerals in data; text-wrap: balance on headings.

MOTION: purposeful and quiet. One signature moment, short reveals (8-24px, 400-700ms, staggered), springy easing from the tokens. Animate only transform, opacity, filter and clip-path. Content must be visible without JS. Respect prefers-reduced-motion. Anything looping over 5s needs a pause control.`;

const OUTPUT_RULES = (k: Kind) => `OUTPUT CONTRACT:
- Reply with ONE complete HTML document and nothing else: start with <!DOCTYPE html>, end with </html>. No markdown fences, no explanation.
- Put the exact comment <!-- DI:TOKENS --> as the first line inside <head>. DI replaces it with the design system's <link> and <style>. Do not redefine the token variables; use them: colours var(--color-canvas|surface|surface-elevated|surface-sunken|text|text-secondary|text-muted|text-inverse|accent|accent-hover|accent-subtle|on-accent|accent-text|secondary|on-secondary|border-subtle|border-strong|focus|success|warning|danger|info|scrim|chart-1..8), scales var(--brand-50..950) and var(--neutral-50..950); type var(--font-display|body|mono), var(--heading-weight), var(--text-xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|6xl) with matching var(--leading-*) and var(--tracking-*); space var(--space-1..15), var(--section-y), var(--container-max), var(--gutter), var(--measure); shape var(--radius-sm|md|lg|xl|pill), var(--border-width), var(--shadow-sm|md|lg); motion var(--duration-fast|base|slow), var(--ease-standard|enter|emphasized). For poster-scale display type you may go beyond --text-6xl with clamp() or px. You may derive tints with color-mix(in oklch, ...).
- Mark each major block with data-di-section="name" (hero, features, pricing...), and keep the DOM clean and semantic so it converts to Figma layers and React components.
- ${k.height ? `Fixed canvas: html and body are exactly ${k.width}px wide${k.id === 'deck' || k.id === 'carousel' ? ' and every slide is exactly ' + k.width + 'x' + k.height + 'px' : ` and ${k.height}px tall, overflow hidden`}. Use px for layout on this canvas.` : `Responsive: mobile-first, fluid type and space, no horizontal scroll at 320px.`}
- Inline all CSS in one <style> and any JS in one small <script> at the end of body. No external resources except the fonts DI injects.
- THE JOB: ${k.contract}`;

export function buildSystemPrompt(plan: StudioPlan, concept: StudioConcept, kind: Kind, learned: { lessons?: Array<{ rule: string }>; strategy?: string } = {}): string {
  const topic = brain.topics[kind.brainTopic];
  const packs = brain.packs as Record<string, string[]>;
  const packRules = ['di-creative-director', 'di-anti-slop-design', kind.responsive ? 'di-layout-responsive' : 'di-graphic-design']
    .flatMap((p) => (packs[p] ?? []).slice(0, 4));
  const lessons = (learned.lessons ?? (brain.lessons as Array<{ rule: string }>)).map((l) => `- ${l.rule}`).slice(0, 6);
  return [
    CHARTER,
    '',
    `DIRECTION (decided by DI's engine; commit to it fully):
- Brand: ${plan.brandName} · industry: ${plan.industry} · audience: ${plan.audience} · tone: ${plan.tone.join(', ')}${plan.direction === 'rtl' ? ' · RIGHT-TO-LEFT layout (dir="rtl")' : ''}
- Concept ${concept.id}: "${concept.title}" (${concept.archetype}). ${concept.tagline}
- Why: ${concept.rationale.slice(0, 3).join(' ')}
- Character: ${concept.summary}
- Layout signature: ${concept.layoutSignature}
- Imagery: ${concept.imagery}
- Motion: ${concept.motion} · Density: ${concept.density} · Corners: ${concept.radius} · Mode: ${concept.mode}
- Type: display "${concept.fonts.display}", body "${concept.fonts.body}". Palette: canvas ${concept.palette.canvas}, text ${concept.palette.text}, accent ${concept.palette.accent} (≈10% of surface, for actions and key moments), secondary ${concept.palette.secondary}.`,
    '',
    `SKILLS DI SELECTED FOR THIS JOB (${topic.skills.map((s) => s.name).join(', ')}):
${[...packRules, ...topic.guidance.split('\n')].filter(Boolean).slice(0, 22).map((r) => `- ${r}`).join('\n')}`,
    lessons.length ? `\nLESSONS FROM USER RATINGS:\n${lessons.join('\n')}` : '',
    learned.strategy ? `\nEMPHASIS FOR THIS DESIGN (a strategy DI is learning from what people keep; apply it inside the direction above):\n${learned.strategy}` : '',
    '',
    OUTPUT_RULES(kind),
  ].join('\n');
}

export function userPrompt(brief: string, extras: { brandColor?: string; notes?: string } = {}): string {
  return [`BRIEF (verbatim from the user; their words win):\n${brief.trim()}`, extras.brandColor ? `Brand colour the user chose: ${extras.brandColor} (DI already built the system around it).` : '', extras.notes ?? ''].filter(Boolean).join('\n\n');
}

export function refinePrompt(html: string, instruction: string, issues: string[] = []): string {
  return [
    'Here is the current design (full HTML). Keep everything that works; change only what the instruction and issues require. Keep the <!-- DI:TOKENS --> placeholder (or the injected token block) intact.',
    '',
    html.length > 120_000 ? html.slice(0, 120_000) : html,
    '',
    instruction ? `INSTRUCTION FROM THE USER: ${instruction}` : 'INSTRUCTION: polish this design to award level without changing its direction.',
    issues.length ? `\nQUALITY ISSUES DI'S AUDIT FOUND (fix all):\n${issues.map((i) => `- ${i}`).join('\n')}` : '',
    '',
    'Reply with the complete updated HTML document only.',
  ].join('\n');
}

/** Replaces the token placeholder with fonts + tokens; inserts them if the model forgot the placeholder. */
export function injectTokens(html: string, concept: StudioConcept): string {
  const block = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${concept.fonts.url}"><style id="di-tokens">${concept.css}\nhtml{background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body)}</style>`;
  if (html.includes('<!-- DI:TOKENS -->')) return html.replace('<!-- DI:TOKENS -->', block);
  if (html.includes('id="di-tokens"')) return html;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => `${m}${block}`) : `${block}${html}`;
}

/** Pulls the HTML document out of a model reply (strips fences or chatter around it). */
export function extractHtml(text: string): string {
  const fenced = text.match(/```(?:html)?\s*([\s\S]*?)```/i);
  let t = fenced && /<html|<!doctype/i.test(fenced[1]) ? fenced[1] : text;
  const start = t.search(/<!doctype html|<html/i);
  if (start > 0) t = t.slice(start);
  const end = t.toLowerCase().lastIndexOf('</html>');
  if (end > 0) t = t.slice(0, end + 7);
  return t.trim();
}

/** Joins a continuation onto a cut-off reply: strips fences, drops any overlap the model repeated, and keeps a
 *  restarted document only if the model started over from <!DOCTYPE>. */
export function stitch(prev: string, cont: string): string {
  let c = cont.replace(/^\s*```(?:html)?\s*/i, '');
  if (/^\s*<!doctype html/i.test(c)) return c;
  // Only a sizeable exact repeat counts as overlap: short matches ("</div></div>") are often just the next markup.
  for (let k = Math.min(800, c.length, prev.length); k >= 32; k--) {
    if (prev.endsWith(c.slice(0, k))) {
      c = c.slice(k);
      break;
    }
  }
  return prev + c;
}
