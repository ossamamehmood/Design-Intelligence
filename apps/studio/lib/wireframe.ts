/**
 * Wireframe view: the same design drawn as structure only. Colour, photos, gradients, shadows and brand fonts drop
 * away, so a layout can be judged (or shown to a client) before the look is settled. The design itself is untouched.
 */
export const WIREFRAME_CSS = `*,*::before,*::after{color:#4b5160!important;background-color:transparent!important;background-image:none!important;box-shadow:none!important;text-shadow:none!important;border-color:#c7ccd6!important;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif!important;-webkit-text-fill-color:#4b5160!important;filter:none!important;backdrop-filter:none!important;animation:none!important;transition:none!important}
html,body{background:#f7f8fa!important}
section,header,footer,nav,main,article,aside,figure,[class*=card],[class*=panel]{outline:1px solid #d5d9e2!important;outline-offset:-1px}
img,video,canvas,picture,iframe,[data-di-photo],.ph,.ph-art{background:repeating-linear-gradient(45deg,#e6e9ef 0 10px,#eef0f4 10px 20px)!important;outline:1px dashed #9aa1af!important}
img,video,canvas{opacity:.0!important}
svg *{fill:none!important;stroke:#8d94a3!important}
button,a[class*=btn],a[class*=button],[role=button]{border:1.5px solid #6b7280!important;border-radius:6px!important}`;

export function wireframe(html: string): string {
  const tag = `<style id="di-wireframe">${WIREFRAME_CSS}</style>`;
  if (html.includes('id="di-wireframe"')) return html;
  return /<\/head>/i.test(html) ? html.replace(/<\/head>/i, `${tag}</head>`) : `${tag}${html}`;
}
