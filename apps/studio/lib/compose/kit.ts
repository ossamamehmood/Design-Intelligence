/**
 * DI Composer, part 3: the shared kit. Archetype profiles (how each creative direction treats dividers, eyebrows,
 * cards, feature layouts, scale and texture), a one-family inline SVG icon set, escaping, and imagery.
 */
import type { StudioConcept } from '../engine/engine.mjs';

export interface Profile {
  divider: 'hairline' | 'none' | 'thick';
  eyebrow: 'mono' | 'caps' | 'pill' | 'tag';
  card: 'flat' | 'soft' | 'hard' | 'glow' | 'bare';
  features: 'grid' | 'list' | 'bento' | 'split';
  scale: number; // display type multiplier
  texture: 'grid' | 'dots' | 'none';
  band: 'inverse' | 'accent' | 'sunken';
  italic: boolean; // accent words set in italic display (serif directions)
  motion: Motion;
}

/** How a direction moves: calm (short, soft fades), smooth (blur-in), snappy (quick, small), bold (big travel). */
export type Motion = 'calm' | 'smooth' | 'snappy' | 'bold';
const MOTION: Record<string, Motion> = {
  'swiss-precision': 'snappy', 'editorial-warmth': 'calm', 'dark-tech-luxe': 'smooth', 'neo-brutalist': 'bold', 'quiet-luxury': 'calm', 'soft-organic': 'smooth',
  'playful-pop': 'bold', 'nordic-calm': 'calm', 'data-dense-pro': 'snappy', 'bold-sport': 'bold', 'civic-accessible': 'calm', 'retro-modern': 'bold', 'gallery-avant': 'smooth',
};

const P = (divider: Profile['divider'], eyebrow: Profile['eyebrow'], card: Profile['card'], features: Profile['features'], scale: number, texture: Profile['texture'], band: Profile['band'], italic = false): Profile => ({ divider, eyebrow, card, features, scale, texture, band, italic, motion: 'calm' });

const PROFILES: Record<string, Profile> = {
  'swiss-precision': P('hairline', 'mono', 'flat', 'split', 1, 'grid', 'inverse'),
  'editorial-warmth': P('hairline', 'caps', 'bare', 'list', 1.08, 'none', 'sunken', true),
  'dark-tech-luxe': P('hairline', 'mono', 'glow', 'bento', 1, 'grid', 'accent'),
  'neo-brutalist': P('thick', 'tag', 'hard', 'grid', 1.12, 'none', 'accent'),
  'quiet-luxury': P('hairline', 'caps', 'bare', 'list', 0.96, 'none', 'inverse', true),
  'soft-organic': P('none', 'pill', 'soft', 'grid', 1, 'none', 'sunken'),
  'playful-pop': P('none', 'pill', 'hard', 'bento', 1.08, 'dots', 'accent'),
  'nordic-calm': P('none', 'pill', 'soft', 'split', 0.96, 'none', 'sunken'),
  'data-dense-pro': P('hairline', 'mono', 'flat', 'grid', 0.9, 'grid', 'inverse'),
  'bold-sport': P('thick', 'tag', 'flat', 'bento', 1.22, 'none', 'accent'),
  'civic-accessible': P('hairline', 'caps', 'flat', 'grid', 0.95, 'none', 'sunken'),
  'retro-modern': P('thick', 'pill', 'hard', 'grid', 1.04, 'dots', 'accent'),
  'gallery-avant': P('hairline', 'mono', 'bare', 'list', 1.28, 'none', 'inverse'),
};

export function profileOf(c: StudioConcept): Profile {
  const p = PROFILES[c.archetypeId] ?? P('hairline', 'caps', 'soft', 'grid', 1, 'none', 'sunken');
  return { ...p, motion: MOTION[c.archetypeId] ?? 'calm', italic: p.italic || /serif|fraunces|playfair|cormorant|instrument|lora|baskerville|newsreader|dm-serif/i.test(c.fontPairingId + c.fonts.display) };
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The headline with the model's chosen highlight words wrapped for the accent treatment. */
export function withHighlight(text: string, hl?: string): string {
  const t = esc(text);
  if (!hl) return t;
  const i = text.toLowerCase().indexOf(hl.toLowerCase());
  if (i < 0) return t;
  return `${esc(text.slice(0, i))}<em class="hl">${esc(text.slice(i, i + hl.length))}</em>${esc(text.slice(i + hl.length))}`;
}

// ------------------------------------------------------------------------------------------------ icons

const D: Record<string, string> = {
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 21c0-3 1.9-5.4 5.1-6"/>',
  cup: '<path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><path d="M6 2v2M10 2v2M14 2v2"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1L12 2z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  layers: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1z"/>',
  truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2M15 18H9M19 18h2a1 1 0 0 0 1-1v-3.7a1 1 0 0 0-.2-.6l-3.5-4.3a1 1 0 0 0-.8-.4H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  map: '<path d="M9 3 3 6v15l6-3 6 3 6-3V3l-6 3-6-3z"/><path d="M9 3v15M15 6v15"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9Z"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>',
  book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const ICON_NAMES = Object.keys(D).filter((k) => k !== 'arrow' && k !== 'plus');

export function icon(name: string | undefined, i = 0, size = 24): string {
  const key = name && D[name.toLowerCase()] ? name.toLowerCase() : ICON_NAMES[i % ICON_NAMES.length];
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[key]}</svg>`;
}

// ------------------------------------------------------------------------------------------------ imagery

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h) % 1_000_000;
};

/** A generated photo for the prompt (keyless, per visitor IP). The keyless tier stamps a small mark in the bottom
 *  corner whatever nologo says, so every .ph img box is 112% of its frame: the bottom strip is always clipped.
 *  The design always has a designed backdrop under it, so a slow or refused image never leaves a hole. */
/** Image models draw screens as smudged fake text. A photo asked to show a UI, screenshot or dashboard becomes a
 *  calm workspace scene whose screens are turned away or out of focus. */
const SCREEN_PHOTO = /\b(screenshots?|user interfaces?|ui|interfaces?|dashboards?|app screens?|software screens?|web ?app|mockups?|wireframes?)\b/i;
export function textFreePhoto(prompt: string): string {
  return SCREEN_PHOTO.test(prompt)
    ? 'a calm modern workspace, a laptop seen from the side with its screen turned away, notebook and coffee on a clean desk, shallow depth of field'
    : prompt;
}

export function photoUrl(prompt: string, w: number, h: number, concept: StudioConcept): string {
  prompt = textFreePhoto(prompt);
  // Free image models draw objects, places and materials well and faces badly: keep people distant or out of frame.
  // (The archetype's imagery note is not added: for some directions it asks for UI mockups, which ruins photos.)
  const style = `${prompt}. ${concept.mode === 'dark' ? 'Moody low-key lighting' : 'Soft natural light'}, editorial photography, high detail, no close-up faces, no text, no watermark, no logo`;
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(style.slice(0, 420))}?width=${w}&height=${h}&nologo=true&seed=${hash(prompt)}`;
}

export function photo(prompt: string, w: number, h: number, concept: StudioConcept, alt: string, cls = '', eager = false, mark = ''): string {
  return `<figure class="ph ${cls}"><div class="ph-art" aria-hidden="true"${mark ? ` data-mark="${esc(mark)}"` : ''}></div><img data-di-src="${esc(photoUrl(prompt, w, h, concept))}" width="${w}" height="${h}" alt="${esc(alt)}" decoding="async"></figure>`;
}

/** Opened outside the Studio, a design asks DI's own photo route first (watermark-free free models), then the original. */
export const PHOTO_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL || 'https://di-studio.vercel.app').replace(/\/$/, '');

/**
 * Loads photos without ever showing a rate-limit placeholder: only a 200 image response is used. Inside DI Studio
 * the page asks its host, which runs one shared, prioritised queue for every preview (so thumbnails do not compete
 * with the main design for the free image quota); opened on its own, the page asks DI's photo route first (no
 * watermark), then the keyless source, and queues and retries by itself.
 */
export const IMAGE_LOADER = `<script>(function(){var DI_PHOTO=${JSON.stringify(PHOTO_ORIGIN)};var all=[].slice.call(document.querySelectorAll('img[data-di-src]'));if(!all.length)return;var shown=function(im,b){im.onload=function(){im.classList.add('in')};im.src=URL.createObjectURL(b)};var acked=false,wait={};function own(){var q=all.filter(function(im){return !im.src});function next(){var im=q.shift();if(im)load(im,0)}function load(im,n){var u=im.getAttribute('data-di-src');var viaDi=!n&&DI_PHOTO&&/^https:\\/\\/image\\.pollinations\\.ai\\//.test(u);fetch(viaDi?DI_PHOTO+'/api/photo?u='+encodeURIComponent(u):u).then(function(r){if(viaDi&&r.status!==200)return load(im,1);var ct=r.headers.get('content-type')||'';if(r.status===200&&ct.indexOf('image')===0)return r.blob().then(function(b){shown(im,b);next()});if(r.status===403||r.status===400)return next();var ra=+(r.headers.get('retry-after')||0);retry(im,n,Math.max(ra*1000,r.status===503?12000:46000))}).catch(function(){if(viaDi)return load(im,1);retry(im,n,20000)})}function retry(im,n,ms){if(n>=6)return next();setTimeout(function(){load(im,n+1)},ms+Math.random()*4000)}next()}if(window.parent!==window){addEventListener('message',function(e){var d=e.data;if(!d||!d.__di)return;if(d.type==='img-ack')acked=true;if(d.type==='img'&&d.blob){(wait[d.url]||[]).forEach(function(im){shown(im,d.blob)});delete wait[d.url]}});all.forEach(function(im){var u=im.getAttribute('data-di-src');(wait[u]=wait[u]||[]).push(im);parent.postMessage({__di:1,type:'img',url:u},'*')});setTimeout(function(){if(!acked)own()},1500)}else own()})();</script>`;

/** A small, honest data line for UI mockups: area chart from a series. */
export function sparkArea(series: number[], w = 520, h = 160): string {
  const s = series.length >= 2 ? series : [3, 5, 4, 6, 7, 9];
  const min = Math.min(...s);
  const max = Math.max(...s);
  const x = (i: number) => (i / (s.length - 1)) * w;
  const y = (v: number) => h - 12 - ((v - min) / Math.max(1e-9, max - min)) * (h - 28);
  const line = s.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" class="spark" aria-hidden="true"><defs><linearGradient id="sg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--color-accent)" stop-opacity=".28"/><stop offset="1" stop-color="var(--color-accent)" stop-opacity="0"/></linearGradient></defs>${[0.25, 0.5, 0.75].map((f) => `<line x1="0" x2="${w}" y1="${(h * f).toFixed(0)}" y2="${(h * f).toFixed(0)}" stroke="var(--color-border-subtle)" stroke-width="1"/>`).join('')}<path d="${line} L${w} ${h} L0 ${h}Z" fill="url(#sg)"/><path d="${line}" fill="none" stroke="var(--color-accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle cx="${x(s.length - 1).toFixed(1)}" cy="${y(s[s.length - 1]).toFixed(1)}" r="5" fill="var(--color-accent)"/></svg>`;
}

/** Bar chart with labels, for deck traction slides. */
export function bars(data: number[], labels: string[], w = 900, h = 420): string {
  const d = data.length ? data : [12, 18, 23, 31, 39, 52];
  const max = Math.max(...d) * 1.1;
  const bw = w / d.length;
  return `<svg viewBox="0 0 ${w} ${h + 40}" class="bars" role="img" aria-label="Growth chart">${d
    .map((v, i) => {
      const bh = (v / max) * h;
      const last = i === d.length - 1;
      return `<rect x="${(i * bw + bw * 0.18).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${bh.toFixed(1)}" rx="6" fill="${last ? 'var(--color-accent)' : 'color-mix(in oklch, var(--color-text) 14%, transparent)'}"/><text x="${(i * bw + bw / 2).toFixed(1)}" y="${(h - bh - 14).toFixed(1)}" text-anchor="middle" font-size="26" font-weight="600" fill="var(--color-text)" font-family="var(--font-body)" style="font-variant-numeric:tabular-nums">${esc(String(v))}</text><text x="${(i * bw + bw / 2).toFixed(1)}" y="${h + 32}" text-anchor="middle" font-size="22" fill="var(--color-text-muted)" font-family="var(--font-body)">${esc(labels[i] ?? '')}</text>`;
    })
    .join('')}</svg>`;
}

/** The page language from the script most of its letters use (Arabic, Hebrew, else English). */
export function langOf(text: string): string {
  const letters = (text.match(/\p{L}/gu) ?? []).length || 1;
  const ar = (text.match(/[\u0600-\u06FF\u0750-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) ?? []).length;
  const he = (text.match(/[\u0590-\u05FF\uFB1D-\uFB4F]/g) ?? []).length;
  if (ar / letters > 0.4) return /[\u067E\u0686\u0698\u06AF\u06CC]/.test(text) && /[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2]/.test(text) ? 'ur' : /[\u067E\u0686\u0698\u06AF\u06CC]/.test(text) ? 'fa' : 'ar';
  if (he / letters > 0.4) return 'he';
  return 'en';
}

/** Shared document shell: tokens placeholder, base reset, the composer's CSS and the image loader. */
export function doc(title: string, css: string, body: string, opts: { lang?: string; dir?: string } = {}): string {
  return `<!DOCTYPE html>
<html lang="${opts.lang ?? langOf(title + ' ' + body.replace(/<[^>]*>/g, ' '))}"${opts.dir === 'rtl' ? ' dir="rtl"' : ''}><head><!-- DI:TOKENS -->
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>${css}</style></head>
<body>${body}
${IMAGE_LOADER}</body></html>`;
}

/**
 * The largest font size (px) at which `text` fits a box: greedy word wrap with an average glyph width of `gw` em,
 * so the longest word never clips and the lines fit the height. For fixed canvases (posts, stories, posters).
 */
export function fitType(text: string, width: number, height: number, opts: { gw?: number; lh?: number; max: number; min?: number; maxLines?: number }): number {
  const gw = opts.gw ?? 0.56;
  const lh = opts.lh ?? 1;
  const words = text.trim().split(/\s+/).map((w) => [...w].length);
  for (let size = opts.max; size > (opts.min ?? 40); size -= 4) {
    const perLine = width / (size * gw);
    if (Math.max(...words) > perLine) continue;
    let lines = 1;
    let used = 0;
    for (const n of words) {
      const need = used ? used + 1 + n : n;
      if (need > perLine) {
        lines++;
        used = n;
      } else used = need;
    }
    if (lines * size * lh <= height && lines <= (opts.maxLines ?? 5)) return size;
  }
  return opts.min ?? 40;
}

/** Motion personality variables, shared by landing pages and graphics so a brand moves the same everywhere. */
export const MOTION_VARS: Record<Motion, string> = {
  calm: '--m-y:16px;--m-scale:1;--m-blur:0px;--m-end:55%;--m-load:.8s;--m-par:40px;--m-word:70ms',
  smooth: '--m-y:26px;--m-scale:.985;--m-blur:6px;--m-end:70%;--m-load:.9s;--m-par:70px;--m-word:80ms',
  snappy: '--m-y:12px;--m-scale:1;--m-blur:0px;--m-end:35%;--m-load:.5s;--m-par:30px;--m-word:40ms',
  bold: '--m-y:56px;--m-scale:.94;--m-blur:0px;--m-end:60%;--m-load:.7s;--m-par:90px;--m-word:60ms',
};

/**
 * The headline split into words for the load-in (each word rises a beat after the last). The highlight words keep
 * their accent wrapper; a highlight that starts or ends mid-word falls back to the plain accent treatment.
 */
export function kinetic(text: string, hl?: string): string {
  const t = text.trim();
  const lo = hl ? t.toLowerCase().indexOf(hl.toLowerCase()) : -1;
  const hi = lo >= 0 ? lo + hl!.length : -1;
  const words: Array<{ w: string; at: number }> = [];
  for (const m of t.matchAll(/\S+/g)) words.push({ w: m[0], at: m.index ?? 0 });
  const inside = (x: { w: string; at: number }) => lo >= 0 && x.at >= lo && x.at + x.w.length <= hi;
  if (lo >= 0 && !words.some(inside)) return withHighlight(text, hl);
  let out = '';
  let open = false;
  words.forEach((x, i) => {
    const h = inside(x);
    if (h && !open) { out += (i ? ' ' : '') + '<em class="hl">'; open = true; }
    else if (!h && open) { out += '</em> '; open = false; }
    else if (i) out += ' ';
    out += `<span class="w" style="--i:${i}">${esc(x.w)}</span>`;
  });
  return out + (open ? '</em>' : '');
}
