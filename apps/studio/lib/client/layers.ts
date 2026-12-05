/**
 * The layer model every design-app export shares. public/vendor/di-layers.js reads it from the rendered page; this
 * module turns it into native SVG (Figma, Illustrator and Sketch paste it as editable layers), the DI Figma plugin's
 * JSON, and the flat, paint-ordered operations the Photoshop and Illustrator scripts replay.
 */
export type RGBA = [number, number, number, number];
export interface Row { t: string; x: number; y: number; w: number; b: number }
export interface Shadow { x: number; y: number; blur: number; spread: number; c: RGBA; inset: boolean }
export type Side = 't' | 'r' | 'b' | 'l';
export interface Layer {
  type: 'frame' | 'text' | 'svg' | 'image';
  name?: string;
  tag?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: RGBA | null;
  paint?: string;
  radius?: number[];
  border?: Partial<Record<Side, { w: number; c: RGBA }>> | null;
  opacity?: number;
  shadows?: Shadow[];
  clip?: boolean;
  section?: string | null;
  children?: Layer[];
  // text
  text?: string;
  rows?: Row[];
  font?: string;
  stack?: string;
  size?: number;
  weight?: number;
  italic?: boolean;
  lh?: number;
  ls?: number;
  color?: RGBA;
  align?: string;
  deco?: 'underline' | 'strike' | null;
  // svg / image
  svg?: string;
  src?: string;
  baked?: boolean;
  alt?: string;
}
export interface Page { name: string; width: number; height: number; fill: RGBA; root: Layer }
export interface LayerDoc { title: string; pages: Page[] }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = (v: number) => String(Math.round(v * 100) / 100);
export const hex = (c: RGBA) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const visible = (c?: RGBA | null): c is RGBA => !!c && c[3] > 0.003;

/** One border on all four sides (a stroke), or null when the sides differ. */
export function uniformBorder(b?: Layer['border']): { w: number; c: RGBA } | null {
  if (!b) return null;
  const s = (['t', 'r', 'b', 'l'] as Side[]).map((k) => b[k]);
  if (s.some((v) => !v)) return null;
  const [a] = s as { w: number; c: RGBA }[];
  return s.every((v) => v!.w === a.w && v!.c.join() === a.c.join()) ? a : null;
}

/**
 * Text rows split into blocks a design app can lay out as one point-text layer: rows that share an alignment edge
 * and sit one line-height apart. Inline runs that start mid-line become their own block, so nothing shifts.
 */
export function textBlocks(t: Layer): Array<{ rows: Row[]; ax: number; align: 'left' | 'center' | 'right' }> {
  const rows = t.rows ?? [];
  const align = t.align === 'center' ? 'center' : t.align === 'right' ? 'right' : 'left';
  const edge = (r: Row) => (align === 'center' ? r.x + r.w / 2 : align === 'right' ? r.x + r.w : r.x);
  const lh = t.lh ?? (t.size ?? 16) * 1.2;
  const out: Array<{ rows: Row[]; ax: number; align: 'left' | 'center' | 'right' }> = [];
  for (const r of rows) {
    const cur = out[out.length - 1];
    const prev = cur?.rows[cur.rows.length - 1];
    if (cur && prev && Math.abs(edge(r) - cur.ax) < 2 && Math.abs(r.b - prev.b - lh) < 1.5) cur.rows.push(r);
    else out.push({ rows: [r], ax: edge(r), align: rows.length > 1 ? align : 'left' });
  }
  for (const b of out) if (b.rows.length === 1) { b.align = 'left'; b.ax = b.rows[0].x; }
  return out;
}

function roundedPath(x: number, y: number, w: number, h: number, r: number[]): string {
  const [tl, tr, br, bl] = r;
  return `M${n2(x + tl)} ${n2(y)}H${n2(x + w - tr)}${tr ? `A${n2(tr)} ${n2(tr)} 0 0 1 ${n2(x + w)} ${n2(y + tr)}` : ''}V${n2(y + h - br)}${br ? `A${n2(br)} ${n2(br)} 0 0 1 ${n2(x + w - br)} ${n2(y + h)}` : ''}H${n2(x + bl)}${bl ? `A${n2(bl)} ${n2(bl)} 0 0 1 ${n2(x)} ${n2(y + h - bl)}` : ''}V${n2(y + tl)}${tl ? `A${n2(tl)} ${n2(tl)} 0 0 1 ${n2(x + tl)} ${n2(y)}` : ''}Z`;
}
function shape(x: number, y: number, w: number, h: number, r: number[] = [0, 0, 0, 0], attrs = ''): string {
  if (!r.some(Boolean)) return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"${attrs}/>`;
  if (r.every((v) => v === r[0])) return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${n2(r[0])}"${attrs}/>`;
  return `<path d="${roundedPath(x, y, w, h, r)}"${attrs}/>`;
}
const fillAttrs = (c: RGBA, kind = 'fill') => ` ${kind}="${hex(c)}"${c[3] < 1 ? ` ${kind}-opacity="${n2(c[3])}"` : ''}`;

/** Native SVG: real rects, text rows and vectors, embedded images, clip paths and Figma-style shadows. */
export function layersToSvg(doc: LayerDoc): string {
  const defs: string[] = [];
  const fonts = new Set<string>();
  let id = 0;
  const gap = 120;
  const W = Math.max(...doc.pages.map((p) => p.width));
  const H = doc.pages.reduce((s, p) => s + p.height, 0) + gap * (doc.pages.length - 1);
  const shadowFilter = (n: Layer): string => {
    const list = (n.shadows ?? []).filter((s) => !s.inset);
    if (!list.length) return '';
    const fid = `s${++id}`;
    const pad = Math.max(...list.map((s) => s.blur * 2 + Math.abs(s.x) + Math.abs(s.y) + Math.max(0, s.spread)));
    let body = '<feFlood flood-opacity="0" result="BackgroundImageFix"/>';
    let last = 'BackgroundImageFix';
    list.forEach((s, i) => {
      const r = `effect${i + 1}_dropShadow`;
      body += `<feColorMatrix in="SourceAlpha" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0" result="hardAlpha"/>`;
      if (s.spread) body += `<feMorphology radius="${n2(Math.abs(s.spread))}" operator="${s.spread > 0 ? 'dilate' : 'erode'}" in="SourceAlpha" result="${r}m"/>`;
      body += `<feOffset${s.spread ? ` in="${r}m"` : ''} dx="${n2(s.x)}" dy="${n2(s.y)}"/><feGaussianBlur stdDeviation="${n2(s.blur / 2)}"/><feComposite in2="hardAlpha" operator="out"/>`;
      body += `<feColorMatrix type="matrix" values="0 0 0 0 ${n2(s.c[0] / 255)} 0 0 0 0 ${n2(s.c[1] / 255)} 0 0 0 0 ${n2(s.c[2] / 255)} 0 0 0 ${n2(s.c[3])} 0"/><feBlend mode="normal" in2="${last}" result="${r}"/>`;
      last = r;
    });
    body += `<feBlend mode="normal" in="SourceGraphic" in2="${last}" result="shape"/>`;
    defs.push(`<filter id="${fid}" x="${n2(n.x - pad)}" y="${n2(n.y - pad)}" width="${n2(n.w + pad * 2)}" height="${n2(n.h + pad * 2)}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">${body}</filter>`);
    return ` filter="url(#${fid})"`;
  };
  const draw = (n: Layer, out: string[], pad: string) => {
    if (n.type === 'text') {
      if (!n.color || !n.rows?.length) return;
      fonts.add(n.font ?? '');
      const attrs = `font-family="${esc(n.font ?? 'Arial')}" font-size="${n2(n.size ?? 16)}" font-weight="${n.weight ?? 400}"${n.italic ? ' font-style="italic"' : ''}${n.ls ? ` letter-spacing="${n2(n.ls)}"` : ''}${fillAttrs(n.color)}`;
      out.push(`${pad}<text xml:space="preserve" ${attrs}>${n.rows.map((r) => `<tspan x="${n2(r.x)}" y="${n2(r.b)}">${esc(r.t)}</tspan>`).join('')}</text>`);
      if (n.deco) for (const r of n.rows) {
        const t = Math.max(1, (n.size ?? 16) / 14);
        const y = n.deco === 'underline' ? r.b + (n.size ?? 16) * 0.12 : r.b - (n.size ?? 16) * 0.3;
        out.push(`${pad}<rect x="${n2(r.x)}" y="${n2(y)}" width="${n2(r.w)}" height="${n2(t)}"${fillAttrs(n.color)}/>`);
      }
      return;
    }
    if (n.type === 'svg' && n.svg) {
      out.push(pad + n.svg.replace(/^<svg/, `<svg x="${n2(n.x)}" y="${n2(n.y)}"`).replace(/\s(width|height)="[^"]*"/g, (m, k) => (k === 'width' ? ` width="${n2(n.w)}"` : ` height="${n2(n.h)}"`)));
      return;
    }
    if (n.type === 'image' && n.src) {
      const op = n.opacity !== undefined && n.opacity < 1 ? ` opacity="${n2(n.opacity)}"` : '';
      out.push(`${pad}<image href="${esc(n.src)}" x="${n2(n.x)}" y="${n2(n.y)}" width="${n2(n.w)}" height="${n2(n.h)}" preserveAspectRatio="${n.baked ? 'none' : 'xMidYMid slice'}"${op}><title>${esc(n.alt || n.name || 'Image')}</title></image>`);
      return;
    }
    const kids: string[] = [];
    const r = n.radius ?? [0, 0, 0, 0];
    const stroke = uniformBorder(n.border);
    const filter = shadowFilter(n);
    if (n.paint) {
      kids.push(`${pad}  <image href="${n.paint}" x="${n2(n.x)}" y="${n2(n.y)}" width="${n2(n.w)}" height="${n2(n.h)}" preserveAspectRatio="none"${filter}/>`);
    } else if (visible(n.fill) || stroke || filter) {
      const half = stroke ? stroke.w / 2 : 0;
      if (visible(n.fill) || filter) kids.push(`${pad}  ${shape(n.x, n.y, n.w, n.h, r, (visible(n.fill) ? fillAttrs(n.fill) : ' fill="#ffffff" fill-opacity="0.001"') + filter)}`);
      if (stroke) kids.push(`${pad}  ${shape(n.x + half, n.y + half, n.w - stroke.w, n.h - stroke.w, r.map((v) => Math.max(0, v - half)), ` fill="none" stroke="${hex(stroke.c)}"${stroke.c[3] < 1 ? ` stroke-opacity="${n2(stroke.c[3])}"` : ''} stroke-width="${n2(stroke.w)}"`)}`);
    }
    if (n.border && !stroke && !n.paint) {
      const b = n.border;
      if (b.t) kids.push(`${pad}  <rect x="${n2(n.x)}" y="${n2(n.y)}" width="${n2(n.w)}" height="${n2(b.t.w)}"${fillAttrs(b.t.c)}/>`);
      if (b.b) kids.push(`${pad}  <rect x="${n2(n.x)}" y="${n2(n.y + n.h - b.b.w)}" width="${n2(n.w)}" height="${n2(b.b.w)}"${fillAttrs(b.b.c)}/>`);
      if (b.l) kids.push(`${pad}  <rect x="${n2(n.x)}" y="${n2(n.y)}" width="${n2(b.l.w)}" height="${n2(n.h)}"${fillAttrs(b.l.c)}/>`);
      if (b.r) kids.push(`${pad}  <rect x="${n2(n.x + n.w - b.r.w)}" y="${n2(n.y)}" width="${n2(b.r.w)}" height="${n2(n.h)}"${fillAttrs(b.r.c)}/>`);
    }
    const inner: string[] = [];
    for (const c of n.children ?? []) draw(c, inner, pad + '  ');
    if (!kids.length && !inner.length) return;
    let clip = '';
    if (n.clip && inner.length) {
      const cid = `c${++id}`;
      defs.push(`<clipPath id="${cid}">${shape(n.x, n.y, n.w, n.h, r)}</clipPath>`);
      clip = ` clip-path="url(#${cid})"`;
    }
    const op = n.opacity !== undefined && n.opacity < 1 ? ` opacity="${n2(n.opacity)}"` : '';
    out.push(`${pad}<g id="${esc((n.name ?? 'frame').replace(/\s+/g, '-'))}-${++id}"${op}>`);
    out.push(...kids);
    if (inner.length) out.push(clip ? `${pad}  <g${clip}>` : '', ...inner, clip ? `${pad}  </g>` : '');
    out.push(`${pad}</g>`);
  };
  const body: string[] = [];
  let y = 0;
  for (const p of doc.pages) {
    const out: string[] = [];
    for (const c of p.root.children ?? []) draw(c, out, '    ');
    const name = esc(p.name || doc.title || 'Design');
    body.push(`  <g id="${name.replace(/\s+/g, '-')}"${y ? ` transform="translate(0 ${y})"` : ''}>`, `    <rect width="${p.width}" height="${p.height}"${fillAttrs(p.fill)}/>`, ...out.filter(Boolean), '  </g>');
    y += p.height + gap;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" fill="none">\n<!-- Made with DI Studio. Fonts: ${[...fonts].filter(Boolean).join(', ')} -->\n<defs>${defs.join('')}</defs>\n${body.join('\n')}\n</svg>`;
}

/** The JSON the DI Figma plugin turns into frames, auto-named sections, real text, image fills and effects. */
export function layersToFigmaJson(doc: LayerDoc, name: string): string {
  return JSON.stringify({ di: 'figma-layers', version: 2, name, pages: doc.pages });
}

// Flat operations for the Adobe scripts: paint order, absolute page coordinates, opacity already multiplied in.
export type Op =
  | { k: 'r'; s: number; n: string; x: number; y: number; w: number; h: number; r: number[]; f: RGBA | null; st: { w: number; c: RGBA } | null; o: number; sh: Shadow | null }
  | { k: 'i'; s: number; n: string; x: number; y: number; w: number; h: number; o: number; d: string; e: 'png' | 'jpg' }
  | { k: 'v'; s: number; n: string; x: number; y: number; w: number; h: number; o: number; d: string }
  | { k: 't'; s: number; n: string; x: number; b: number; rows: string[]; w: number; f: string; wt: number; it: boolean; sz: number; lh: number; ls: number; c: RGBA; al: 'left' | 'center' | 'right'; u: boolean; o: number };
export interface FlatPage { name: string; w: number; h: number; bg: RGBA; sections: string[]; ops: Op[] }

const r2 = (v: number) => Math.round(v * 100) / 100;
function clipTo(x: number, y: number, w: number, h: number, c: { x: number; y: number; w: number; h: number } | null) {
  if (!c) return { x, y, w, h };
  const nx = Math.max(x, c.x), ny = Math.max(y, c.y);
  return { x: nx, y: ny, w: Math.min(x + w, c.x + c.w) - nx, h: Math.min(y + h, c.y + c.h) - ny };
}
const dataOf = (url: string): { d: string; e: 'png' | 'jpg' } | null => {
  const m = url.match(/^data:image\/(png|jpe?g);base64,(.+)$/);
  return m ? { e: m[1] === 'png' ? 'png' : 'jpg', d: m[2] } : null;
};

export function flatten(page: Page): FlatPage {
  const ops: Op[] = [];
  const sections: string[] = [];
  const walk = (n: Layer, o: number, clip: { x: number; y: number; w: number; h: number } | null, s: number, top: boolean) => {
    const op = o * (n.opacity ?? 1);
    if (op < 0.01) return;
    const name = (n.name ?? n.type).slice(0, 60);
    if (n.type === 'text') {
      if (!n.color || !n.rows?.length) return;
      for (const b of textBlocks(n)) ops.push({ k: 't', s, n: name, x: r2(b.ax), b: b.rows[0].b, rows: b.rows.map((r) => r.t), w: r2(Math.max(...b.rows.map((r) => r.w))), f: n.font ?? 'Arial', wt: n.weight ?? 400, it: !!n.italic, sz: n.size ?? 16, lh: n.lh ?? 20, ls: n.ls ?? 0, c: n.color, al: b.align, u: n.deco === 'underline', o: r2(op) });
      return;
    }
    if (n.type === 'svg') {
      if (n.svg) ops.push({ k: 'v', s, n: name, x: n.x, y: n.y, w: n.w, h: n.h, o: r2(op), d: n.svg });
      return;
    }
    if (n.type === 'image') {
      const d = n.src ? dataOf(n.src) : null;
      if (d) ops.push({ k: 'i', s, n: n.alt || name, x: n.x, y: n.y, w: n.w, h: n.h, o: r2(op), ...d });
      return;
    }
    if (n.section && s < 0) s = sections.push(n.section) - 1;
    if (!top) {
      const box = clipTo(n.x, n.y, n.w, n.h, clip);
      if (box.w > 0.5 && box.h > 0.5) {
        const cut = box.w < n.w - 0.5 || box.h < n.h - 0.5;
        const r = cut ? [0, 0, 0, 0] : n.radius ?? [0, 0, 0, 0];
        const paint = n.paint ? dataOf(n.paint) : null;
        const stroke = uniformBorder(n.border);
        const shadow = (n.shadows ?? []).find((x) => !x.inset) ?? null;
        if (paint && !cut) ops.push({ k: 'i', s, n: name, x: n.x, y: n.y, w: n.w, h: n.h, o: r2(op), ...paint });
        else if (visible(n.fill) || stroke || shadow) ops.push({ k: 'r', s, n: name, ...box, r, f: visible(n.fill) ? n.fill : null, st: stroke, o: r2(op), sh: shadow });
        if (n.border && !stroke && !paint) {
          const b = n.border;
          const side = (x: number, y: number, w: number, h: number, c: RGBA, nm: string) => {
            const bx = clipTo(x, y, w, h, clip);
            if (bx.w > 0 && bx.h > 0) ops.push({ k: 'r', s, n: `${name} ${nm}`, ...bx, r: [0, 0, 0, 0], f: c, st: null, o: r2(op), sh: null });
          };
          if (b.t) side(n.x, n.y, n.w, b.t.w, b.t.c, 'top border');
          if (b.b) side(n.x, n.y + n.h - b.b.w, n.w, b.b.w, b.b.c, 'bottom border');
          if (b.l) side(n.x, n.y, b.l.w, n.h, b.l.c, 'left border');
          if (b.r) side(n.x + n.w - b.r.w, n.y, b.r.w, n.h, b.r.c, 'right border');
        }
      } else if (n.clip) return;
    }
    const inner = n.clip && !top ? clipTo(n.x, n.y, n.w, n.h, clip) : clip;
    for (const c of n.children ?? []) walk(c, op, inner, s, false);
  };
  walk(page.root, 1, { x: 0, y: 0, w: page.width, h: page.height }, -1, true);
  return { name: page.name, w: page.width, h: page.height, bg: page.fill, sections, ops };
}
