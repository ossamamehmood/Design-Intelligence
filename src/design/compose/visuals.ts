/**
 * Visual library: original stroke icons, seeded generative compositions, accessible SVG charts,
 * and token-driven UI mockups. Everything is vector, deterministic (seeded), and on-palette —
 * DI never ships stock-photo placeholders or lorem ipsum.
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------- Icons (24px, 1.75 stroke)
const ICON_PATHS: Record<string, string> = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6L13 3z"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M9 12l2 2 4-4"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16l3.5-4 3 2.5L20 8"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18.5 14.8c1.6.8 2.6 2.6 3 5.2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
  heart: '<path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0112 7.6 4.3 4.3 0 0119.5 10c0 5.6-7.5 10-7.5 10z"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19l7-7"/>',
  cup: '<path d="M5 9h11v5a5 5 0 01-5 5H10a5 5 0 01-5-5V9z"/><path d="M16 11h1.5a2.5 2.5 0 010 5H16M8 3.5v2.5M11 3.5v2.5M14 3.5v2.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5z"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5 5-2z"/>',
  message: '<path d="M4 5.5h16v10H9l-5 4v-14z"/>',
  calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  code: '<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.5 4.5l-3 15"/>',
  cpu: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.5"/><path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.5"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4V8z"/><circle cx="12" cy="13.5" r="3.5"/>',
  book: '<path d="M4.5 5.5c2.8-1 5.3-.8 7.5 1 2.2-1.8 4.7-2 7.5-1v13c-2.8-1-5.3-.8-7.5 1-2.2-1.8-4.7-2-7.5-1v-13z"/><path d="M12 6.5v13"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/>',
  spark: '<path d="M12 3c.6 4.8 3.2 7.4 9 9-5.8 1.6-8.4 4.2-9 9-.6-4.8-3.2-7.4-9-9 5.8-1.6 8.4-4.2 9-9z"/>',
  sliders: '<path d="M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 10V7a3 3 0 016 0v3"/>',
  truck: '<path d="M3 6.5h11v9H3zM14 10h4l3 3v2.5h-7z"/><circle cx="7" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 01-13 5.1M4.5 12a7.5 7.5 0 0113-5.1"/><path d="M17.5 3.5v3.5H14M6.5 20.5V17H10"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5v-7z"/>',
  home: '<path d="M4 11l8-6.5 8 6.5v9h-5.5v-5.5h-5V20H4v-9z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15l1.5-2z"/><path d="M10 20.5a2 2 0 004 0"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c1-4 3.9-6 7.5-6s6.5 2 7.5 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  moon: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>',
  trend: '<path d="M3.5 16.5l5.5-5.5 4 4 7.5-7.5"/><path d="M15 7.5h5.5V13"/>',
  wallet: '<rect x="3.5" y="6" width="17" height="13" rx="2.5"/><path d="M16 12.5h4.5M3.5 9.5h17"/>',
};
export type IconName = keyof typeof ICON_PATHS;
export const ICON_NAMES = Object.keys(ICON_PATHS);

export function icon(name: string, opts: { size?: number; label?: string; strokeWidth?: number } = {}): string {
  const body = ICON_PATHS[name] ?? ICON_PATHS.spark;
  const a11y = opts.label ? `role="img" aria-label="${esc(opts.label)}"` : 'aria-hidden="true" focusable="false"';
  const s = opts.size ?? 24;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${opts.strokeWidth ?? 1.75}" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${body}</svg>`;
}

// ---------------------------------------------------------------- Charts
export function seriesFor(seed: number, n = 12, base = 100, trend = 0.06, noise = 0.08): number[] {
  const r = mulberry32(seed);
  const out: number[] = [];
  let v = base;
  for (let i = 0; i < n; i++) {
    v = v * (1 + trend * (0.4 + r() * 0.9) + (r() - 0.5) * noise);
    out.push(Math.round(v));
  }
  return out;
}

export function areaChartSvg(opts: { series: number[]; labels: string[]; color: string; grid: string; text: string; title: string; height?: number; width?: number; fill?: boolean; draw?: boolean }): string {
  const W = opts.width ?? 640;
  const H = opts.height ?? 240;
  const pad = { l: 44, r: 12, t: 12, b: 28 };
  const max = Math.max(...opts.series) * 1.08;
  const min = Math.min(...opts.series) * 0.9;
  const x = (i: number) => pad.l + (i / (opts.series.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const pts = opts.series.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  const line = `M${pts.join(' L')}`;
  const area = `${line} L${x(opts.series.length - 1).toFixed(1)},${H - pad.b} L${pad.l},${H - pad.b} Z`;
  const ticks = [0, 0.5, 1].map((t) => min + (max - min) * t);
  const gid = `g${Math.round(max)}${opts.series.length}`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(opts.title)}" preserveAspectRatio="none" style="height:auto">
<title>${esc(opts.title)}</title>
<defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${opts.color}" stop-opacity="0.28"/><stop offset="1" stop-color="${opts.color}" stop-opacity="0"/></linearGradient></defs>
${ticks.map((t) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}" stroke="${opts.grid}" stroke-width="1"/><text x="${pad.l - 8}" y="${y(t).toFixed(1)}" text-anchor="end" dominant-baseline="central" font-size="11" fill="${opts.text}">${Math.round(t).toLocaleString('en-US')}</text>`).join('')}
${opts.fill === false ? '' : `<path d="${area}" fill="url(#${gid})"/>`}
<path d="${line}" fill="none" stroke="${opts.color}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"${opts.draw ? ' data-draw-path' : ''}/>
<circle cx="${x(opts.series.length - 1).toFixed(1)}" cy="${y(opts.series[opts.series.length - 1]).toFixed(1)}" r="4" fill="${opts.color}"/>
${opts.labels.map((l, i) => (i % Math.ceil(opts.labels.length / 6) === 0 ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="${opts.text}">${esc(l)}</text>` : '')).join('')}
</svg>`;
}

export function barChartSvg(opts: { values: number[]; labels: string[]; colors: string[]; text: string; grid: string; title: string; width?: number; height?: number }): string {
  const W = opts.width ?? 420;
  const H = opts.height ?? 220;
  const pad = { l: 8, r: 8, t: 12, b: 28 };
  const max = Math.max(...opts.values) * 1.1;
  const bw = (W - pad.l - pad.r) / opts.values.length;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(opts.title)}" style="height:auto"><title>${esc(opts.title)}</title>
<line x1="${pad.l}" x2="${W - pad.r}" y1="${H - pad.b}" y2="${H - pad.b}" stroke="${opts.grid}"/>
${opts.values
  .map((v, i) => {
    const h = (v / max) * (H - pad.t - pad.b);
    const bx = pad.l + i * bw + bw * 0.18;
    return `<rect x="${bx.toFixed(1)}" y="${(H - pad.b - h).toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${h.toFixed(1)}" rx="4" fill="${opts.colors[i % opts.colors.length]}"/><text x="${(bx + bw * 0.32).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-size="11" fill="${opts.text}">${esc(opts.labels[i] ?? '')}</text>`;
  })
  .join('')}
</svg>`;
}

export function donutSvg(opts: { parts: Array<{ value: number; color: string; label: string }>; track: string; title: string; center: string }): string {
  const total = opts.parts.reduce((a, p) => a + p.value, 0);
  const R = 42;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const segs = opts.parts
    .map((p) => {
      const len = (p.value / total) * C;
      const seg = `<circle cx="60" cy="60" r="${R}" fill="none" stroke="${p.color}" stroke-width="16" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-acc).toFixed(2)}" transform="rotate(-90 60 60)"/>`;
      acc += len;
      return seg;
    })
    .join('');
  return `<svg viewBox="0 0 120 120" width="140" height="140" role="img" aria-label="${esc(opts.title)}"><title>${esc(opts.title)}</title><circle cx="60" cy="60" r="${R}" fill="none" stroke="${opts.track}" stroke-width="16"/>${segs}<text x="60" y="60" text-anchor="middle" dominant-baseline="central" font-size="18" font-weight="700" fill="currentColor">${esc(opts.center)}</text></svg>`;
}

// ---------------------------------------------------------------- Generative compositions
export interface ArtPalette {
  bg: string;
  ink: string;
  colors: string[];
}

export type ArtStyle = 'bauhaus' | 'flow' | 'contour' | 'orbits' | 'stripes' | 'halftone' | 'blocks';

export function generativeArtSvg(style: ArtStyle, p: ArtPalette, seed: number, w = 800, h = 600, label = 'Generative composition'): string {
  const r = mulberry32(seed);
  const pick = () => p.colors[Math.floor(r() * p.colors.length)];
  let body = '';
  if (style === 'bauhaus' || style === 'blocks') {
    const cols = style === 'blocks' ? 5 : 4;
    const cell = w / cols;
    const rows = Math.ceil(h / cell);
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x = i * cell;
        const y = j * cell;
        const c = pick();
        const t = Math.floor(r() * (style === 'blocks' ? 3 : 5));
        if (t === 0) body += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${c}"/>`;
        else if (t === 1) body += `<path d="M${x} ${y + cell} A${cell} ${cell} 0 0 1 ${x + cell} ${y} L${x + cell} ${y + cell} Z" fill="${c}"/>`;
        else if (t === 2) body += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.38}" fill="${c}"/>`;
        else if (t === 3) body += `<path d="M${x} ${y} L${x + cell} ${y + cell} L${x} ${y + cell} Z" fill="${c}"/>`;
        else body += `<rect x="${x + cell * 0.2}" y="${y + cell * 0.2}" width="${cell * 0.6}" height="${cell * 0.6}" fill="none" stroke="${c}" stroke-width="${cell * 0.08}"/>`;
      }
    }
  } else if (style === 'flow') {
    const n = 70;
    for (let k = 0; k < n; k++) {
      let x = r() * w;
      let y = r() * h;
      let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      for (let s = 0; s < 60; s++) {
        const a = (Math.sin(x * 0.006 + seed * 0.0001) + Math.cos(y * 0.007)) * Math.PI;
        x += Math.cos(a) * 9;
        y += Math.sin(a) * 9;
        d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      body += `<path d="${d}" fill="none" stroke="${pick()}" stroke-width="${(1 + r() * 2.5).toFixed(2)}" stroke-linecap="round" opacity="0.85"/>`;
    }
  } else if (style === 'contour') {
    const cx = w * (0.3 + r() * 0.4);
    const cy = h * (0.3 + r() * 0.4);
    for (let k = 1; k < 26; k++) {
      let d = '';
      const base = k * Math.max(w, h) * 0.035;
      for (let a = 0; a <= 64; a++) {
        const t = (a / 64) * Math.PI * 2;
        const rr = base * (1 + 0.16 * Math.sin(t * 3 + k * 0.4) + 0.08 * Math.cos(t * 5 + seed));
        d += `${a === 0 ? 'M' : 'L'}${(cx + Math.cos(t) * rr).toFixed(1)} ${(cy + Math.sin(t) * rr).toFixed(1)} `;
      }
      body += `<path d="${d}Z" fill="none" stroke="${k % 5 === 0 ? p.colors[0] : p.ink}" stroke-opacity="${k % 5 === 0 ? 0.9 : 0.35}" stroke-width="${k % 5 === 0 ? 2.2 : 1.1}"/>`;
    }
  } else if (style === 'orbits') {
    for (let k = 0; k < 9; k++) {
      const rad = Math.min(w, h) * (0.08 + k * 0.05);
      body += `<circle cx="${w / 2}" cy="${h / 2}" r="${rad.toFixed(1)}" fill="none" stroke="${p.ink}" stroke-opacity="0.22" stroke-width="1"/>`;
      const t = r() * Math.PI * 2;
      body += `<circle cx="${(w / 2 + Math.cos(t) * rad).toFixed(1)}" cy="${(h / 2 + Math.sin(t) * rad).toFixed(1)}" r="${(5 + r() * 14).toFixed(1)}" fill="${pick()}"/>`;
    }
    body += `<circle cx="${w / 2}" cy="${h / 2}" r="${Math.min(w, h) * 0.06}" fill="${p.colors[0]}"/>`;
  } else if (style === 'stripes') {
    const n = 14;
    for (let k = 0; k < n; k++) {
      const x = (k / n) * w * 1.6 - w * 0.3;
      body += `<path d="M${x.toFixed(1)} ${h} L${(x + w * 0.45).toFixed(1)} 0 L${(x + w * 0.45 + w / n * 0.55).toFixed(1)} 0 L${(x + w / n * 0.55).toFixed(1)} ${h} Z" fill="${k % 3 === 0 ? p.colors[0] : k % 3 === 1 ? p.colors[1 % p.colors.length] : p.ink}" opacity="${k % 3 === 2 ? 0.12 : 0.9}"/>`;
    }
  } else {
    const step = 22;
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        const d = Math.hypot(x - w * 0.62, y - h * 0.4) / Math.hypot(w, h);
        const rad = Math.max(0.6, (1 - d * 1.8) * step * 0.48);
        body += `<circle cx="${x}" cy="${y}" r="${rad.toFixed(2)}" fill="${d < 0.25 ? p.colors[0] : p.ink}" opacity="${d < 0.25 ? 0.95 : 0.5}"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid slice"><rect width="${w}" height="${h}" fill="${p.bg}"/>${body}</svg>`;
}

export function styleForArchetype(archetypeId: string): ArtStyle {
  const map: Record<string, ArtStyle> = {
    'swiss-precision': 'blocks', 'editorial-warmth': 'contour', 'dark-tech-luxe': 'flow', 'neo-brutalist': 'bauhaus', 'quiet-luxury': 'orbits',
    'soft-organic': 'contour', 'playful-pop': 'bauhaus', 'nordic-calm': 'orbits', 'data-dense-pro': 'blocks', 'bold-sport': 'stripes',
    'civic-accessible': 'blocks', 'retro-modern': 'halftone', 'gallery-avant': 'flow',
  };
  return map[archetypeId] ?? 'bauhaus';
}
