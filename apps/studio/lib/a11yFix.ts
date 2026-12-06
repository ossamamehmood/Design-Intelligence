/**
 * Accessibility auto-fix, the part that needs no rendering: a page language, alt text on images, names for
 * icon-only buttons and links, and a visible keyboard focus ring. The contrast part is measured in the live
 * preview (lib/client/bridge, a11yfix) and arrives here as CSS. Both are deterministic: no model call.
 */

const strip = (s: string) => s.replace(/<svg\b[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, ' ').trim();

export function a11yStatic(html: string): { html: string; fixed: string[] } {
  const fixed: string[] = [];
  let out = html;
  if (/<html(?![^>]*\blang=)[^>]*>/i.test(out)) {
    out = out.replace(/<html(?![^>]*\blang=)([^>]*)>/i, '<html lang="en"$1>');
    fixed.push('page language');
  }
  let alts = 0;
  out = out.replace(/<img\b(?![^>]*\balt=)([^>]*?)(\/?)>/gi, (_m, attrs: string, close: string) => {
    alts++;
    return `<img alt=""${attrs}${close}>`;
  });
  if (alts) fixed.push(`${alts} image${alts > 1 ? 's' : ''} without alt text (marked decorative)`);
  let named = 0;
  out = out.replace(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (m, tag: string, attrs: string, inner: string) => {
    if (/\baria-label(ledby)?=/i.test(attrs) || strip(inner).length > 0) return m;
    const label = attrs.match(/\btitle=["']([^"']+)/i)?.[1] ?? inner.match(/<title>([^<]+)<\/title>/i)?.[1] ?? inner.match(/\balt=["']([^"']+)/i)?.[1];
    if (!label) return m;
    named++;
    return `<${tag} aria-label="${label.replace(/"/g, '&quot;')}"${attrs}>${inner}</${tag}>`;
  });
  if (named) fixed.push(`${named} icon-only control${named > 1 ? 's' : ''} named`);
  if (!/:focus-visible/.test(out)) {
    out = injectStyle(out, 'di-a11y-focus', ':where(a,button,input,select,textarea,[tabindex]):focus-visible{outline:2px solid currentColor;outline-offset:3px}');
    fixed.push('keyboard focus ring');
  }
  return { html: out, fixed };
}

function injectStyle(html: string, id: string, css: string): string {
  const tag = `<style id="${id}">${css}</style>`;
  const re = new RegExp(`<style id="${id}">[\\s\\S]*?</style>`);
  if (re.test(html)) return html.replace(re, tag);
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${tag}</head>`) : tag + html;
}

/** Writes the measured contrast fixes into the design (replacing any earlier ones). */
export function withContrastCss(html: string, css: string): string {
  return css.trim() ? injectStyle(html, 'di-a11y', `/* DI accessibility fix: text colours raised to WCAG AA */\n${css}`) : html;
}
