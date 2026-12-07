/**
 * Content slips that leave a finished design looking broken, mended before anyone sees it, for every kind of design:
 *
 * - Words that run together. A model writes `<strong>Payroll support</strong><span>Track hours...</span>` with no space
 *   between, and the page reads "Payroll supportTrack hours". A space goes between two inline elements when one ends
 *   a word or sentence and the next starts a new capitalised one ("$" + "49" or "Every" + "thing" are left alone).
 * - A price slot with no price. Told never to invent prices, a model sometimes keeps the slot and drops the number,
 *   so a card says only "/month". The slot gets honest words instead ("Custom quote"), or loses the stray unit.
 */

const INLINE = 'strong|b|em|i|span|a|small|label|mark|code';

/** Puts a space between run-together inline elements. Returns the page and how many joins were mended. */
export function spaceRunTogether(html: string): { html: string; fixed: number } {
  let fixed = 0;
  const re = new RegExp(`([a-z.,:;!?)])(</(?:${INLINE})>)(<(?:${INLINE})\\b[^>]*>)(?=[A-Z])`, 'g');
  // Only markup changes: scripts and styles are kept exactly (odd parts of the split).
  const out = html
    .split(/(<(?:script|style)\b[\s\S]*?<\/(?:script|style)>)/i)
    .map((part, i) => (i % 2 ? part : part.replace(re, (_s, end: string, close: string, open: string) => { fixed++; return `${end}${close} ${open}`; })))
    .join('');
  return { html: out, fixed };
}

const UNIT = String.raw`(?:\/|per)\s*(?:mo|month|monthly|yr|year|annum|week|wk|user|seat|person|night|session|class|hour|hr)\b\.?`;

/** Count of price slots whose only text is a unit ("/month") or nothing. */
export function emptyPriceSlots(html: string): number {
  return [...html.matchAll(PRICE_SLOT)].filter((m) => isEmptyPrice(m[3])).length;
}

const PRICE_SLOT = /<(div|p|span|strong)(\s[^>]*class\s*=\s*"(?:[^"]*\s)?(?:price|price-amount|price-value|price-tag|plan-price|amount)(?=[\s"])[^"]*"[^>]*)>([\s\S]{0,240}?)<\/\1>/gi;
const isEmptyPrice = (inner: string) => {
  const text = inner.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  if (/<(?:div|p|ul|li|h\d|button|a)\b/i.test(inner)) return false; // a whole card, not a price slot
  return text === '' ? /<span\b/i.test(inner) : new RegExp(`^${UNIT}$`, 'i').test(text);
};

/** Gives empty price slots honest words: "Custom quote" on English pages; elsewhere the stray unit goes. */
export function fillEmptyPrices(html: string): { html: string; fixed: number } {
  let fixed = 0;
  const lang = (html.match(/<html\b[^>]*\blang\s*=\s*"([^"]+)"/i)?.[1] ?? 'en').toLowerCase();
  const out = html.replace(PRICE_SLOT, (m, tag: string, attrs: string, inner: string) => {
    if (!isEmptyPrice(inner)) return m;
    fixed++;
    return lang.startsWith('en') ? `<${tag}${attrs}><span data-di-mend style="font-size:max(.42em,1.1rem);white-space:nowrap;letter-spacing:0">Custom quote</span></${tag}>` : `<${tag}${attrs}></${tag}>`;
  });
  return { html: out, fixed };
}

/** Both mends, in order. */
export function mendContent(html: string): string {
  return fillEmptyPrices(spaceRunTogether(html).html).html;
}

const NOTE = String.raw`\[\s*(?:photo|image|img|picture|illustration)\s*:\s*([^\]<]{3,400}?)\s*\]`;

/**
 * Models sometimes stand in for a photo with a grey box whose text is the photo's prompt ("[photo: beans in a sack]"),
 * and the note shows on the page as text. A box that holds only such a note becomes a real DI photo, or goes away when
 * the page already shows that photo; any note left in running text is dropped. Runs before photos are resolved.
 */
export function photoNotes(html: string): string {
  if (!/\[\s*(?:photo|image|img|picture|illustration)\s*:/i.test(html)) return html;
  const decoded = (() => { try { return decodeURIComponent(html); } catch { return html; } })().toLowerCase();
  const shown = (p: string) => (decoded.match(new RegExp(p.slice(0, 40).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length > 1;
  const box = new RegExp(String.raw`<(div|figure|span|p)\b([^>]*)>\s*${NOTE}\s*</\1>`, 'gi');
  return html
    .replace(box, (_m, tag: string, attrs: string, p: string) => shown(p) ? '' : `<${tag}${attrs}><img data-di-photo="${p.replace(/"/g, '&quot;')}" alt="" style="width:100%;height:100%;object-fit:cover;display:block"></${tag}>`)
    .replace(new RegExp(String.raw`(>[^<]*?)${NOTE}`, 'gi'), '$1');
}

const words = (x: string) => x.toLowerCase().replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[^a-z0-9&\s]/g, ' ').replace(/\s+/g, ' ').trim();

/** The brief's sentences long enough that printing one word for word can only be a copy of the brief, not real copy. */
const briefLines = (brief: string) => brief.split(/(?<=[.!?])\s+|\n+/).map(words).filter((s) => s.split(' ').length >= 6);

/** Whether the page prints a sentence of the brief word for word ("Poster for Spit & Sawdust, a punk all-dayer..."). */
export function briefEcho(html: string, brief: string): boolean {
  const lines = briefLines(brief);
  if (!lines.length) return false;
  const page = ` ${words(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '))} `;
  return lines.some((s) => page.includes(` ${s} `));
}

/**
 * Models sometimes print the brief itself as a caption or footer line. A text run that is one of the brief's
 * sentences word for word is removed; the design's own copy around it stays.
 */
export function dropBriefEcho(html: string, brief: string | undefined): string {
  const lines = brief ? briefLines(brief) : [];
  if (!lines.length) return html;
  const parts = html.split(/(<(?:script|style)\b[\s\S]*?<\/(?:script|style)>)/i);
  return parts.map((part, i) => (i % 2 ? part : part.replace(/>([^<]{25,})</g, (m, text: string) => {
    const t = words(text);
    return lines.some((s) => t === s || (t.length > 20 && s.startsWith(t)) || (t.includes(s) && s.length / t.length > 0.6)) ? '><' : m;
  }))).join('');
}
