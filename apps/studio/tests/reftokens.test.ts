// A reference site's CSS read into DI design tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { referenceTokens, cleanFamily, describeTokens, freeFont, fontsUrl, parseColour, tokensCss, tokensFromText } from '../lib/refTokens';

test('font names from build tools are cleaned and mapped to free fonts', () => {
  assert.equal(cleanFamily('__Inter_d65c78'), 'Inter');
  assert.equal(cleanFamily("'inter-var'"), 'Inter');
  assert.equal(cleanFamily('Inter Variable'), 'Inter');
  assert.equal(freeFont('__Geist_a1b2c3'), 'Geist');
  assert.equal(freeFont('sohne-var'), 'Hanken Grotesk');
  assert.equal(freeFont('Circular Std'), 'DM Sans');
  assert.equal(freeFont('Some Private Face'), undefined);
  assert.equal(fontsUrl(['Inter', 'Anton']), 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Anton&display=swap');
});

test('colours in every common notation', () => {
  assert.deepEqual(parseColour('#635bff'), [99, 91, 255]);
  assert.deepEqual(parseColour('rgb(8 9 10)'), [8, 9, 10]);
  assert.deepEqual(parseColour('222.2 47.4% 11.2%'), parseColour('hsl(222.2, 47.4%, 11.2%)'));
  const ok = parseColour('oklch(0.623 0.214 259.815)')!; // Tailwind's blue-500, #3B82F6 give or take a step
  assert.ok(Math.abs(ok[0] - 0x3b) < 20 && Math.abs(ok[2] - 0xf6) < 12, String(ok));
  assert.equal(parseColour('rgba(0,0,0,0.1)'), null);
});

test('a dark product site with hashed fonts (Next.js style)', () => {
  const css = `:root{--color-bg-primary:#08090a;--color-text-primary:#f7f8f8;--color-brand-bg:#5e6ad2;--font-regular:"__Inter_d65c78","__Inter_Fallback_d65c78"}
    body{background:var(--color-bg-primary);color:var(--color-text-primary);font-family:var(--font-regular)}
    .btn{border-radius:8px;background:var(--color-brand-bg)} .card{border-radius:8px} pre{font-family:"Berkeley Mono",monospace}`;
  const t = referenceTokens('<html></html>', css);
  assert.equal(t.mode, 'dark');
  assert.equal(t.canvas, '#08090A');
  assert.equal(t.text, '#F7F8F8');
  assert.equal(t.accent, '#5E6AD2');
  assert.equal(t.body, 'Inter');
  assert.equal(t.mono, 'JetBrains Mono');
  assert.equal(t.radius, 8);
});

test('a utility-first site (HSL channel variables)', () => {
  const css = `:root{--background:0 0% 100%;--foreground:222.2 84% 4.9%;--primary:262 83% 58%;--primary-foreground:210 40% 98%;--radius:0.75rem}
    body{background-color:hsl(var(--background));color:hsl(var(--foreground))} .rounded-lg{border-radius:var(--radius)}`;
  const t = referenceTokens('<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600&display=swap">', css);
  assert.equal(t.mode, 'light');
  assert.equal(t.canvas, '#FFFFFF');
  assert.ok(t.accent && t.accent !== '#FFFFFF');
  assert.equal(t.body, 'Plus Jakarta Sans');
  assert.equal(t.radius, 12);
});

test('a light marketing site with a paid font and an accent only in buttons', () => {
  const css = `html{background:#fff} body{color:#0a2540;font-family:sohne-var,"Helvetica Neue",Arial,sans-serif}
    h1,h2{font-family:sohne-var} .Button--primary{background-color:#635bff;border-radius:4px} a{color:#635bff}`;
  const t = referenceTokens('', css);
  assert.equal(t.accent, '#635BFF');
  assert.equal(t.text, '#0A2540');
  assert.equal(t.body, 'Hanken Grotesk');
  assert.equal(t.fontNames?.[0], 'Sohne');
  assert.match(tokensCss(t), /--font-body: "Hanken Grotesk"/);
});

test('tokens from a written description (an image read by the vision model)', () => {
  const t = tokensFromText(['## Palette', '- Background: #0B0B0F (near-black page)', '- Text: #EDEDF2', '- Primary button and links: #7C5CFF', '## Typography', '- Headings in Söhne, body in Inter, code in JetBrains Mono', '- Corner radius about 12px on cards', 'A small cabin photo sits in the hero.'].join('\n'));
  assert.equal(t.mode, 'dark');
  assert.equal(t.canvas, '#0B0B0F');
  assert.equal(t.text, '#EDEDF2');
  assert.equal(t.accent, '#7C5CFF');
  assert.equal(t.display, 'Hanken Grotesk');
  assert.equal(t.body, 'Inter');
  assert.equal(t.mono, 'JetBrains Mono');
  assert.equal(t.radius, 12);
});

test('lab, lch, oklab and display-p3 colours are read', () => {
  assert.deepEqual(parseColour('lch(48 59.31 288.43)'), [94, 106, 210]);
  assert.deepEqual(parseColour('color(display-p3 1 0 0)'), [255, 0, 0]);
  assert.deepEqual(parseColour('oklab(0.628 0.225 0.126)'), [255, 0, 0]);
  assert.equal(parseColour('lab(50 0 0 / 0.2)'), null);
  const t = referenceTokens('<html><body></body></html>', ':root{--color-bg-primary:lch(2.5 1 282);--color-text-primary:lch(98 0.5 282);--color-brand-bg:lch(48 59.31 288.43)}');
  assert.equal(t.mode, 'dark');
  assert.equal(t.accent, '#5E6AD2');
});

test('light-dark() and color-mix() are read', () => {
  assert.deepEqual(parseColour('light-dark(#ffffff, #08090a)'), [255, 255, 255]);
  assert.deepEqual(parseColour('light-dark(#ffffff, #08090a)', 'dark'), [8, 9, 10]);
  assert.deepEqual(parseColour('color-mix(in srgb, #000000 50%, #ffffff)'), [128, 128, 128]);
  assert.equal(parseColour('color-mix(in srgb, #5e6ad2 20%, transparent)'), null);
});

test('a dark theme switched on by a class on <html> wins over the light defaults', () => {
  const css = `:root{--bg:#ffffff;--fg:#111111;--brand:#5e6ad2} .dark{--bg:#08090a;--fg:#f7f8f8} body{background:var(--bg);color:var(--fg)}`;
  const dark = referenceTokens('<html class="dark">', css);
  assert.equal(dark.mode, 'dark');
  assert.equal(dark.canvas, '#08090A');
  assert.equal(dark.text, '#F7F8F8');
  assert.equal(dark.accent, '#5E6AD2');
  assert.equal(referenceTokens('<html>', css).canvas, '#FFFFFF');
});

test('a site whose theme is set by script still gives its page colour and text', () => {
  // No variables, no body rule: only the theme-color meta and how often colours are used.
  const html = '<html><head><meta name="theme-color" content="#08090a"></head><body></body></html>';
  const css = `.Page_root__x{background:#0f1011}.Layout_main__y{background:#0f1011}.Section_s__z{background:#0f1011}
    .Text_a{color:#f7f8f8}.Text_b{color:#f7f8f8}.Text_c{color:#f7f8f8}.Muted{color:#62666d}`;
  const t = referenceTokens(html, css);
  assert.equal(t.mode, 'dark');
  assert.equal(t.canvas, '#08090A');
  assert.equal(t.text, '#F7F8F8');
});

test('a vivid theme colour is the accent when nothing else names one', () => {
  const t = referenceTokens('<meta name="theme-color" content="#635bff">', 'body{background:#fff;color:#0a2540}');
  assert.equal(t.accent, '#635BFF');
  assert.equal(t.canvas, '#FFFFFF');
});

test('fonts named by build tools with joined words map to the free family; code fonts never become the body', () => {
  assert.equal(freeFont('__GeistSans_3a0388'), 'Geist');
  assert.equal(freeFont('GeistMono'), 'Geist Mono');
  const t = referenceTokens('<html>', `:root{--font-geist-sans:"__GeistSans_3a0388";--font-geist-mono:"__GeistMono_c3aa02"}
    code,pre,.k,.l{font-family:var(--font-geist-mono)} .m{font-family:"GeistMono Fallback"} body{font-family:var(--font-geist-sans)}`);
  assert.equal(t.body, 'Geist');
  assert.equal(t.mono, 'Geist Mono');
});

test('a font stand-in is credited to the site font it replaces, not the first one listed', () => {
  const line = describeTokens({ display: 'Hanken Grotesk', body: 'Inter', fontNames: ['Berkeley Mono', 'Inter Variable', 'Söhne'] });
  assert.match(line, /Hanken Grotesk \(free stand-in for Söhne\)/);
  assert.doesNotMatch(line, /stand-in for Berkeley Mono/);
  // A free font the site did not name and no listed font maps to gets no invented credit.
  assert.equal(describeTokens({ body: 'Newsreader', fontNames: ['Berkeley Mono'] }), 'fonts Newsreader');
});
