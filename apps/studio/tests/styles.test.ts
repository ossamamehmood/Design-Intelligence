import { test } from 'node:test';
import assert from 'node:assert/strict';
import fonts from '../lib/fonts.json';
import { STYLES, FAMILIES, pickStyle, styleBlock, styleById, STYLE_CHOICES } from '../lib/styles';
import { FONT_CHOICES, planDesign } from '../lib/engine/engine.mjs';
import { buildSystemPrompt, kindById } from '../lib/prompt';

const pairingIds = new Set(FONT_CHOICES.map((f) => f.id));

test('the hierarchy has 6 families and 30 styles, each complete', () => {
  assert.equal(FAMILIES.length, 6);
  assert.equal(STYLES.length, 30);
  assert.equal(new Set(STYLES.map((s) => s.id)).size, 30);
  for (const f of FAMILIES) assert.ok(STYLES.filter((s) => s.family === f.id).length >= 4, `${f.id} has at least 4 styles`);
  for (const s of STYLES) {
    assert.equal(new Set(s.pairings).size, 3, `${s.id} has 3 distinct pairings`);
    for (const p of s.pairings) assert.ok(pairingIds.has(p), `${s.id}: pairing ${p} exists`);
    assert.ok(s.do.length >= 3 && s.avoid.length >= 3 && s.refs.length >= 3, `${s.id} has rules and reference cards`);
    assert.ok(/[a-z]-[a-z]/.test(s.base), `${s.id} names an archetype`);
  }
  assert.equal(STYLE_CHOICES.flatMap((f) => f.styles).length, 30);
});

test('briefs that name a style route to it; plain briefs do not', () => {
  const cases: Array<[string, string | null]> = [
    ['Poster for a 1920s art deco gala. Gold and black.', 'art-deco'],
    ['Landing page with a bento grid of features for a notes app.', 'bento'],
    ['Instagram post for a resale shop. Vintage handhelds. Y2K, chrome, acid colours.', 'y2k'],
    ['Poster for a punk all-dayer. Cut-and-paste, photocopied, loud.', 'punk'],
    ['Gig poster, loud, graphic, risograph feel.', 'zine'],
    ['Logo for a mead hall: future medieval, blackletter meets modern.', 'future-medieval'],
    ['Landing page for Kiln, a pottery studio in Lisbon. Warm and hands-on.', null],
    ['Dashboard for a solar farm operator. Calm, premium, clear.', null],
  ];
  for (const [brief, want] of cases) assert.equal(pickStyle(brief)?.id ?? null, want, brief);
});

test('a style steers the plan: its archetype leads and its pairings rank the three concepts', () => {
  for (const s of STYLES) {
    const plan = planDesign('Poster for Acme, a small studio.', { prefs: { archetypes: { [s.base]: 4 }, fontPairings: {}, hues: [] }, mode: s.mode, fontPairingIds: s.pairings });
    assert.equal(plan.concepts[0].archetypeId, s.base, s.id);
    assert.deepEqual(plan.concepts.map((c) => c.fontPairingId), s.pairings, s.id);
    if (s.mode) assert.equal(plan.concepts[0].mode, s.mode, s.id);
  }
});

test('the style block reaches the system prompt', () => {
  const s = styleById('clay')!;
  const plan = planDesign('Landing page for Puff, a savings app for teens. Claymorphism.', { fontPairingIds: s.pairings });
  const sys = buildSystemPrompt(plan, plan.concepts[0], kindById('landing'), { style: styleBlock(s) });
  assert.match(sys, /STYLE: Claymorphism \(Soft\)/);
  assert.match(sys, /Avoid: Hard edges/);
});

test('font catalogue covers every pairing family, measured and tagged', () => {
  const byFamily = new Map(fonts.fonts.map((f) => [f.family, f]));
  for (const p of FONT_CHOICES) {
    for (const fam of [p.display, p.body]) {
      const f = byFamily.get(fam);
      assert.ok(f, `${fam} is in lib/fonts.json`);
      assert.ok(f!.xHeight > 0.3 && f!.xHeight < 0.8, `${fam} x-height measured`);
      assert.ok(f!.widthRatio > 0.25 && f!.widthRatio < 0.8, `${fam} width measured`);
      assert.ok(['serif', 'sans', 'display', 'mono', 'handwriting'].includes(f!.classification), `${fam} classified`);
      assert.ok(f!.scripts.includes('latin'), `${fam} covers latin`);
    }
  }
});

test('Inter budget: Inter stays a minority choice in the pairings', () => {
  const inter = FONT_CHOICES.filter((p) => /^Inter( Tight)?$/.test(p.display) || /^Inter( Tight)?$/.test(p.body));
  assert.ok(inter.length / FONT_CHOICES.length <= 0.2, `${inter.length}/${FONT_CHOICES.length} pairings use Inter`);
  assert.ok(!FONT_CHOICES.some((p) => p.display === 'Inter'), 'Inter is never a display face');
});
