// A page's own script with one missing `)` stops the menu, the FAQ and the reveals together; DI mends that slip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repairJs, repairScripts } from '../lib/jsRepair';
import { extractHtml } from '../lib/prompt';

const ok = (code: string) => { new Function(code); return true; };

test('a call left open before the next statement is closed where the code ends', () => {
  const src = "document.querySelectorAll('.faq-item').forEach(item => {\n  item.onclick = () => item.classList.toggle('open');\n}\n\n/* reveals */\nconst io = new IntersectionObserver(() => {});";
  const out = repairJs(src);
  assert.ok(ok(out));
  assert.ok(out.includes("toggle('open');\n});\n\n/* reveals */\nconst io"), out);
});

test('a call left open at the end is closed', () => {
  assert.equal(repairJs("el.addEventListener('click', () => {\n  go();\n}\n"), "el.addEventListener('click', () => {\n  go();\n});\n");
});

test('valid scripts, strings, templates and regexes are left exactly as written', () => {
  for (const src of ['const r = /a\\/b(/g; f(r);', 'const s = `x ${a} (`; f(s);', 'foo(1, {a: 2}); // ( not open', "const s = '(';"]) assert.equal(repairJs(src), src);
});

test('a script that cannot be mended is left alone', () => {
  const bad = 'const = = 3;';
  assert.equal(repairJs(bad), bad);
});

test('only inline page scripts are touched, and extractHtml mends them', () => {
  const page = '<html><body><script src="a.js"></script><script type="application/ld+json">{"a":(</script><script data-di-guard>x(</script><script>a.forEach(x => {\n f(x);\n}\n</script></body></html>';
  const r = repairScripts(page);
  assert.equal(r.fixed, 1);
  assert.ok(r.html.includes('<script data-di-guard>x(</script>'));
  assert.ok(r.html.includes('{"a":(</script>'));
  assert.ok(extractHtml('```html\n' + page + '\n```').includes('f(x);\n});'));
});
