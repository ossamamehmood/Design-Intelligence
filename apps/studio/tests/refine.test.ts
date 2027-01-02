// A refine edits the page: it keeps the theme and refuses a reply that throws the page away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keepTheme, kept, tokenBlockOf, wantsRebuild, MIN_KEPT } from '../lib/refine';

const THEME = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces"><style id="di-tokens">:root{--color-accent:#c00}</style>';
const PAGE = `<!DOCTYPE html><html><head>${THEME}</head><body><h1>Crumb and Co bakery in Leeds</h1><p>Slow sourdough, buttery croissants and seasonal pastries baked every morning.</p></body></html>`;

test('the page keeps its own theme', () => {
  assert.equal(tokenBlockOf(PAGE), THEME);
  assert.ok(keepTheme('<html><head><!-- DI:TOKENS --></head></html>', THEME).includes('--color-accent:#c00'));
  assert.ok(keepTheme('<html><head><style id="di-tokens">:root{--color-accent:#00f}</style></head></html>', THEME).includes('#c00'));
});

test('a small edit keeps the page; a rewrite does not', () => {
  assert.ok(kept(PAGE, PAGE.replace('Leeds', 'York')) > 0.9);
  assert.ok(kept(PAGE, '<html><body><h1>Acme Cloud</h1><p>Ship software faster with our platform.</p></body></html>') < MIN_KEPT);
});

test('only a request to rebuild or cut may replace much of the page', () => {
  assert.equal(wantsRebuild('make the headline bigger'), false);
  assert.equal(wantsRebuild('improve the design'), false);
  assert.equal(wantsRebuild('completely redesign it'), true);
  assert.equal(wantsRebuild('remove the testimonials'), true);
});
