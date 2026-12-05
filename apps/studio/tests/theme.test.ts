import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compose, readStyle, restyle } from '../lib/compose';
import { contrast, gradientPartner, resolveFill, themeCss } from '../lib/compose/theme';
import { planDesign } from '../lib/engine/engine.mjs';

const BRIEF = 'Landing page for Voltline, an AI agent platform for logistics teams. Futuristic, bold.';

test('auto fill picks gradient for tech and play, solid for editorial and calm', () => {
  assert.equal(resolveFill(undefined, 'dark-tech-luxe'), 'gradient');
  assert.equal(resolveFill('auto', 'playful-pop'), 'gradient');
  assert.equal(resolveFill(undefined, 'editorial-warmth'), 'solid');
  assert.equal(resolveFill('gradient', 'quiet-luxury'), 'gradient');
  assert.equal(resolveFill('solid', 'dark-tech-luxe'), 'solid');
});

test('the gradient partner keeps button text readable', () => {
  for (const [a, on] of [['#5A5CFF', '#FFFFFF'], ['#E4572E', '#FFFFFF'], ['#9A523C', '#FFFFFF'], ['#F5C400', '#111111'], ['#00A085', '#FFFFFF']]) {
    const b = gradientPartner(a, on);
    assert.match(b, /^#[0-9A-F]{6}$/);
    assert.notEqual(b, a.toUpperCase());
    assert.ok(contrast(b, on) >= 4.5 || contrast(a, on) < 4.5, `${a} → ${b} on ${on}: ${contrast(b, on).toFixed(2)}`);
  }
  assert.equal(gradientPartner('#5A5CFF', '#FFFFFF', '#ff00aa'), '#FF00AA');
});

test('themeCss always defines the fill tokens and only overrides radius when asked', () => {
  const c = planDesign(BRIEF).concepts[0];
  const solid = themeCss(c, { fill: 'solid' });
  assert.match(solid, /--fill-accent: var\(--color-accent\)/);
  assert.doesNotMatch(solid, /--radius-md/);
  const grad = themeCss(c, { fill: 'gradient', radius: 'round' });
  assert.match(grad, /--fill-accent: linear-gradient/);
  assert.match(grad, /--radius-md: 16px/);
  assert.match(grad, /--g-radius-lg: 44px/);
});

test('readStyle keeps theme keys, drops auto and junk', () => {
  assert.deepEqual(readStyle({ fill: 'gradient', radius: 'auto', font: 'fraunces-editorial', accent: '#112233', mode: 'dark', x: 1 }), { fill: 'gradient', font: 'fraunces-editorial', accent: '#112233', mode: 'dark' });
  assert.equal(readStyle({ fill: 'auto', radius: 'auto' }), null);
  assert.equal(readStyle({ font: 'Bad Font!' }), null);
});

test('a restyle keeps every word and applies the theme', () => {
  const plan = planDesign(BRIEF);
  const concept = plan.concepts[0];
  const first = compose('landing', plan, concept, BRIEF, null);
  const style = { fill: 'gradient' as const, radius: 'sharp' as const, font: 'fraunces-editorial', mode: 'light' as const };
  const r = restyle(BRIEF, concept, 0, style);
  const base = { ...(first.content as unknown as Record<string, unknown>) };
  const next = compose('landing', r.plan, r.concept, BRIEF, null, base as never, style);
  assert.equal(r.concept.archetypeId, concept.archetypeId);
  assert.equal(r.concept.fonts.display, 'Fraunces');
  assert.equal(r.concept.mode, 'light');
  assert.deepEqual((next.content as unknown as { hero: unknown }).hero, (first.content as unknown as { hero: unknown }).hero);
  assert.match(next.html, /--fill-accent: linear-gradient/);
  assert.match(next.html, /--radius-md: 2px/);
  assert.deepEqual((next.content as { style?: unknown }).style, style);
});
