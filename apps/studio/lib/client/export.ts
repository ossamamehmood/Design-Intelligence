/**
 * Turning a design into code and files: HTML, a React component, design tokens, downloads. Layer exports (SVG,
 * Figma, Photoshop, Illustrator) live in layers.ts and adobe.ts.
 */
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
  // Every :root block, in order, so the theme layer (fill, radius) overrides the direction's tokens.
  const root = [...css.matchAll(/:root\s*{([^}]*)}/g)].map((m) => m[1]).join('\n');
  const seen = new Map<string, string>();
  for (const m of root.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) seen.set(m[1], m[2].trim());
  const vars = [...seen.entries()];
  const group: Record<string, Record<string, { $value: string; $type?: string }>> = {};
  for (const [k, v] of vars) {
    const g = k.startsWith('color-') || k.startsWith('brand-') || k.startsWith('neutral-') ? 'color' : k.split('-')[0];
    (group[g] ??= {})[k] = { $value: v, ...(g === 'color' ? { $type: 'color' } : g === 'space' || g === 'radius' ? { $type: 'dimension' } : {}) };
  }
  const tw = vars.filter(([k]) => /^(color|font|radius|shadow|text-|space-)/.test(k)).map(([k, v]) => `  --${k.replace(/^space-/, 'spacing-')}: ${v};`);
  return { css, json: JSON.stringify(group, null, 2), tailwind: `@import "tailwindcss";\n\n@theme {\n${tw.join('\n')}\n}\n` };
}

/** The design's token CSS as it ships: the direction's tokens plus the theme layer, read from the finished HTML. */
export const tokenCssOf = (html: string, fallback = '') => html.match(/<style id="di-tokens">([\s\S]*?)<\/style>/)?.[1] ?? fallback;

/**
 * DESIGN.md: a portable, plain-language rules file for the design, so any agent or person can keep building in the
 * same system. Same idea as the open DESIGN.md format: tokens plus the reasons and rules behind them.
 */
export function designMd(p: { brandName: string; kind: string; concept: { title: string; archetype: string; tagline: string; fonts: { display: string; body: string }; palette: Record<string, string>; mode: string } }, tokenCss: string): string {
  const v = (k: string) => [...tokenCss.matchAll(new RegExp(`--${k}:\\s*([^;]+);`, 'g'))].map((m) => m[1].trim()).at(-1) ?? '';
  const fill = v('fill-accent');
  const gradient = fill.startsWith('linear-gradient');
  const c = p.concept;
  const rows = Object.entries(c.palette).map(([k, hex]) => `| ${k} | \`${hex}\` |`).join('\n');
  return `# ${p.brandName} design system

Made with Design Intelligence. Direction: **${c.title}**${c.archetype && c.archetype !== c.title ? ` (${c.archetype})` : ''}. ${c.tagline}

## Colour

Mode: ${c.mode}. Text and surfaces were solved for WCAG AA contrast; keep these pairs together.

| Role | Value |
| --- | --- |
${rows}

Accent fill: ${gradient ? `gradient, \`${fill}\`. Use it on primary buttons, the brand mark and one feature card. Never on body text or large backgrounds.` : 'solid accent. Use it on primary buttons, the brand mark and small highlights. One accent per screen.'}

## Type

- Display: **${c.fonts.display}**, for headlines only. Keep them short and set them large.
- Body: **${c.fonts.body}**, for everything else. 16 to 19 px, line height about 1.6.
- Use the fluid scale tokens (\`--text-*\`); don't invent sizes in between.

## Shape and space

- Corners: \`--radius-sm\` ${v('radius-sm')}, \`--radius-md\` ${v('radius-md')}, \`--radius-lg\` ${v('radius-lg')}, \`--radius-xl\` ${v('radius-xl')}.
- Spacing uses the \`--space-*\` scale. Give sections real air: \`--space-13\` or more between them.

## Rules

1. One idea per section, one primary action per screen.
2. Copy is specific: real numbers, real names, no filler like "unlock" or "seamless".
3. Every text and background pair passes AA. Check at 390, 820 and 1440 px.
4. Motion is short (\`--duration-base\`) and respects reduced motion.

## Tokens

\`\`\`css
${tokenCss.trim()}
\`\`\`
`;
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
