// DI's layout library: every direction gets a real blueprint for its canvas shape, three directions differ, and
// dark-only compositions stay out of light designs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BLUEPRINTS, pickBlueprint, shapeOf } from '../lib/blueprints';
import { kindById, buildSystemPrompt } from '../lib/prompt';
import { finishCss, withFinish } from '../lib/finish';

test('canvas kinds and landing pages map to a shape; app screens keep their own structure', () => {
  assert.equal(shapeOf(kindById('social')), 'portrait');
  assert.equal(shapeOf(kindById('thumbnail')), 'landscape');
  assert.equal(shapeOf(kindById('landing')), 'page');
  assert.equal(shapeOf(kindById('dashboard')), null);
});

test('three directions get three different blueprints, and dark-only ones only go to dark designs', () => {
  for (const shape of ['portrait', 'square', 'landscape', 'page'] as const) {
    for (const brand of ['Ember', 'Halden Ceramics', 'Tidewell']) {
      const ids = ['A', 'B', 'C'].map((c) => pickBlueprint(shape, brand, c, 'light').id);
      assert.equal(new Set(ids).size, 3, `${shape} ${brand}: ${ids.join(', ')}`);
      ids.forEach((id) => assert.ok(!BLUEPRINTS.find((b) => b.id === id)!.modes, 'no dark-only blueprint in a light design'));
    }
  }
  const dark = new Set(['Ember', 'Kiln', 'Relay', 'Harbor', 'Nightjar', 'Lumen'].flatMap((b) => ['A', 'B', 'C'].map((c) => pickBlueprint('page', b, c, 'dark').id)));
  assert.ok(dark.has('page-dark-tech'), 'dark pages can get the dark tech layout');
});

test('finishing layer: grain for print-like directions only, added once', () => {
  assert.match(finishCss({ archetypeId: 'editorial-warmth', archetype: 'Warm editorial', mode: 'light' }), /html::after/);
  assert.doesNotMatch(finishCss({ archetypeId: 'swiss-precision', archetype: 'Swiss grid', mode: 'light' }), /html::after/);
  const once = withFinish(withFinish('<html><head></head><body></body></html>', { archetypeId: 'x', archetype: 'x', mode: 'light' }), { archetypeId: 'x', archetype: 'x', mode: 'light' });
  assert.equal(once.match(/data-di-finish/g)!.length, 1);
});
