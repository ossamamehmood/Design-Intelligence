/**
 * Models often write `var(--space-24)` or `var(--leading-tight)` from habit (Tailwind and other scales) when DI's
 * tokens never defined them. A browser treats an undefined variable as "unset", so sections lose their padding and
 * headings fall back to the body's line height: the page looks broken while every check that reads the CSS passes.
 *
 * `fillMissingVars` finds each variable a page uses without a fallback and never defines, and gives it a sensible
 * value from its name (an alias of a DI token when there is one). It also keeps "skip to content" links hidden until
 * they get keyboard focus, a pattern models often get slightly wrong. Deterministic, no model call.
 */

const SECTION = 'clamp(4rem, 3rem + 5vw, 8rem)';
const LEADING: Record<string, string> = { none: '1', tightest: '1', tighter: '1.05', tight: '1.1', snug: '1.25', normal: '1.5', base: '1.55', relaxed: '1.65', loose: '1.8' };
const TRACKING: Record<string, string> = { tightest: '-0.06em', tighter: '-0.04em', tight: '-0.02em', snug: '-0.01em', normal: '0', wide: '0.04em', wider: '0.08em', widest: '0.14em' };
const TEXT: Record<string, string> = {
  '2xs': '0.6875rem', xs: '0.75rem', sm: '0.875rem', base: '1rem', md: '1.0625rem', lg: '1.125rem', xl: '1.25rem', '2xl': '1.5rem', '3xl': '1.875rem', '4xl': 'clamp(2rem, 1.6rem + 1.6vw, 2.5rem)',
  '5xl': 'clamp(2.4rem, 1.8rem + 2.6vw, 3.25rem)', '6xl': 'clamp(2.8rem, 2rem + 3.6vw, 4rem)', '7xl': 'clamp(3.2rem, 2.2rem + 4.6vw, 5rem)', '8xl': 'clamp(3.6rem, 2.4rem + 5.6vw, 6rem)', '9xl': 'clamp(4rem, 2.6rem + 6.6vw, 7.5rem)',
};
const RADIUS: Record<string, string> = { none: '0', xs: '2px', sm: '4px', md: '8px', lg: '12px', xl: '16px', '2xl': '20px', '3xl': '28px', full: '9999px', pill: '9999px', round: '9999px' };
const SHADOW: Record<string, string> = {
  xs: '0 1px 2px rgba(0,0,0,.06)', sm: '0 1px 3px rgba(0,0,0,.08), 0 1px 2px rgba(0,0,0,.05)', md: '0 6px 16px -6px rgba(0,0,0,.14)', lg: '0 16px 40px -14px rgba(0,0,0,.2)',
  xl: '0 28px 60px -20px rgba(0,0,0,.26)', '2xl': '0 40px 90px -30px rgba(0,0,0,.32)',
};
/** Common names for DI colour tokens, so `var(--bg)` or `var(--border-subtle)` resolve to the page's own palette. */
const COLOR_ALIAS: Record<string, string[]> = {
  bg: ['color-canvas'], background: ['color-canvas'], canvas: ['color-canvas'], 'color-bg': ['color-canvas'], 'color-background': ['color-canvas'],
  surface: ['color-surface'], 'color-card': ['color-surface'], card: ['color-surface'],
  text: ['color-text'], fg: ['color-text'], foreground: ['color-text'], 'color-fg': ['color-text'], 'color-foreground': ['color-text'], ink: ['color-text'],
  muted: ['color-text-muted'], 'text-muted': ['color-text-muted'], 'color-muted': ['color-text-muted'],
  accent: ['color-accent'], primary: ['color-accent'], 'color-primary': ['color-accent'], brand: ['color-accent'], 'color-brand': ['color-accent'],
  border: ['color-border-subtle', 'color-border-strong'], 'color-border': ['color-border-subtle', 'color-border-strong'], line: ['color-border-subtle'],
};

const tailwindSpace = (n: number) => `${+(n * 0.25).toFixed(3)}rem`;

/** The value a missing variable gets, or null when its name says nothing safe to guess (it then stays unset). */
export function guessVar(name: string, defined: Set<string>): string | null {
  const n = name.replace(/^--/, '');
  const alias = (cands: string[]) => cands.find((c) => defined.has(`--${c}`));
  // An alias of a token the page defines: --border-subtle -> --color-border-subtle, --bg -> --color-canvas.
  const color = alias([`color-${n}`, ...(COLOR_ALIAS[n] ?? [])]);
  if (color) return `var(--${color})`;
  let m: RegExpMatchArray | null;
  if ((m = n.match(/^(?:space|spacing|sp|gap|s)-(\d+(?:\.\d+)?)$/))) return tailwindSpace(+m[1]);
  if (/^(?:section|space-section|section-space|section-gap|section-pad(?:ding)?|section-y|block-pad(?:ding)?|pad-section)(?:-y)?$/.test(n)) return SECTION;
  if ((m = n.match(/^(?:leading|line-height|lh)-(.+)$/))) return LEADING[m[1]] ?? (TEXT[m[1]] ? (/[4-9]xl/.test(m[1]) ? '1.05' : '1.4') : null);
  if ((m = n.match(/^(?:tracking|letter-spacing|ls)-(.+)$/))) return TRACKING[m[1]] ?? null;
  if ((m = n.match(/^(?:text|font-size|fs|size)-(.+)$/))) return TEXT[m[1]] ?? null;
  if ((m = n.match(/^(?:radius|rounded|r)-(.+)$/))) return RADIUS[m[1]] ?? null;
  if (n === 'radius') return RADIUS.md;
  if ((m = n.match(/^shadow-(.+)$/))) return SHADOW[m[1]] ?? null;
  if (n === 'shadow') return SHADOW.md;
  if (/^(?:container|max-w(?:idth)?|content-width|page-width|wrap|container-max|container-width)$/.test(n)) return '1200px';
  if (/^(?:gutter|page-pad(?:ding)?|pad-x|container-pad(?:ding)?|side-pad)$/.test(n)) return 'clamp(1rem, 4vw, 2.5rem)';
  if ((m = n.match(/^(?:duration|dur|speed)(?:-(.+))?$/))) return ({ fast: '160ms', slow: '600ms', slower: '900ms' } as Record<string, string>)[m[1] ?? ''] ?? '320ms';
  if (/^(?:ease|easing)(?:-.+)?$/.test(n)) return 'cubic-bezier(.2,.7,.2,1)';
  if (/^font(?:-(?:sans|serif|heading|headline|title|body|text|ui))?$/.test(n)) {
    const f = alias(/heading|headline|title|serif/.test(n) ? ['font-display', 'font-body'] : ['font-body', 'font-display']);
    return f ? `var(--${f})` : null;
  }
  if (/^font-(?:mono|code)$/.test(n)) return alias(['font-mono']) ? 'var(--font-mono)' : 'ui-monospace, SFMono-Regular, Menlo, monospace';
  return null;
}

const SKIP_CSS =
  'a[class*="skip"]:not(:focus):not(:focus-visible),a[href="#main"][class*="sr"]:not(:focus){position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip-path:inset(50%)!important;white-space:nowrap!important;border:0!important}';

export function fillMissingVars(html: string): { html: string; filled: string[] } {
  if (html.includes('id="di-vars"')) return { html, filled: [] };
  const defined = new Set<string>();
  for (const m of html.matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  const used = new Set<string>();
  // Only uses with no fallback: `var(--x, 2rem)` already has an answer.
  for (const m of html.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) used.add(m[1]);
  const filled: string[] = [];
  const decls: string[] = [];
  for (const name of used) {
    if (defined.has(name)) continue;
    const v = guessVar(name, defined);
    if (v == null) continue;
    decls.push(`${name}:${v}`);
    filled.push(name);
  }
  const hasSkip = /<a\b[^>]*class=["'][^"']*skip/i.test(html);
  if (!decls.length && !hasSkip) return { html, filled };
  const css = (decls.length ? `:root{${decls.join(';')}}` : '') + (hasSkip ? SKIP_CSS : '');
  // First in <head>, so the page's own rules (and any later definitions) still win.
  const tag = `<style id="di-vars">${css}</style>`;
  const out = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + tag) : tag + html;
  return { html: out, filled };
}
