/**
 * Mends the commonest slip free models make in a page's own script: a call left open, as in
 * `list.forEach(item => { ... }` with the closing `);` forgotten. One missing character stops the whole script, so the
 * menu, the FAQ and the scroll reveals all die with it. A script is only touched when it does not parse, and a repair
 * is only kept when the result parses; the code is compiled to check it, never run.
 */

function parses(code: string): boolean {
  try {
    // Compiles only: the function is never called.
    new Function(code);
    return true;
  } catch {
    return false;
  }
}

const STATEMENT = /^(const|let|var|function|class|if|for|while|switch|try|return|async\s+function)\b/;

/** Closes calls still open where a new statement begins, or at the end. Returns the original if no repair parses. */
export function repairJs(code: string): string {
  if (parses(code)) return code;
  let out = '';
  const stack: string[] = [];
  let i = 0;
  let lineStart = true;
  let prev = '';
  let codeEnd = 0; // where the last code (not a comment or space) ends in `out`
  const closeAt = (close: string) => { out = out.slice(0, codeEnd) + close + ';' + out.slice(codeEnd); codeEnd += close.length + 1; };
  const n = code.length;
  while (i < n) {
    const c = code[i];
    const d = code[i + 1];
    if (c === '/' && d === '/') { const e = code.indexOf('\n', i); const end = e < 0 ? n : e; out += code.slice(i, end); i = end; continue; }
    if (c === '/' && d === '*') { const e = code.indexOf('*/', i + 2); const end = e < 0 ? n : e + 2; out += code.slice(i, end); i = end; continue; }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < n && code[j] !== c) { if (code[j] === '\\') j++; if (c !== '`' && code[j] === '\n') break; j++; }
      out += code.slice(i, j + 1); codeEnd = out.length; i = j + 1; prev = c; lineStart = false; continue;
    }
    if (c === '/' && /[(,=:[!&|?{};]|^$/.test(prev)) {
      let j = i + 1;
      let cls = false;
      while (j < n && code[j] !== '\n' && (cls || code[j] !== '/')) { if (code[j] === '\\') j++; else if (code[j] === '[') cls = true; else if (code[j] === ']') cls = false; j++; }
      if (code[j] === '/') { j++; while (/[a-z]/i.test(code[j] ?? '')) j++; out += code.slice(i, j); codeEnd = out.length; i = j; prev = '/'; lineStart = false; continue; }
    }
    if (lineStart && /\S/.test(c)) {
      if (stack[stack.length - 1] === '(' && STATEMENT.test(code.slice(i, i + 20))) {
        // A statement cannot start inside a call's arguments: the call above was left open.
        let close = '';
        while (stack[stack.length - 1] === '(') { stack.pop(); close += ')'; }
        closeAt(close);
      }
      lineStart = false;
    }
    if (c === '(' || c === '{' || c === '[') stack.push(c);
    else if (c === ')' || c === '}' || c === ']') {
      const want = c === ')' ? '(' : c === '}' ? '{' : '[';
      // A brace that closes a block while a call inside it is still open: close the call first.
      if (want === '{') { let close = ''; while (stack[stack.length - 1] === '(' && stack.includes('{')) { stack.pop(); close += ')'; } out += close; if (close) codeEnd = out.length; }
      if (stack[stack.length - 1] === want) stack.pop();
    }
    if (c === '\n') lineStart = true;
    if (/\S/.test(c)) prev = c;
    out += c;
    if (/\S/.test(c)) codeEnd = out.length;
    i++;
  }
  let tail = '';
  while (stack.length) { const o = stack.pop(); tail += o === '(' ? ')' : o === '{' ? '}' : ']'; }
  if (tail) closeAt(tail);
  return parses(out) ? out : code;
}

/** Repairs each inline script DI did not write. Returns the page and how many scripts were mended. */
export function repairScripts(html: string): { html: string; fixed: number } {
  let fixed = 0;
  const out = html.replace(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi, (m, attrs: string | undefined, body: string) => {
    const a = attrs ?? '';
    if (/\bsrc\s*=|data-di-|type\s*=\s*["']?(?!text\/javascript|module)/i.test(a) || !body.trim()) return m;
    const mended = repairJs(body);
    if (mended === body) return m;
    fixed++;
    return `<script${a}>${mended}</script>`;
  });
  return { html: out, fixed };
}
