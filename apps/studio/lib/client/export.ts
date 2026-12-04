/**
 * Turning a design into everything people paste it into: Figma (editable layers via SVG paste or the DI Figma
 * plugin), SVG, PNG/JPEG, PDF, HTML, a React component, and design tokens.
 */
export interface Layer {
  type: 'frame' | 'text' | 'svg' | 'image';
  name?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  bgImage?: string | null;
  radius?: string;
  stroke?: { w: number; c: string } | null;
  opacity?: number;
  shadow?: string | null;
  clip?: boolean;
  children?: Layer[];
  text?: string;
  lines?: number;
  font?: string;
  size?: number;
  weight?: number;
  italic?: boolean;
  lh?: number;
  ls?: number;
  color?: string;
  align?: string;
  transform?: string;
  svg?: string;
  src?: string;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const transparent = (c?: string) => !c || /rgba\([^)]*,\s*0\)$/.test(c) || c === 'transparent';

function firstGradient(bg?: string | null): { id: string; def: string } | null {
  const m = bg?.match(/(linear|radial)-gradient\(([^]*)\)/);
  if (!m) return null;
  const stops = [...m[2].matchAll(/(rgba?\([^)]+\)|#[0-9a-f]{3,8})\s*([\d.]+%)?/gi)];
  if (stops.length < 2) return null;
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  const st = stops.map((s, i) => `<stop offset="${s[2] ?? `${Math.round((i / (stops.length - 1)) * 100)}%`}" stop-color="${s[1]}"/>`).join('');
  if (m[1] === 'radial') {
    const at = m[2].match(/at\s+([\d.]+)%\s+([\d.]+)%/);
    const cx = at ? Number(at[1]) / 100 : 0.5, cy = at ? Number(at[2]) / 100 : 0.5;
    return { id, def: `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="0.75" fx="${cx}" fy="${cy}">${st}</radialGradient>` };
  }
  const angle = Number(m[2].match(/(-?[\d.]+)deg/)?.[1] ?? 180);
  const rad = ((angle - 90) * Math.PI) / 180;
  const x = Math.cos(rad) / 2, y = Math.sin(rad) / 2;
  return { id, def: `<linearGradient id="${id}" x1="${0.5 - x}" y1="${0.5 - y}" x2="${0.5 + x}" y2="${0.5 + y}">${st}</linearGradient>` };
}

/** Native SVG (real rects, text and vectors, no foreignObject): paste into Figma, Illustrator or Sketch as editable layers. */
export function layersToSvg(root: Layer, width: number, height: number): string {
  const defs: string[] = [];
  const fonts = new Set<string>();
  const out: string[] = [];
  const draw = (n: Layer, depth: number) => {
    const pad = '  '.repeat(depth);
    if (n.type === 'text') {
      fonts.add(n.font ?? '');
      const anchor = n.align === 'center' ? 'middle' : n.align === 'right' || n.align === 'end' ? 'end' : 'start';
      const tx = anchor === 'middle' ? n.x + n.w / 2 : anchor === 'end' ? n.x + n.w : n.x;
      let text = n.text ?? '';
      if (n.transform === 'uppercase') text = text.toUpperCase();
      // Approximate wrapping: split into the rendered number of lines by width share.
      const lines = Math.max(1, n.lines ?? 1);
      const words = text.split(' ');
      const per = Math.ceil(words.length / lines);
      const rows = Array.from({ length: lines }, (_, i) => words.slice(i * per, (i + 1) * per).join(' ')).filter(Boolean);
      const lh = n.lh ?? (n.size ?? 16) * 1.2;
      const baseline = n.y + (lh - (n.size ?? 16)) / 2 + (n.size ?? 16) * 0.8;
      out.push(`${pad}<text x="${tx}" y="${baseline}" font-family="${esc(n.font ?? 'sans-serif')}" font-size="${n.size}" font-weight="${n.weight}"${n.italic ? ' font-style="italic"' : ''}${n.ls ? ` letter-spacing="${n.ls}"` : ''} fill="${n.color}" text-anchor="${anchor}">${rows.map((r, i) => `<tspan x="${tx}" dy="${i ? lh : 0}">${esc(r)}</tspan>`).join('')}</text>`);
      return;
    }
    if (n.type === 'svg' && n.svg) {
      const inner = n.svg.replace(/^<svg/, `<svg x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}"`);
      out.push(pad + inner);
      return;
    }
    if (n.type === 'image' && n.src) {
      out.push(`${pad}<image href="${esc(n.src)}" x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" preserveAspectRatio="xMidYMid slice"/>`);
      return;
    }
    const r = parseFloat(n.radius ?? '0') || 0;
    const grad = firstGradient(n.bgImage);
    if (grad) defs.push(grad.def);
    const fill = grad ? `url(#${grad.id})` : transparent(n.fill) ? null : n.fill;
    const open = `${pad}<g data-name="${esc(n.name ?? 'frame')}"${n.opacity !== undefined && n.opacity < 1 ? ` opacity="${n.opacity}"` : ''}>`;
    out.push(open);
    if (fill || n.stroke) out.push(`${pad}  <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}"${r ? ` rx="${Math.min(r, n.h / 2, n.w / 2)}"` : ''} fill="${fill ?? 'none'}"${n.stroke ? ` stroke="${n.stroke.c}" stroke-width="${n.stroke.w}"` : ''}/>`);
    for (const c of n.children ?? []) draw(c, depth + 1);
    out.push(`${pad}</g>`);
  };
  draw(root, 1);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n<!-- Made with DI Studio. Fonts used: ${[...fonts].filter(Boolean).join(', ')} -->\n<defs>${defs.join('')}</defs>\n${out.join('\n')}\n</svg>`;
}

/** The JSON the DI Figma plugin turns into auto-named frames, real text layers and vectors. */
export function layersToFigmaJson(root: Layer, width: number, height: number, name: string): string {
  return JSON.stringify({ di: 'figma-layers', version: 1, name, width, height, root });
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ATTR: Record<string, string> = { class: 'className', for: 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', colspan: 'colSpan', rowspan: 'rowSpan', crossorigin: 'crossOrigin', 'stroke-width': 'strokeWidth', 'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin', 'fill-rule': 'fillRule', 'clip-rule': 'clipRule', 'stop-color': 'stopColor', 'stop-opacity': 'stopOpacity', 'font-size': 'fontSize', 'font-weight': 'fontWeight', 'font-family': 'fontFamily', 'text-anchor': 'textAnchor', 'stroke-dasharray': 'strokeDasharray', 'stroke-dashoffset': 'strokeDashoffset', 'clip-path': 'clipPath', 'xlink:href': 'xlinkHref', viewbox: 'viewBox', 'xml:space': 'xmlSpace', srcset: 'srcSet', autoplay: 'autoPlay', playsinline: 'playsInline', 'accept-charset': 'acceptCharset', 'http-equiv': 'httpEquiv' };
const camel = (s: string) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

function styleToObject(style: string): string {
  const parts = style.split(';').map((d) => d.trim()).filter(Boolean).map((d) => {
    const i = d.indexOf(':');
    const k = d.slice(0, i).trim();
    const v = d.slice(i + 1).trim();
    return `${k.startsWith('--') ? JSON.stringify(k) : camel(k)}: ${JSON.stringify(v)}`;
  });
  return `{{ ${parts.join(', ')} }}`;
}

function toJsx(node: Node, depth: number): string {
  const pad = '  '.repeat(depth);
  if (node.nodeType === 3) {
    const t = (node.textContent ?? '').replace(/\s+/g, ' ');
    return t.trim() ? pad + t.trim().replace(/[{}<>]/g, (c) => `{'${c}'}`) : '';
  }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  if (tag === 'script' || tag === 'style') return '';
  const attrs = [...el.attributes].filter((a) => !a.name.startsWith('on') && a.name !== 'contenteditable').map((a) => {
    const name = ATTR[a.name] ?? (a.name.startsWith('data-') || a.name.startsWith('aria-') ? a.name : camel(a.name));
    if (a.name === 'style') return `style=${styleToObject(a.value)}`;
    if (a.value === '' && ['hidden', 'disabled', 'checked', 'required', 'selected', 'open', 'multiple', 'autofocus'].includes(a.name)) return name;
    return `${name}=${JSON.stringify(a.value)}`;
  });
  const open = `<${tag}${attrs.length ? ' ' + attrs.join(' ') : ''}`;
  if (VOID.has(tag)) return `${pad}${open} />`;
  const kids = [...el.childNodes].map((c) => toJsx(c, depth + 1)).filter(Boolean);
  if (!kids.length) return `${pad}${open} />`;
  return `${pad}${open}>\n${kids.join('\n')}\n${pad}</${tag}>`;
}

/** A self-contained React component (TSX): markup as JSX, the design's CSS and tokens in one <style>. */
export function htmlToReact(html: string, name = 'Design'): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const css = [...doc.querySelectorAll('style')].filter((s) => !s.hasAttribute('data-di-ui')).map((s) => s.textContent ?? '').join('\n');
  const fonts = [...doc.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')).filter(Boolean);
  const comp = name.replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toUpperCase()) || 'Design';
  const body = [...doc.body.childNodes].map((c) => toJsx(c, 3)).filter(Boolean).join('\n');
  const scripts = [...doc.querySelectorAll('script:not([data-di-bridge])')].map((s) => s.textContent).filter(Boolean);
  return `// ${comp}.tsx, exported from DI Studio.
// Fonts: add ${fonts.map((f) => `<link rel="stylesheet" href="${f}">`).join(' ') || 'none'} to your document head (or use next/font).
${scripts.length ? `// The original design had a small interaction script. Port it to a useEffect if you need it:\n${scripts.map((s) => '//   ' + (s ?? '').trim().split('\n').slice(0, 3).join(' ').slice(0, 200)).join('\n')}\n` : ''}
const css = ${JSON.stringify(css)};

export default function ${comp}() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
${body}
    </>
  );
}
`;
}

/** Design tokens as CSS variables, DTCG-style JSON and a Tailwind v4 @theme block. */
export function tokensFrom(css: string): { css: string; json: string; tailwind: string } {
  const root = css.match(/:root\s*{([^}]*)}/)?.[1] ?? '';
  const vars = [...root.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()] as const);
  const group: Record<string, Record<string, { $value: string; $type?: string }>> = {};
  for (const [k, v] of vars) {
    const g = k.startsWith('color-') || k.startsWith('brand-') || k.startsWith('neutral-') ? 'color' : k.split('-')[0];
    (group[g] ??= {})[k] = { $value: v, ...(g === 'color' ? { $type: 'color' } : g === 'space' || g === 'radius' ? { $type: 'dimension' } : {}) };
  }
  const tw = vars.filter(([k]) => /^(color|font|radius|shadow|text-|space-)/.test(k)).map(([k, v]) => `  --${k.replace(/^space-/, 'spacing-')}: ${v};`);
  return { css, json: JSON.stringify(group, null, 2), tailwind: `@import "tailwindcss";\n\n@theme {\n${tw.join('\n')}\n}\n` };
}

export function download(name: string, data: string | Blob, type = 'text/plain') {
  const blob = typeof data === 'string' ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const dataUrlToBlob = async (url: string) => (await fetch(url)).blob();

export function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'design';
}
