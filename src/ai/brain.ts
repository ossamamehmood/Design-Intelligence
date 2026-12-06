/**
 * LLM-backed CreativeBrain: strategist (brief refinement), art director (concept choice),
 * copywriter (page content) and critic (vision review of rendered screenshots).
 * Works with any provider resolved in providers.ts. Every output is validated and clamped to
 * DI's vocabularies; anything unusable falls back to the deterministic engine.
 */
import fs from 'node:fs';
import type { DesignSpec, DeliverableKind } from '../design/direction/brief.js';
import { ALL_DELIVERABLES } from '../design/direction/brief.js';
import type { CreativeConcept } from '../design/direction/concepts.js';
import type { PageContent } from '../design/compose/content.js';
import { ICON_NAMES } from '../design/compose/visuals.js';
import { auditAntiSlop, BANNED_AI_PHRASES } from '../evaluation/anti-slop.js';
import type { CreativeBrain, CritiqueResult } from '../pipeline/types.js';
import { LLMClient, type LLMPart } from './llm.js';

const INDUSTRIES = ['fintech', 'ai', 'devtools', 'logistics', 'saas', 'health', 'wellness', 'education', 'ecommerce', 'fashion', 'beauty', 'food', 'hospitality', 'travel', 'real-estate', 'architecture', 'legal', 'nonprofit', 'government', 'gaming', 'sport', 'music', 'media', 'agency', 'web3', 'automotive', 'kids', 'events', 'sustainability', 'craft', 'general'];
const TONES = ['minimal', 'clean', 'bold', 'playful', 'fun', 'luxury', 'premium', 'elegant', 'refined', 'warm', 'friendly', 'approachable', 'technical', 'precise', 'futuristic', 'trustworthy', 'calm', 'serene', 'energetic', 'dynamic', 'editorial', 'storytelling', 'retro', 'vintage', 'brutalist', 'experimental', 'organic', 'crafted', 'artsy', 'avant-garde', 'accessible', 'inclusive', 'data'];

const str = (v: unknown, max: number): string | undefined => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const STUDIO_SYSTEM = `You are the creative lead of a world-class, multidisciplinary design studio (brand, product, editorial, motion).
You write with precision: concrete nouns, real benefits, plain language, no hype. You never invent facts about real companies or people.
You never use these clichés: ${BANNED_AI_PHRASES.join('; ')}.
You answer in strict JSON when asked.`;

/**
 * The same standards DI's rendered audit enforces (skills/di-anti-slop-design, skills/di-motion-design), given to the
 * vision critic so an LLM reviewer and the deterministic QA pull in the same direction.
 */
const DESIGN_DIRECTOR_RULES = `Penalise template/AI tells and say which you see: gradients or glass on many surfaces instead of one focal moment; centred long copy; emoji used as icons; a timid type scale (h1 under ~2.5x body); every section using the same layout; mixed icon styles; generic stock-like decoration; copy a competitor could use unchanged.
Reward authored decisions: one clear first read per screen, a dominant alignment axis broken once on purpose, varied section rhythm, brand-true visuals.
Motion and live visuals are judged by purpose (explain change, direct attention, give feedback), not quantity; text over animated backgrounds is already contrast-guaranteed by a computed scrim, so do not propose lowering it.`;

export class LLMCreativeBrain implements CreativeBrain {
  constructor(private llm: LLMClient) {}

  get label(): string {
    return this.llm.label;
  }

  async refineSpec(spec: DesignSpec, context: string): Promise<Partial<DesignSpec> | undefined> {
    return this.llm.completeJson({
      system: STUDIO_SYSTEM,
      prompt: `Turn this client brief into a structured creative spec.
Brief: """${spec.raw}"""
Current machine-extracted spec: ${JSON.stringify({ brandName: spec.brandName, industry: spec.industry, audience: spec.audience, tone: spec.tone, deliverables: spec.deliverables, mode: spec.mode ?? null, offering: spec.offering })}
Relevant design knowledge:\n${context || '(none)'}
Return JSON: {"brandName": string, "industry": one of ${JSON.stringify(INDUSTRIES)}, "audience": short phrase naming people, "offering": "a/an … (what it is, ≤ 14 words)", "tone": 2-5 of ${JSON.stringify(TONES)}, "deliverables": subset of ${JSON.stringify(ALL_DELIVERABLES)}, "mode": "light" | "dark" | null}.
Keep the brand name exactly as the client wrote it if given. Only include deliverables the client asked for or clearly implied.`,
      validate: (v) => {
        const o = v as Record<string, unknown>;
        if (!o || typeof o !== 'object') return undefined;
        const out: Partial<DesignSpec> = {};
        const name = str(o.brandName, 60);
        if (name && spec.nameGenerated) out.brandName = name;
        const industry = str(o.industry, 30);
        if (industry && INDUSTRIES.includes(industry)) out.industry = industry;
        const audience = str(o.audience, 80);
        if (audience) out.audience = audience;
        const offering = str(o.offering, 120);
        if (offering) out.offering = offering;
        const tone = arr(o.tone).filter((t): t is string => typeof t === 'string' && TONES.includes(t)).slice(0, 5);
        if (tone.length) out.tone = tone;
        const deliverables = arr(o.deliverables).filter((d): d is DeliverableKind => typeof d === 'string' && (ALL_DELIVERABLES as string[]).includes(d));
        if (deliverables.length) out.deliverables = deliverables;
        if (o.mode === 'light' || o.mode === 'dark') out.mode = o.mode;
        return out;
      },
    });
  }

  async artDirect(spec: DesignSpec, concepts: CreativeConcept[], context: string): Promise<{ chosenIndex: number; rationale: string[] } | undefined> {
    const options = concepts.map((c, i) => ({ index: i, id: c.id, name: c.title, summary: c.archetype.summary, personality: c.archetype.tags, layout: c.archetype.layoutSignature, imagery: c.archetype.imagery, mode: c.mode, fonts: c.fontPairingId }));
    return this.llm.completeJson({
      system: STUDIO_SYSTEM,
      prompt: `As art director, choose the strongest direction for this brief and explain why in client language.
Brief: """${spec.raw}"""
Audience: ${spec.audience}. Industry: ${spec.industry}. Tone: ${spec.tone.join(', ')}.
Studio knowledge:\n${context || '(none)'}
Directions: ${JSON.stringify(options)}
Return JSON: {"chosenIndex": number, "rationale": [3 short sentences on fit, differentiation and risk]}.`,
      validate: (v) => {
        const o = v as { chosenIndex?: unknown; rationale?: unknown };
        const idx = Number(o?.chosenIndex);
        if (!Number.isInteger(idx) || idx < 0 || idx >= concepts.length) return undefined;
        const rationale = arr(o.rationale).filter((r): r is string => typeof r === 'string').map((r) => r.slice(0, 240)).slice(0, 4);
        return { chosenIndex: idx, rationale };
      },
    });
  }

  async writeCopy(spec: DesignSpec, concept: CreativeConcept, draft: PageContent, guidance?: string): Promise<Partial<PageContent> | undefined> {
    const shape = {
      tagline: draft.tagline,
      heroEyebrow: draft.heroEyebrow,
      heroHeadline: draft.heroHeadline,
      heroSubhead: draft.heroSubhead,
      primaryCta: draft.primaryCta,
      secondaryCta: draft.secondaryCta,
      navLinks: draft.navLinks,
      featuresHeading: draft.featuresHeading,
      featuresIntro: draft.featuresIntro,
      features: draft.features,
      stats: draft.stats,
      stepsHeading: draft.stepsHeading,
      steps: draft.steps,
      testimonial: { quote: draft.testimonial.quote, role: draft.testimonial.role },
      faqHeading: draft.faqHeading,
      faq: draft.faq,
      ctaHeading: draft.ctaHeading,
      ctaBody: draft.ctaBody,
      records: draft.records,
      ...(draft.pricing.length ? { pricing: draft.pricing } : {}),
    };
    const validate = (v: unknown): Partial<PageContent> | undefined => {
      const o = v as Record<string, unknown>;
      if (!o || typeof o !== 'object' || !str(o.heroHeadline, 120)) return undefined;
      const out: Partial<PageContent> = {};
      for (const k of ['tagline', 'heroEyebrow', 'heroHeadline', 'heroSubhead', 'primaryCta', 'secondaryCta', 'featuresHeading', 'featuresIntro', 'stepsHeading', 'faqHeading', 'ctaHeading', 'ctaBody'] as const) {
        const s = str(o[k], k === 'heroSubhead' || k === 'featuresIntro' || k === 'ctaBody' ? 280 : k.endsWith('Cta') ? 28 : 120);
        if (s) out[k] = s;
      }
      const nav = arr(o.navLinks).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 18)).slice(0, 5);
      if (nav.length >= 3) out.navLinks = nav;
      const features = arr(o.features)
        .map((f) => f as Record<string, unknown>)
        .map((f) => ({ title: str(f?.title, 60) ?? '', body: str(f?.body, 200) ?? '', icon: typeof f?.icon === 'string' && ICON_NAMES.includes(f.icon) ? f.icon : 'spark' }))
        .filter((f) => f.title && f.body)
        .slice(0, 6);
      if (features.length >= 3) out.features = features;
      const stats = arr(o.stats).map((s) => s as Record<string, unknown>).map((s) => ({ value: str(s?.value, 12) ?? '', label: str(s?.label, 60) ?? '' })).filter((s) => s.value && s.label).slice(0, 3);
      if (stats.length === 3) out.stats = stats;
      const steps = arr(o.steps).map((s) => s as Record<string, unknown>).map((s) => ({ title: str(s?.title, 50) ?? '', body: str(s?.body, 180) ?? '' })).filter((s) => s.title && s.body).slice(0, 3);
      if (steps.length === 3) out.steps = steps;
      const t = o.testimonial as Record<string, unknown> | undefined;
      if (t && str(t.quote, 260) && str(t.role, 80)) out.testimonial = { quote: str(t.quote, 260)!, role: str(t.role, 80)!, name: str(t.role, 80)!.split(',')[0] };
      const faq = arr(o.faq).map((f) => f as Record<string, unknown>).map((f) => ({ q: str(f?.q, 120) ?? '', a: str(f?.a, 280) ?? '' })).filter((f) => f.q && f.a).slice(0, 6);
      if (faq.length >= 3) out.faq = faq;
      const rec = o.records as Record<string, unknown> | undefined;
      const items = arr(rec?.items).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 48)).slice(0, 6);
      if (rec && str(rec.label, 24) && items.length === 6) out.records = { label: str(rec.label, 24)!, items };
      if (draft.pricing.length) {
        const tiers = arr(o.pricing)
          .map((p) => p as Record<string, unknown>)
          .map((p, i) => ({ name: str(p?.name, 24) ?? '', price: str(p?.price, 12) ?? '', period: str(p?.period, 16) ?? '', description: str(p?.description, 90) ?? '', features: arr(p?.features).filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 60)).slice(0, 6), cta: str(p?.cta, 22) ?? 'Choose plan', highlighted: i === 1 }))
          .filter((p) => p.name && p.price && p.features.length);
        if (tiers.length === 3) out.pricing = tiers;
      }
      return out;
    };
    const prompt = `Write the website copy for ${spec.brandName}.
Brief: """${spec.raw}"""
Offering: ${spec.offering}. Audience: ${spec.audience}. Industry: ${spec.industry}.
Creative direction: ${concept.title} — ${concept.archetype.summary} Voice: ${concept.archetype.tags.slice(0, 4).join(', ')}.
Rules: headline ≤ 9 words and specific to this offering; subhead ≤ 34 words; feature bodies ≤ 24 words; never make up an offer, discount, free trial, price, rating or customer count the brief does not give (stats describe the product, e.g. setup time or steps, unless the brief gives figures); testimonial attributed by role only (no personal names); records = 6 realistic domain items for an app table (e.g. invoices, shipments, bookings); icons only from ${JSON.stringify(ICON_NAMES)}.
Keep every name, fact, claim and wording the brief states; never contradict or "improve away" an explicit instruction.${guidance ? `\n\n${guidance}` : ''}
Return JSON with exactly these keys and the same structure as this draft (rewrite every string): ${JSON.stringify(shape)}`;
    let result = await this.llm.completeJson({ system: STUDIO_SYSTEM, prompt, validate, maxTokens: 6000 });
    if (result) {
      const slop = auditAntiSlop(JSON.stringify(result));
      if (!slop.clean) {
        const retry = await this.llm.completeJson({ system: STUDIO_SYSTEM, prompt: `${prompt}\n\nYour previous draft used banned or placeholder language (${slop.findings.join('; ')}). Rewrite without it.`, validate, maxTokens: 6000 });
        if (retry && auditAntiSlop(JSON.stringify(retry)).clean) result = retry;
      }
    }
    return result;
  }

  async critique(input: { brief: string; conceptTitle: string; screenshots: Array<{ label: string; path: string }>; classNames: string[]; guidance?: string }): Promise<CritiqueResult | undefined> {
    const images: LLMPart[] = [];
    for (const s of input.screenshots.slice(0, 3)) {
      if (!fs.existsSync(s.path)) continue;
      images.push({ type: 'text', text: `Screenshot: ${s.label}` });
      images.push({ type: 'image', mimeType: s.path.endsWith('.png') ? 'image/png' : 'image/jpeg', data: fs.readFileSync(s.path).toString('base64') });
    }
    if (images.length === 0) return undefined;
    const allowedProps = ['font-size', 'line-height', 'letter-spacing', 'font-weight', 'margin', 'margin-top', 'margin-bottom', 'padding', 'padding-top', 'padding-bottom', 'gap', 'row-gap', 'max-width', 'text-align', 'border-radius', 'grid-template-columns', 'color', 'background', 'background-color'];
    return this.llm.completeJson({
      system: `${STUDIO_SYSTEM}\nYou are now reviewing rendered work as a demanding design director. Judge only what you can see.\n${DESIGN_DIRECTOR_RULES}${input.guidance ? `\n\n${input.guidance}` : ''}`,
      prompt: `Review this rendered design (direction: ${input.conceptTitle}) against the brief: """${input.brief}""".
Score 1-10: hierarchy, typography, color, spacing, alignment, consistency, brandFit, originality, accessibility.
Then propose at most 6 CSS refinements that would clearly improve it. Each patch must target class selectors from this list only: ${JSON.stringify(input.classNames.slice(0, 120))}, and may only set these properties: ${allowedProps.join(', ')}. Colors must use existing variables like var(--color-accent). No !important.
Return JSON: {"scores": {...}, "summary": string, "issues": [{"severity": "high"|"medium"|"low", "area": string, "description": string}], "cssPatches": [{"selector": string, "declarations": "prop: value; prop: value", "reason": string}]}.`,
      images,
      maxTokens: 4000,
      validate: (v) => {
        const o = v as Record<string, unknown>;
        if (!o || typeof o !== 'object') return undefined;
        const scores: Record<string, number> = {};
        for (const [k, val] of Object.entries((o.scores as Record<string, unknown>) ?? {})) if (typeof val === 'number') scores[k] = Math.max(1, Math.min(10, val));
        const issues = arr(o.issues)
          .map((i) => i as Record<string, unknown>)
          .map((i) => ({ severity: (['high', 'medium', 'low'].includes(String(i?.severity)) ? i.severity : 'medium') as 'high' | 'medium' | 'low', area: str(i?.area, 40) ?? 'general', description: str(i?.description, 300) ?? '' }))
          .filter((i) => i.description)
          .slice(0, 10);
        const known = new Set(input.classNames);
        const cssPatches = arr(o.cssPatches)
          .map((p) => p as Record<string, unknown>)
          .map((p) => ({ selector: str(p?.selector, 120) ?? '', declarations: str(p?.declarations, 300) ?? '', reason: str(p?.reason, 200) ?? '' }))
          .filter((p) => {
            const classes = p.selector.match(/\.([A-Za-z0-9_-]+)/g)?.map((c) => c.slice(1)) ?? [];
            if (!classes.length || !classes.every((c) => known.has(c))) return false;
            const props = p.declarations.split(';').map((d) => d.split(':')[0].trim().toLowerCase()).filter(Boolean);
            return props.length > 0 && props.every((pr) => allowedProps.includes(pr)) && !/!important|url\(|expression|[{}<>]/i.test(p.declarations);
          })
          .slice(0, 6);
        return { scores, summary: str(o.summary, 600) ?? '', issues, cssPatches };
      },
    });
  }
}
