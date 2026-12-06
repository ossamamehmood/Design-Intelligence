/**
 * Select and regenerate: the user clicks one part of a finished design (a heading, a card, a whole section, a
 * photo) and says what should change. Only that element goes to the models, with the page's own CSS as context, so
 * a free model answers in seconds instead of rewriting the whole page, and everything around it stays exactly as it
 * was. The client splices the answer back in (lib/client/region.ts).
 */
import type { StudioConcept, StudioPlan } from './engine/engine.mjs';
import { photoUrl } from './compose/kit';

export const MAX_ELEMENT = 40_000;
export const MAX_CSS = 16_000;

/** The page's own styles a fragment has to fit into: every <style> block except DI's tokens, trimmed. */
export function pageCss(html: string, max = MAX_CSS): string {
  const blocks = [...html.matchAll(/<style(?![^>]*\bid="di-(?:tokens|photo)")[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1].trim());
  const css = blocks.join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
  return css.length > max ? `${css.slice(0, max)} …` : css;
}

/** Custom properties the page can use (DI's tokens and the design's own). */
export function tokenNames(css: string, max = 60): string[] {
  return [...new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/gi)].map((m) => m[1]))].slice(0, max);
}

export function regionSystem(plan: StudioPlan, concept: StudioConcept, tokens: string[]): string {
  return [
    `You are the senior designer who made this page for ${plan.brandName} (${plan.industry}). Direction: "${concept.title}" (${concept.archetype}). Type: display "${concept.fonts.display}", body "${concept.fonts.body}".`,
    'You are now editing ONE element of the finished page. The rest of the page stays exactly as it is.',
    '',
    'RULES:',
    "- Reply with only the new HTML for that element: one root element that replaces it in place. No <html>, <head>, <body>, no markdown, no explanation.",
    '- Keep it on-brand with the page: reuse the class names, CSS variables and patterns in the page CSS below. New styles go in a <style> tag at the start of your element, scoped to a class unique to it (prefix di-r-).',
    `- Colours, fonts and spacing come from the CSS variables (${tokens.slice(0, 30).join(', ') || 'var(--color-*), var(--font-*)'}). No new font families.`,
    '- Keep ids, anchors, aria attributes and data-di-* attributes the element already has unless the change needs them gone.',
    '- Photos: <img data-di-photo="subject, setting, light, mood" alt="..." width="W" height="H">. Keep the description of a photo that should stay; write a new description to get a new photo. No other external image URLs, no external scripts. An image whose src is di-asset:N is the user\'s own picture: keep that src exactly.',
    '- Write every visible word in the HTML (no CSS content text). Specific, true copy: no lorem ipsum, no placeholder brackets, no offer, discount, price, date, opening hours, contact detail, statistic or testimonial the brief does not give.',
    '- It must fit where it sits: same width behaviour, no horizontal overflow, readable contrast, works from 360 px wide up.',
  ].join('\n');
}

export function regionPrompt(o: { brief: string; element: string; css: string; outline?: string; instruction: string }): string {
  return [
    `THE BRIEF THE PAGE WAS MADE FOR: ${o.brief.slice(0, 1500)}`,
    o.outline ? `\nWHAT ELSE IS ON THE PAGE (for context, do not repeat it): ${o.outline.slice(0, 1200)}` : '',
    `\nPAGE CSS:\n${o.css || '(inline styles only)'}`,
    `\nTHE ELEMENT TO CHANGE:\n${o.element}`,
    `\nCHANGE REQUESTED: ${o.instruction}`,
    '\nReply with the replacement element only.',
  ].join('\n');
}

const tagOf = (html: string) => (html.match(/^\s*<([a-z][a-z0-9-]*)/i)?.[1] ?? '').toLowerCase();

/**
 * Pulls the replacement element out of a model reply: strips fences, chatter and any page wrapper, and drops what a
 * fragment must not carry (external scripts and stylesheets). cov is 1 for a usable element, 0 otherwise.
 */
export function readFragment(text: string, original: string): { raw: { html: string } | null; cov: number } {
  let t = text.trim();
  const fenced = t.match(/```(?:html)?\s*([\s\S]*?)(?:```|$)/i);
  if (fenced && fenced[1].includes('<')) t = fenced[1];
  const body = t.match(/<body[^>]*>([\s\S]*?)(?:<\/body>|$)/i);
  if (body) t = body[1];
  t = t.replace(/<\/?(?:!doctype|html|head)\b[^>]*>/gi, '');
  const start = t.search(/<(?:[a-z]|style)/i);
  if (start < 0) return { raw: null, cov: 0 };
  t = t.slice(start);
  const end = t.lastIndexOf('>');
  t = t.slice(0, end + 1).trim();
  t = t
    .replace(/<script\b[^>]*\bsrc\s*=[^>]*>\s*<\/script>/gi, '')
    .replace(/<link\b[^>]*>/gi, '')
    .replace(/<meta\b[^>]*>/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/gi, '');
  const words = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const visual = /<(img|svg|video|canvas|picture|hr|input|iframe)\b/i.test(t) || /background|border|grid|flex/i.test(t);
  if (t.length < 12 || (!words && !visual)) return { raw: null, cov: 0 };
  if (/lorem ipsum|dolor sit amet/i.test(words)) return { raw: { html: t }, cov: 0.3 };
  // A reply that is clearly cut off (a big element that ends mid-tag) is only partly usable.
  const open = (t.match(/<(div|section|article|ul|ol|header|footer|nav|figure|main|aside)\b/gi) ?? []).length;
  const close = (t.match(/<\/(div|section|article|ul|ol|header|footer|nav|figure|main|aside)>/gi) ?? []).length;
  const balanced = Math.abs(open - close) <= 1;
  const sameKind = !tagOf(original) || tagOf(t) === tagOf(original) || tagOf(t) === 'style';
  return { raw: { html: t }, cov: balanced ? (sameKind ? 1 : 0.9) : 0.4 };
}

/** The element as the model sees it: generated photo URLs and DI's editing marks removed. */
export function forRegion(element: string): string {
  return element
    .replace(/\sdata-di-src="[^"]*"/g, '')
    .replace(/\s(?:contenteditable|data-di-target)="[^"]*"/g, '')
    .replace(/\ssrc="blob:[^"]*"/g, '')
    .replace(/\sclass="in"/g, '')
    .slice(0, MAX_ELEMENT);
}

/**
 * Photos in the new element: a photo whose description the model kept keeps the image it already had (no new
 * generation), a new description gets a new image.
 */
export function regionPhotos(fragment: string, original: string, concept: StudioConcept): string {
  const had = new Map<string, string>();
  for (const m of original.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const d = tag.match(/\sdata-di-photo="([^"]*)"/)?.[1];
    const s = tag.match(/\sdata-di-src="([^"]*)"/)?.[1];
    if (d && s) had.set(d.trim(), s);
  }
  return fragment.replace(/<img\b([^>]*?)\sdata-di-photo\s*=\s*("([^"]*)"|'([^']*)')([^>]*)>/gi, (_m, pre: string, _q: string, a: string, b: string, post: string) => {
    const desc = (a ?? b ?? '').trim();
    const rest = `${pre}${post}`.replace(/\sdata-di-src="[^"]*"/g, '').replace(/\ssrc="[^"]*"/g, '');
    if (!desc) return `<img${rest}>`;
    const attrs = `${pre} ${post}`;
    const num = (k: string, d: number) => Math.min(2048, Math.max(256, Number((attrs.match(new RegExp(`\\b${k}\\s*=\\s*["']?(\\d+)`, 'i')) ?? [])[1]) || d));
    const src = had.get(desc) ?? photoUrl(desc, num('width', 1200), num('height', 800), concept).replace(/"/g, '&quot;');
    return `<img${rest.replace(/\s*\/$/, '')} data-di-src="${src}" data-di-photo="${desc.replace(/"/g, '&quot;')}">`;
  });
}
