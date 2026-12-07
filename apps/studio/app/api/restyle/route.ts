/**
 * Instant theme changes: re-render the open design with a new mode, accent, font pairing, fill or corner radius.
 * No model is asked. DI re-plans the tokens for the same direction and renders the same content, so a change in the
 * theme panel lands in well under a second and keeps every word.
 */
import { kindById, fluidKind } from '@/lib/prompt';
import { canCompose, compose, readStyle, replans, restyle, type Content } from '@/lib/compose';
import { gradientPartner, resolveFill } from '@/lib/compose/theme';
import { planDesign } from '@/lib/engine/engine.mjs';
import { scoreDesign } from '@/lib/quality';
import { retheme } from '@/lib/prompt';
import { themeCss } from '@/lib/compose/theme';
import { limiter, overLimit } from '@/lib/rateLimit';

const perMinute = limiter(90, 60_000);

export const runtime = 'nodejs';

interface Body {
  brief: string;
  kind?: string;
  concept?: number;
  brandColor?: string;
  theme?: 'light' | 'dark' | 'auto';
  content?: Content;
  html?: string; // an agent-designed page: its tokens are swapped, its design is kept
  style?: unknown;
}

export async function POST(req: Request) {
  const limited = overLimit(req, perMinute);
  if (limited) return limited;
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const kind = body.kind ?? 'landing';
  if (!body.brief || typeof body.brief !== 'string' || body.brief.length > 8000) return Response.json({ error: 'A brief of up to 8000 characters is required.' }, { status: 400 });
  const agent = !!(body.content as { agent?: unknown } | undefined)?.agent;
  if (agent) {
    if (typeof body.html !== 'string' || body.html.length > 600_000) return Response.json({ error: 'The design is required.' }, { status: 400 });
    const style = { ...readStyle(body.style ?? (body.content as { style?: unknown }).style) };
    if (style.fill === 'auto') delete style.fill;
    if (style.radius === 'auto') delete style.radius;
    const plan0 = planDesign(body.brief, { mode: body.theme === 'light' || body.theme === 'dark' ? body.theme : undefined, brandColor: body.brandColor });
    const index = Math.min(Math.max(body.concept ?? 0, 0), plan0.concepts.length - 1);
    let concept = plan0.concepts[index];
    if (replans(style)) ({ concept } = restyle(body.brief, concept, index, style));
    const html = retheme(body.html, { ...concept, css: `${concept.css}\n${themeCss(concept, style)}` }, fluidKind(kindById(kind)));
    return Response.json({
      html,
      content: { agent: true, ...(Object.keys(style).length ? { style } : {}) },
      quality: scoreDesign(html, kind).score,
      issues: [],
      fill: resolveFill(style.fill, concept.archetypeId),
      accent2: gradientPartner(concept.palette.accent, concept.palette.onAccent, style.accent2),
      style,
      concept: { id: concept.id, title: concept.title, archetype: concept.archetype, tagline: concept.tagline, fonts: concept.fonts, palette: concept.palette, mode: concept.mode, archetypeId: concept.archetypeId, fontPairingId: concept.fontPairingId, accentHue: concept.accentHue },
      css: concept.css,
    });
  }
  if (!canCompose(kind)) return Response.json({ error: 'Theme changes work on composed designs: landing pages, decks, carousels, posts, stories, posters, covers, thumbnails and link previews.' }, { status: 400 });
  if (!body.content || typeof body.content !== 'object') return Response.json({ error: 'The design content is required.' }, { status: 400 });
  if (JSON.stringify(body.content).length > 200_000) return Response.json({ error: 'Design too large.' }, { status: 413 });

  // The client sends the whole theme it wants (so a key set back to Auto really goes); without one, keep the stored theme.
  const style = { ...(body.style !== undefined ? readStyle(body.style) : readStyle((body.content as { style?: unknown }).style)) };
  const base = { ...(body.content as unknown as Record<string, unknown>) };
  delete base.style;
  // "auto" means let DI decide: drop the key rather than store it.
  if (style.fill === 'auto') delete style.fill;
  if (style.radius === 'auto') delete style.radius;
  const plan0 = planDesign(body.brief, { mode: body.theme === 'light' || body.theme === 'dark' ? body.theme : undefined, brandColor: body.brandColor });
  const index = Math.min(Math.max(body.concept ?? 0, 0), plan0.concepts.length - 1);
  let plan = plan0;
  let concept = plan0.concepts[index];
  if (replans(style)) ({ plan, concept } = restyle(body.brief, concept, index, style));
  const out = compose(kind, plan, concept, body.brief, null, base as unknown as Content, Object.keys(style).length ? style : null);
  // compose() falls back to the base content when there is no model reply, so the words are untouched.
  const q = scoreDesign(out.html, kind);
  return Response.json({
    html: out.html,
    content: out.content,
    quality: q.score,
    issues: q.issues.slice(0, 6),
    fill: resolveFill(style.fill, concept.archetypeId),
    accent2: gradientPartner(concept.palette.accent, concept.palette.onAccent, style.accent2),
    style,
    concept: { id: concept.id, title: concept.title, archetype: concept.archetype, tagline: concept.tagline, fonts: concept.fonts, palette: concept.palette, mode: concept.mode, archetypeId: concept.archetypeId, fontPairingId: concept.fontPairingId, accentHue: concept.accentHue },
    css: concept.css,
  });
}
