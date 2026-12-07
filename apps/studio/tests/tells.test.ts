/**
 * The tells of AI-made design (lib/tells.ts): found without rendering, sorted into redline order, scored by the
 * server check and turned into one-pass-at-a-time fixes. Run: npm test (in apps/studio). No network.
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { findTells, hueOf, nextRedlinePass, REDLINE_PASSES } from '../lib/tells';
import { scoreDesign } from '../lib/quality';
import { parseCritique, criticPrompt } from '../lib/critic';
import { finishCss, tidyTransitions } from '../lib/finish';
import { briefSkills } from '../lib/prompt';

const page = (css: string, body: string) => `<!DOCTYPE html><html><head><style>${css}</style></head><body>${body}</body></html>`;

const SLOP = page(
  `.hero{background:linear-gradient(135deg,#7c3aed,#2563eb)} .btn{background:linear-gradient(90deg,#8b5cf6,#ec4899)}
   h1{background:linear-gradient(90deg,#a855f7,#3b82f6);-webkit-background-clip:text;background-clip:text;color:transparent}
   .a{box-shadow:0 0 24px rgba(139,92,246,.5)} .b{box-shadow:0 0 30px rgba(236,72,153,.6)} .c{filter:drop-shadow(0 0 20px #8b5cf6)}
   .blob{filter:blur(80px)} .blob2{filter:blur(60px)}
   .p1{padding:13px 7px} .p2{margin:11px} .p3{gap:15px} .p4{padding:9px 21px}`,
  `<h1>Supercharge your workflow ✨</h1><p>Unlock seamless magic! Try it now! Free forever!</p><span>🚀 Fast</span>`,
);

describe('tells of AI-made design', () => {
  test('hueOf reads hex and rgb, and ignores greys', () => {
    assert.equal(hueOf('#ff0000'), 0);
    assert.equal(hueOf('rgb(0, 0, 255)'), 240);
    assert.equal(hueOf('#808080'), null);
  });

  test('finds the classic tells and sorts them into redline order', () => {
    const tells = findTells(SLOP, 'landing');
    const ids = tells.map((t) => t.id);
    for (const id of ['ai-gradient', 'gradient-text', 'coloured-glow', 'colour-wash', 'emoji-icons', 'sparkle', 'exclamations', 'hype-words', 'off-scale-spacing']) assert.ok(ids.includes(id), `missing ${id}: ${ids.join(', ')}`);
    const order = tells.map((t) => REDLINE_PASSES.indexOf(t.pass));
    assert.deepEqual(order, [...order].sort((a, b) => a - b));
    assert.equal(tells[0].pass, 'spacing');
  });

  test('a calm, specific design has no tells', () => {
    const calm = page('body{font-family:Georgia;padding:24px} h1{font-weight:500;margin:0 0 16px} .card{padding:16px;border:1px solid #e5e5e5}', '<h1>Halden autumn glazes</h1><p>Six stoneware mugs in iron-red and ash glaze, thrown in Bristol.</p>');
    assert.deepEqual(findTells(calm, 'landing'), []);
  });

  test('posters may set heavy, tracked type and gradient text', () => {
    const poster = page('h1{text-transform:uppercase;letter-spacing:.3em;-webkit-background-clip:text} .a{text-transform:uppercase;letter-spacing:.2em} .b{text-transform:uppercase;letter-spacing:.2em} .c{text-transform:uppercase;letter-spacing:.25em}', '<h1>Salt Static</h1>');
    const ids = findTells(poster, 'poster').map((t) => t.id);
    assert.ok(!ids.includes('tracked-caps') && !ids.includes('gradient-text'));
  });

  test('the next redline pass is one pass, in order, with its fix', () => {
    const next = nextRedlinePass(findTells(SLOP, 'landing'))!;
    assert.equal(next.pass, 'spacing');
    assert.match(next.instruction, /^Redline pass 1 of 9 \(spacing\)/);
    assert.match(next.instruction, /keep everything else exactly as it is/);
    assert.equal(nextRedlinePass([]), null);
  });

  test('the server score names each tell and costs points for it', () => {
    const body = '<h1>Halden autumn glazes</h1><p>Six stoneware mugs in iron-red and ash glaze, thrown by hand in Bristol and fired twice. Shop the collection online.</p>';
    const clean = scoreDesign(page('.hero{background:#f5f1ea;display:grid}', body), 'social');
    const slop = scoreDesign(page('.hero{display:grid;background:linear-gradient(135deg,#7c3aed,#2563eb)} .b{background:linear-gradient(90deg,#8b5cf6,#ec4899)}', body + '<p>Supercharge! Unlock! Wow! ✨🚀</p>'), 'social');
    assert.ok(slop.score <= clean.score - 12, `${slop.score} vs ${clean.score}`);
    assert.ok(slop.issues.some((i) => /^Colour: .*gradients/.test(i)));
    assert.ok(slop.issues.some((i) => /^Icons: .*emoji/.test(i)));
  });

  test('the critic is asked to name tells and they are parsed', () => {
    assert.match(criticPrompt(), /purple-to-blue gradients/);
    const c = parseCritique('{"typography":5,"layout":5,"colour":4,"polish":5,"originality":3,"overall":4,"tells":["purple-to-blue gradients","emoji as icons"],"worst":"purple gradient hero","fix":"use one calm surface"}', 'm')!;
    assert.deepEqual(c.tells, ['purple-to-blue gradients', 'emoji as icons']);
    assert.deepEqual(parseCritique('{"overall":6,"worst":"x","fix":"y"}', 'm')!.tells, []);
  });
});

test('the craft floor: layout animation, italic accents in headings and vague proof are named', () => {
  const html = '<style>.a{transition: width .3s}.b{transition: left .2s ease}</style><h1>Make <em>bold</em> things</h1><h2>Ship <i>fast</i></h2><p>Trusted by leading teams worldwide.</p>';
  const ids = findTells(html).map((t) => t.id);
  assert.ok(ids.includes('layout-animation'));
  assert.ok(ids.includes('italic-accent'));
  assert.ok(ids.includes('vague-proof'));
  // A poster may set an italic word; an accordion may ease max-height; one italic heading is a choice, not a habit.
  assert.ok(!findTells(html, 'poster').some((t) => t.id === 'italic-accent'));
  assert.ok(!findTells('<style>.f{transition: max-height .3s}.g{transition: max-height .2s}</style><h1>One <em>word</em></h1>').some((t) => ['layout-animation', 'italic-accent'].includes(t.id)));
});

test('transition: all becomes the cheap properties with the same timing, and lists are left alone', () => {
  const out = tidyTransitions('<style>a{transition: all .3s ease}b{transition: all .2s, color 1s}c{transition-property:all}</style>');
  assert.match(out, /a\{transition: color \.3s ease, background-color \.3s ease,[^}]*transform \.3s ease/);
  assert.doesNotMatch(out, /a\{[^}]*\bwidth\b/);
  assert.match(out, /b\{transition: all \.2s, color 1s\}/);
  assert.match(out, /c\{transition-property:color, background-color/);
  // Inline styles (the Studio's own overlays) are untouched.
  assert.equal(tidyTransitions('<div style="transition:all .1s"></div>'), '<div style="transition:all .1s"></div>');
});

test('the finishing layer settles motion under reduced motion and lets long headings wrap', () => {
  const css = finishCss({ archetypeId: 'swiss', archetype: 'Swiss', mode: 'light' });
  assert.match(css, /prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{animation-duration:\.01ms!important/);
  assert.doesNotMatch(css, /overflow-wrap:break-word/, "the layout guard sizes long headings; breaking words splits them mid-word");
});

test('skills are added by what the brief asks for, and only then', () => {
  const names = (brief: string, kind = 'landing') => briefSkills(brief, kind).map((s) => s.skill);
  assert.deepEqual(names('Landing page for a coffee subscription.'), []);
  assert.deepEqual(names('Product site with a scroll-driven story and parallax'), ['scroll-pointer-motion']);
  assert.deepEqual(names('Launch page with a 3D product viewer for our speaker'), ['blender-to-web']);
  assert.deepEqual(names('Website for an architecture studio with floor plans'), ['blueprint']);
  assert.deepEqual(names('Pricing page like Linear for Tidewell'), ['remix-site']);
  assert.deepEqual(names('Poster with parallax layers', 'poster'), []); // web-only skills stay off print formats
  assert.deepEqual(names('Poster for a new villa development', 'poster'), ['blueprint']);
});
