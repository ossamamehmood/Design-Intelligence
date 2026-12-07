/**
 * Campaign mode: one brief, a matched set. The lead piece is designed first; its direction (light or dark, accent
 * colour, type pairing, archetype) is then pinned for every other piece, so the set reads as one campaign.
 */
export interface Preset {
  id: string;
  label: string;
  kinds: string[];
  what: string;
}

export const PRESETS: Preset[] = [
  { id: 'launch', label: 'Launch campaign', kinds: ['social', 'story', 'poster', 'thumbnail', 'linkpreview', 'landing'], what: 'Post, story, poster, thumbnail, link preview and a landing page' },
  { id: 'social', label: 'Social set', kinds: ['social', 'story', 'carousel', 'thumbnail'], what: 'Post, story, carousel and a video thumbnail' },
  { id: 'screens', label: 'Product screens', kinds: ['landing', 'app', 'dashboard', 'mobile'], what: 'Landing page, web app, dashboard and mobile app screens' },
  { id: 'print', label: 'Print kit', kinds: ['poster', 'flyer', 'card'], what: 'Poster, A5 flyer and business card' },
];

/** What every follower is asked to keep from the lead. */
export function pinned(concept: { mode: string; fontPairingId: string; palette: Record<string, string> }) {
  const accent = /^#[0-9a-f]{6}$/i.test(concept.palette?.accent ?? '') ? concept.palette.accent : undefined;
  const mode = concept.mode === 'dark' ? 'dark' : 'light';
  return { theme: mode as 'light' | 'dark', brandColor: accent, style: { mode, ...(accent ? { accent } : {}), ...(concept.fontPairingId ? { font: concept.fontPairingId } : {}) } };
}

export interface Placed {
  id: string;
  w: number;
  h: number;
  x: number;
  y: number;
}

/** Lays frames out left to right in rows no wider than `max`, with a gap; tall pieces share a row with short ones. */
export function layout(items: Array<{ id: string; w: number; h: number }>, max = 4200, gap = 120): Placed[] {
  const out: Placed[] = [];
  let x = 0, y = 0, rowH = 0;
  for (const it of items) {
    if (x > 0 && x + it.w > max) {
      x = 0;
      y += rowH + gap + 60;
      rowH = 0;
    }
    out.push({ ...it, x, y });
    x += it.w + gap;
    rowH = Math.max(rowH, it.h);
  }
  return out;
}
