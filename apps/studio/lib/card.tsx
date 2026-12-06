/**
 * DI's fast card renderer: link previews, thumbnails and the five ad sizes as PNGs from a plain URL, drawn by
 * next/og (Satori) in well under a second, with no model and no browser. The AI-designed formats (thumbnail, link
 * preview, ad set) are the creative versions; this is the quick, always-available one, and the one a website can
 * point its og:image at.
 *
 *   /api/card?title=...&sub=...&brand=...&site=...&size=og|thumbnail|square|portrait|story|landscape|banner|cover
 *            &accent=%23d4ff3a&mode=dark|light
 */
import type { ReactElement } from 'react';

export const CARD_SIZES = {
  og: [1200, 630],
  thumbnail: [1280, 720],
  square: [1080, 1080],
  portrait: [1080, 1350],
  story: [1080, 1920],
  landscape: [1200, 628],
  banner: [1200, 300],
  cover: [1500, 1500],
} as const satisfies Record<string, readonly [number, number]>;
export type CardSize = keyof typeof CARD_SIZES;

/** The ad set: the sizes one campaign needs, in the order the ad-set format lays them out. */
export const AD_SET: CardSize[] = ['square', 'portrait', 'story', 'landscape', 'banner'];

export interface CardSpec {
  title: string;
  sub: string;
  brand: string;
  site: string;
  size: CardSize;
  accent: string;
  mode: 'dark' | 'light';
}

const clip = (v: string | null, n: number) => (v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);

export function readCard(q: URLSearchParams): CardSpec {
  const size = (q.get('size') ?? 'og') as CardSize;
  const accent = q.get('accent') ?? '';
  return {
    title: clip(q.get('title'), 90) || 'Designed with DI',
    sub: clip(q.get('sub'), 140),
    brand: clip(q.get('brand'), 40),
    site: clip(q.get('site'), 60),
    size: size in CARD_SIZES ? size : 'og',
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : '#d4ff3a',
    mode: q.get('mode') === 'light' ? 'light' : 'dark',
  };
}

/** Relative luminance of #rrggbb, for picking readable text on the accent. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Title size: as big as the box allows for the title's length, so short hooks are huge and long titles still fit
 * in three lines. Average glyph width is about 0.55em for the default sans.
 */
export function titleSize(title: string, w: number, h: number, lines = 3) {
  const chars = Math.max(6, title.length);
  const byWidth = (w * lines) / (chars * 0.56);
  const byHeight = h / (lines * 1.05);
  return Math.round(Math.max(36, Math.min(byWidth, byHeight, w * 0.16)));
}

export function cardElement(c: CardSpec): { el: ReactElement; width: number; height: number } {
  const [width, height] = CARD_SIZES[c.size];
  const dark = c.mode === 'dark';
  const bg = dark ? '#0d0e10' : '#f6f4ef';
  const ink = dark ? '#f4f4f2' : '#141414';
  const muted = dark ? 'rgba(244,244,242,.72)' : 'rgba(20,20,20,.68)';
  const onAccent = luminance(c.accent) > 0.4 ? '#111111' : '#ffffff';
  const banner = c.size === 'banner';
  const wide = width / height > 1.4;
  const pad = Math.round(Math.min(width, height) * (banner ? 0.12 : 0.075));
  // The story keeps its top and bottom 250 px free of text (app chrome sits there).
  const padY = c.size === 'story' ? 250 : pad;
  const showSub = !!c.sub && !banner && c.size !== 'thumbnail';
  const titleBox = banner ? [width * 0.62, height - pad * 2] : [width - pad * 2 - (wide ? width * 0.12 : 0), (height - padY * 2) * (showSub ? 0.56 : 0.7)];
  const fs = titleSize(c.title, titleBox[0], titleBox[1], banner ? 2 : 3);
  const mark = (
    <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(pad * 0.25) }}>
      <div style={{ width: Math.max(40, Math.round(pad * 0.7)), height: Math.max(40, Math.round(pad * 0.7)), borderRadius: Math.round(pad * 0.16), background: c.accent, color: onAccent, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: Math.max(20, Math.round(pad * 0.36)), fontWeight: 600 }}>
        {(c.brand || 'D')[0].toUpperCase()}
      </div>
      {c.brand ? <div style={{ fontSize: Math.max(24, Math.round(pad * 0.4)), fontWeight: 600 }}>{c.brand}</div> : null}
    </div>
  );
  const ring = Math.round(Math.max(width, height) * (banner ? 0.5 : 0.62));
  const el = (
    <div style={{ width, height, display: 'flex', position: 'relative', overflow: 'hidden', background: bg, color: ink, fontFamily: 'Host Grotesk, sans-serif' }}>
      {/* One drawn device in the accent: a ring and its soft core, off the top-right edge. */}
      <div style={{ position: 'absolute', right: -ring * 0.32, top: -ring * 0.3, width: ring, height: ring, borderRadius: ring, border: `${Math.max(2, Math.round(ring / 260))}px solid ${c.accent}`, display: 'flex' }} />
      <div style={{ position: 'absolute', right: -ring * 0.32 + ring * 0.18, top: -ring * 0.3 + ring * 0.18, width: ring * 0.64, height: ring * 0.64, borderRadius: ring, background: c.accent, opacity: dark ? 0.14 : 0.22, display: 'flex' }} />
      <div style={{ position: 'relative', display: 'flex', flexDirection: banner ? 'row' : 'column', justifyContent: 'space-between', alignItems: banner ? 'center' : 'stretch', width: '100%', height: '100%', padding: `${padY}px ${pad}px` }}>
        {banner ? null : mark}
        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: titleBox[0] }}>
          <div style={{ fontSize: fs, lineHeight: 1.02, fontWeight: 600, letterSpacing: '-0.03em' }}>{c.title}</div>
          {showSub ? <div style={{ marginTop: Math.round(fs * 0.35), fontSize: Math.max(22, Math.round(fs * 0.3)), lineHeight: 1.3, color: muted, maxWidth: width * 0.7 }}>{c.sub}</div> : null}
        </div>
        {banner ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: pad * 0.4 }}>
            {mark}
            {c.site ? <div style={{ background: c.accent, color: onAccent, fontSize: Math.round(height * 0.11), fontWeight: 600, padding: `${Math.round(height * 0.06)}px ${Math.round(height * 0.1)}px`, borderRadius: 999 }}>{c.site}</div> : null}
          </div>
        ) : c.site ? (
          <div style={{ display: 'flex', fontSize: Math.max(24, Math.round(pad * 0.4)), color: muted }}>{c.site}</div>
        ) : (
          <div style={{ display: 'flex' }} />
        )}
      </div>
    </div>
  );
  return { el, width, height };
}

/**
 * The card settings that carry a finished design into the quick sizes: its headline, its first line of copy, the
 * brand, and the accent and light or dark canvas from its tokens. Used by the Studio's "Resize" exports.
 */
export function cardFromDesign(html: string, brand: string): URLSearchParams {
  const text = (s: string | undefined) => (s ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/\s+/g, ' ').trim();
  const body = html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ');
  const title = text(body.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
  const after = title ? body.slice(body.search(/<\/h[12]>/i)) : body;
  const sub = text(after.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i)?.[1]);
  const token = (name: string) => html.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{6})\\b`, 'i'))?.[1];
  const accent = token('color-accent') ?? '#d4ff3a';
  const canvas = token('color-canvas');
  const q = new URLSearchParams({ title: title.slice(0, 90), brand: brand.slice(0, 40), accent, mode: canvas && luminance(canvas) > 0.4 ? 'light' : 'dark' });
  if (sub) q.set('sub', sub.slice(0, 140));
  return q;
}
