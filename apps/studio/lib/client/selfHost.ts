/**
 * Self-hosted fonts for exports: swaps the Google Fonts stylesheet links in a design for @font-face rules whose
 * files are embedded, taken from Fontsource (the open-source packaging of the same OFL fonts). The exported file
 * then works offline and makes no request to Google. Any family Fontsource can't serve keeps its Google link, so
 * an export never loses a font.
 */

const CDN = 'https://cdn.jsdelivr.net/fontsource/fonts';

export interface FontWant {
  family: string;
  weights: number[];
  italic: boolean;
}

/** The families, weights and italics a design asks Google Fonts for. */
export function googleFontsIn(html: string): FontWant[] {
  const out = new Map<string, FontWant>();
  for (const m of html.matchAll(/https:\/\/fonts\.googleapis\.com\/css2\?([^"')\s>]+)/g)) {
    const q = m[1].replace(/&amp;/g, '&');
    for (const fam of q.split('&').filter((p) => p.startsWith('family='))) {
      const [rawName, spec = ''] = decodeURIComponent(fam.slice(7)).split(':');
      const family = rawName.replace(/\+/g, ' ').trim();
      const want = out.get(family) ?? { family, weights: [], italic: false };
      // spec looks like "wght@400;700" or "ital,wght@0,400;1,400" or "opsz,wght@9..144,400"
      const [axes, vals = ''] = spec.split('@');
      const names = axes.split(',');
      for (const tuple of vals.split(';').filter(Boolean)) {
        const parts = tuple.split(',');
        const w = parts[names.indexOf('wght')] ?? '';
        if (names.includes('ital') && parts[names.indexOf('ital')] === '1') want.italic = true;
        const range = w.match(/^(\d+)\.\.(\d+)$/);
        if (range) [400, 700].filter((x) => x >= +range[1] && x <= +range[2]).forEach((x) => want.weights.push(x));
        else if (/^\d+$/.test(w)) want.weights.push(+w);
      }
      if (!want.weights.length) want.weights.push(400);
      want.weights = [...new Set(want.weights)].sort((a, b) => a - b).slice(0, 6);
      out.set(family, want);
    }
  }
  return [...out.values()];
}

const idOf = (family: string) => family.toLowerCase().replace(/\s+/g, '-');

function toBase64(buf: ArrayBuffer): string {
  let s = '';
  const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
}

/** The design with its Google fonts embedded. `fetcher` is injectable for tests. */
export async function selfHostFonts(html: string, fetcher: typeof fetch = fetch): Promise<{ html: string; hosted: string[]; kept: string[] }> {
  const wants = googleFontsIn(html);
  if (!wants.length) return { html, hosted: [], kept: [] };
  const hosted: string[] = [];
  const kept: string[] = [];
  const faces: string[] = [];
  await Promise.all(wants.map(async (w) => {
    const files = w.weights.flatMap((wt) => [{ wt, style: 'normal' }, ...(w.italic ? [{ wt, style: 'italic' }] : [])]);
    try {
      const got = await Promise.all(files.map(async (f) => {
        const r = await fetcher(`${CDN}/${idOf(w.family)}@latest/latin-${f.wt}-${f.style}.woff2`, { signal: AbortSignal.timeout(10_000) });
        if (!r.ok) throw new Error(String(r.status));
        return `@font-face{font-family:'${w.family}';font-style:${f.style};font-weight:${f.wt};font-display:swap;src:url(data:font/woff2;base64,${toBase64(await r.arrayBuffer())}) format('woff2')}`;
      }));
      faces.push(...got);
      hosted.push(w.family);
    } catch {
      kept.push(w.family);
    }
  }));
  if (!hosted.length) return { html, hosted, kept };
  // Rebuild the Google link for the families Fontsource could not serve; drop it if none are left.
  const keptWants = wants.filter((w) => kept.includes(w.family));
  const keptLink = keptWants.length ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${keptWants.map((w) => `family=${encodeURIComponent(w.family).replace(/%20/g, '+')}:wght@${w.weights.join(';')}`).join('&')}&display=swap">` : '';
  let out = html.replace(/<link[^>]+href=["']https:\/\/fonts\.googleapis\.com\/css2\?[^"']+["'][^>]*>/g, '');
  out = out.replace(/@import\s+url\(["']?https:\/\/fonts\.googleapis\.com\/css2\?[^)]+\)\s*;?/g, '');
  if (!keptLink) out = out.replace(/<link[^>]+href=["']https:\/\/fonts\.(googleapis|gstatic)\.com["'][^>]*>/g, '');
  const block = `${keptLink}<style id="di-fonts">/* Fonts embedded from Fontsource (SIL Open Font License). */\n${faces.sort().join('\n')}</style>`;
  out = /<head[^>]*>/i.test(out) ? out.replace(/<head[^>]*>/i, (m) => `${m}${block}`) : block + out;
  return { html: out, hosted: hosted.sort(), kept };
}
