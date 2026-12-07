/**
 * Mends the CSS slips free models make that silently wreck a whole page. The common one is a value closed with a
 * brace instead of a parenthesis, `gap: var(--space-4};`: the browser reads that brace as the end of the rule, every
 * rule after it shifts, and a nested rule like `.card svg{width:60%}` leaks out to every icon on the page. One model
 * wrote it 19 times in a single page. A stray closing brace or an unclosed rule does the same damage.
 */

/** Repairs one stylesheet: closes parentheses left open at a `;`, `}` or `{`, drops stray closing braces, and
 *  closes rules left open at the end. Strings, comments and url() bodies are copied untouched. */
export function repairCss(css: string): string {
  let out = '';
  let parens = 0; // open ( in the current value or prelude
  let depth = 0; // open { blocks
  let fixes = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    // Comments and strings pass through as they are.
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const stop = end < 0 ? css.length : end + 2;
      out += css.slice(i, stop);
      i = stop - 1;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < css.length && css[j] !== ch && css[j] !== '\n') j += css[j] === '\\' ? 2 : 1;
      out += css.slice(i, j + 1);
      i = j;
      continue;
    }
    // An unquoted url( can hold ; and other punctuation (data URIs): copy it to its closing parenthesis.
    if ((ch === 'u' || ch === 'U') && /^url\(\s*[^"'\s)]/i.test(css.slice(i, i + 6))) {
      const end = css.indexOf(')', i);
      if (end > 0 && !/[{}]/.test(css.slice(i, end))) {
        out += css.slice(i, end + 1);
        i = end;
        continue;
      }
    }
    if (ch === '(') parens++;
    else if (ch === ')') {
      if (parens > 0) parens--;
      else {
        fixes++;
        continue; // a stray ) breaks the declaration it sits in
      }
    } else if (ch === '}' && parens > 0 && stillDeclaring(css, i + 1)) {
      // `var(--space-4};` and `var(--space-8} var(--space-6)`: a brace typed for a parenthesis. What follows is
      // still this declaration (a ; or } comes before any {), so the brace is the missing ).
      out += ')';
      parens--;
      fixes++;
      continue;
    } else if (ch === ';' || ch === '{' || ch === '}') {
      if (parens > 0) {
        // `var(--space-4}` or `calc(1rem + 2px;`: the value ends here, so its parentheses do too.
        out += ')'.repeat(parens);
        fixes += parens;
        parens = 0;
      }
      if (ch === '{') depth++;
      else if (ch === '}') {
        if (depth === 0) {
          fixes++;
          continue; // a stray closing brace would end the next rule early
        }
        depth--;
      }
    }
    out += ch;
  }
  if (parens > 0) out += ')'.repeat(parens);
  if (depth > 0) out += '\n' + '}'.repeat(depth);
  return fixes || depth || parens ? out : css;
}

/** True when the text from `at` reaches a ; or } before a { (it is the rest of a declaration, not a new rule). */
function stillDeclaring(css: string, at: number): boolean {
  for (let j = at; j < css.length; j++) {
    const c = css[j];
    if (c === ';' || c === '}') return true;
    if (c === '{') return false;
  }
  return true;
}

/** Repairs every <style> block of a page. */
export function repairStyles(html: string): { html: string; fixed: number } {
  let fixed = 0;
  const out = html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (all, open: string, css: string, close: string) => {
    const next = repairCss(css);
    if (next === css) return all;
    fixed++;
    return open + next + close;
  });
  return { html: out, fixed };
}
