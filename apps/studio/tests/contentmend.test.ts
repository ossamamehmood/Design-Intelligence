// Content slips that make a finished design look broken, mended for every kind of design.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spaceRunTogether, fillEmptyPrices, emptyPriceSlots, briefEcho, dropBriefEcho } from '../lib/contentMend';
import { finishAgentHtml } from '../lib/prompt';
import { scoreDesign } from '../lib/quality';

test('words that run together across inline elements get a space', () => {
  const r = spaceRunTogether('<p><strong>Payroll support</strong><span>Track hours.</span></p>');
  assert.equal(r.html, '<p><strong>Payroll support</strong> <span>Track hours.</span></p>');
  assert.equal(r.fixed, 1);
});

test('joins that are meant to touch, and scripts and styles, are left alone', () => {
  for (const h of ['<p><span>$</span><span>49</span></p>', '<h1><span>Every</span><span>thing</span></h1>', '<p><b>Hi</b> <i>There</i></p>']) assert.equal(spaceRunTogether(h).html, h);
  const code = '<script>var s="<b>a</b><i>B</i>"</script>';
  assert.equal(spaceRunTogether(code).html, code);
});

test('a price slot with only a unit gets honest words, and a card is not mistaken for one', () => {
  const page = '<html lang="en"><body><div class="price-card"><h3>Starter</h3><div class="price"><span>/month</span></div><p class="price-amount"><span>$49</span></p></div></body></html>';
  assert.equal(emptyPriceSlots(page), 1);
  const r = fillEmptyPrices(page);
  assert.equal(r.fixed, 1);
  assert.match(r.html, /<div class="price"><span data-di-mend[^>]*>Custom quote<\/span><\/div>/);
  assert.ok(r.html.includes('$49'));
  const es = fillEmptyPrices(page.replace('lang="en"', 'lang="es"')).html;
  assert.ok(es.includes('<div class="price"></div>') && !es.includes('Custom quote'));
});

test('every finished design gets the mends, and an empty price costs score', () => {
  const page = (price: string) => `<!doctype html><html lang="en"><head><style>.a{color:red}</style></head><body><main><section data-di-section="pricing"><h2>Plans</h2><div class="price">${price}</div><p><strong>Fast</strong><span>Setup in a day.</span></p></section></main></body></html>`;
  const done = finishAgentHtml(page('<span>/mo</span>'), { photos: [] } as never, true);
  assert.ok(done.includes('Custom quote') && done.includes('</strong> <span>'));
  assert.ok(scoreDesign(page('<span>/mo</span>'), 'landing').score < scoreDesign(page('Custom quote'), 'landing').score);
});

test('a photo note written as text becomes a photo, or goes when the photo is already there', async () => {
  const { photoNotes } = await import('../lib/contentMend');
  const lone = photoNotes('<div class="ph" style="height:400px">[photo: roasted beans in a sack]</div>');
  assert.match(lone, /<div class="ph" style="height:400px"><img data-di-photo="roasted beans in a sack"/);
  assert.doesNotMatch(lone, /\[photo/);
  const dup = photoNotes('<div style="height:400px">[photo: roasted beans in a sack]</div><img data-di-src="https://image.pollinations.ai/prompt/roasted%20beans%20in%20a%20sack">');
  assert.doesNotMatch(dup, /<div/);
  assert.equal(photoNotes('<p>Fresh beans [image: a cup] every week</p>'), '<p>Fresh beans  every week</p>');
  assert.equal(photoNotes('<p>No notes here [1]</p>'), '<p>No notes here [1]</p>');
});

const BRIEF = 'Poster for Spit & Sawdust, a punk all-dayer in Bristol with six bands. Cut-and-paste, photocopied, loud.';
const ECHO = '<html><head><style>p{color:red}</style></head><body><h1>SPIT &amp; SAWDUST</h1><p>Six bands. One long day.</p><p>Poster for Spit &amp; Sawdust, a punk all-dayer in Bristol with six bands.</p></body></html>';

test('a brief sentence printed as copy is spotted', () => {
  assert.equal(briefEcho(ECHO, BRIEF), true);
  assert.equal(briefEcho('<p>Six bands. One long day.</p>', BRIEF), false);
});

test('only the echoed line is dropped', () => {
  const out = dropBriefEcho(ECHO, BRIEF);
  assert.equal(briefEcho(out, BRIEF), false);
  assert.ok(out.includes('Six bands. One long day.'));
  assert.ok(out.includes('SPIT &amp; SAWDUST'));
  assert.ok(out.includes('p{color:red}'));
  assert.equal(dropBriefEcho(ECHO, 'Punk poster.'), ECHO);
});
