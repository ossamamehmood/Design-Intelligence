/**
 * DI Composer: models write a small content JSON and DI's section library designs it. These tests run the real
 * /api/generate handler against the mock provider (JSON replies, messy replies, failures) and check the renderer
 * on its own: every job renders a complete page from DI's content alone, so a composed design never fails.
 * Run: npm test (in apps/studio). No network.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { SOCIAL_JSON, startMock, type MockServer } from './mock-provider';

process.env.DI_LEARNING = 'off';
process.env.DI_FREE_KEYLESS = 'off';
process.env.DI_TEST_PIN = '1';
process.env.DI_STALL_MS = '1500';
process.env.DI_FIRST_TOKEN_MS = '3000';

let mock: MockServer;
before(async () => {
  mock = await startMock();
});
after(async () => {
  await mock.close();
});

type Ev = { e: string; d: any };
async function run(models: string[], extra: Record<string, unknown> = {}) {
  const { POST } = await import('../app/api/generate/route');
  const keys = models.map((m, i) => ({ id: `c${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m }));
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: 'Instagram post for Brewlab, a specialty coffee roaster in Lahore', kind: 'social', engine: 'compose', keys, useFree: false, ...extra }) }));
  const text = await res.text();
  const events: Ev[] = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  return { status: res.status, events, done: events.find((x) => x.e === 'done')?.d, error: events.find((x) => x.e === 'error')?.d };
}

describe('composed generation', () => {
  test('a draft arrives first, then the model content rendered by DI', async () => {
    const r = await run(['json']);
    const order = r.events.map((x) => x.e);
    assert.ok(order.indexOf('draft') >= 0 && order.indexOf('draft') < order.indexOf('done'), `draft before done: ${order.join(',')}`);
    assert.equal(r.done.composed, true);
    // The headline is split into words for the load-in; the highlight keeps its word and the sentence reads whole.
    assert.match(r.done.html, /<em class="hl"><span class="w"[^>]*>Guji<\/span><\/em>/);
    assert.match(r.done.html.replace(/<[^>]+>/g, ''), /Ethiopia Guji lands Friday/);
    assert.ok(r.done.html.includes('id="di-tokens"'), 'design system injected');
    assert.equal(r.done.content.headline, SOCIAL_JSON.headline);
    assert.equal(r.done.coverage, 100);
  });

  test('messy JSON (fences, comments, smart quotes, trailing commas) still parses', async () => {
    const r = await run(['json-messy']);
    assert.equal(r.done.content.headline, 'Ethiopia Guji lands Friday');
  });

  test('a failing model is replaced by the next one', async () => {
    const r = await run(['rate', 'quota', 'json'], { engine: 'compose' });
    assert.ok(r.done, 'done');
    assert.equal(r.done.content.cta, 'Pre-order now');
    assert.ok(r.events.some((x) => x.e === 'rotate'), 'rotated');
  });

  test('a reply cut off mid-JSON is closed and used', async () => {
    const r = await run(['json-cut']);
    assert.ok(r.done, 'done');
    assert.equal(r.done.content.eyebrow, SOCIAL_JSON.eyebrow);
  });

  test('when every model fails, DI still delivers a complete design (never an error)', async () => {
    const r = await run(['rate', 'quota', 'prose', 'think']);
    assert.equal(r.error, undefined, `no error event: ${JSON.stringify(r.error)}`);
    assert.ok(r.done, 'done');
    assert.equal(r.done.model, 'composer');
    assert.match(r.done.html, /<\/html>/);
    assert.ok(r.done.html.length > 3000);
  });

  test('a refine edits the content; a dark-mode switch is kept on later refines, a volunteered accent is not', async () => {
    const first = await run(['json']);
    const dark = await run(['json-dark'], { mode: 'refine', html: first.done.html, content: first.done.content, instruction: 'Switch to dark mode' });
    assert.equal(dark.done.content.headline, 'Guji, after dark');
    assert.deepEqual(dark.done.content.style, { mode: 'dark' });
    assert.notEqual(dark.done.html.match(/--color-canvas:[^;]+/)?.[0], first.done.html.match(/--color-canvas:[^;]+/)?.[0], 'canvas colour changed');
    const later = await run(['json'], { mode: 'refine', html: dark.done.html, content: dark.done.content, instruction: 'Tighten the copy' });
    assert.deepEqual(later.done.content.style, { mode: 'dark' }, 'still dark');
    assert.equal(later.done.html.match(/--color-canvas:[^;]+/)?.[0], dark.done.html.match(/--color-canvas:[^;]+/)?.[0]);
  });

  test('freeform jobs (and engine: freeform) still stream HTML', async () => {
    const r = await run(['ok'], { engine: 'freeform' });
    assert.notEqual(r.done.composed, true);
    assert.ok(r.events.some((x) => x.e === 'delta'));
  });
});

describe('content race', () => {
  const cands = async (models: string[]) => {
    const { buildCandidates } = await import('../lib/providers');
    return buildCandidates(models.map((m, i) => ({ id: `r${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m })) as never);
  };
  const msgs = [{ role: 'user' as const, content: 'go' }];

  test('the race widens when the first models hang, so a good one still wins fast', async () => {
    const { raceContent } = await import('../lib/compose/race');
    const t = Date.now();
    const r = await raceContent(await cands(['stall', 'stall', 'json']), 'social', 'sys', msgs, { signal: new AbortController().signal, deadlineMs: 40_000, maxTokens: 2000, widenMs: 300 });
    assert.equal(r.cov, 1);
    assert.ok(Date.now() - t < 5000, `took ${Date.now() - t} ms`);
  });

  test('past the soft deadline a half answer is used instead of waiting on a silent model', async () => {
    const { raceContent } = await import('../lib/compose/race');
    const t = Date.now();
    const r = await raceContent(await cands(['json-half', 'stall']), 'social', 'sys', msgs, { signal: new AbortController().signal, deadlineMs: 40_000, maxTokens: 2000, softMs: 600, widenMs: 60_000 });
    assert.equal(r.cov, 0.5);
    assert.ok(Date.now() - t < 5000, `took ${Date.now() - t} ms`);
  });
});

describe('content race: grace for a better answer', () => {
  const cands = async (models: string[]) => {
    const { buildCandidates } = await import('../lib/providers');
    return buildCandidates(models.map((m, i) => ({ id: `g${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m })) as never);
  };
  const msgs = [{ role: 'user' as const, content: 'go' }];

  test('a barely-good fast answer waits briefly for a complete one still being written', async () => {
    const { raceContent } = await import('../lib/compose/race');
    const t = Date.now();
    const r = await raceContent(await cands(['json-3q', 'json-slow']), 'social', 'sys', msgs, { signal: new AbortController().signal, deadlineMs: 40_000, maxTokens: 2000, good: 0.7, graceMs: 3000 });
    assert.equal(r.cov, 1, 'the complete answer won');
    assert.equal(r.winner?.model, 'json-slow');
    assert.ok(Date.now() - t < 3000, `took ${Date.now() - t} ms`);
  });

  test('the wait is capped: a silent rival does not hold up a usable answer', async () => {
    const { raceContent } = await import('../lib/compose/race');
    const t = Date.now();
    const r = await raceContent(await cands(['json-3q', 'stall']), 'social', 'sys', msgs, { signal: new AbortController().signal, deadlineMs: 40_000, maxTokens: 2000, good: 0.7, graceMs: 500, widenMs: 60_000 });
    assert.equal(r.cov, 0.75);
    assert.ok(Date.now() - t < 2500, `took ${Date.now() - t} ms`);
  });
});

describe('content race: spreading load', () => {
  test('a model already busy with other visitors is skipped for the next best one that is free', async () => {
    const { buildCandidates } = await import('../lib/providers');
    const { raceContent } = await import('../lib/compose/race');
    const { begin, end, BUSY_AT } = await import('../lib/freePool');
    const list = buildCandidates(['stall', 'json'].map((m, i) => ({ id: `l${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m })) as never);
    for (let i = 0; i < BUSY_AT; i++) begin(list[0]);
    const started: string[] = [];
    const t = Date.now();
    try {
      const r = await raceContent(list, 'social', 'sys', [{ role: 'user', content: 'go' }], { signal: new AbortController().signal, deadlineMs: 40_000, maxTokens: 2000, parallel: 1, widenMs: 60_000 }, { start: (c) => started.push(c.model) });
      assert.equal(r.winner?.model, 'json');
      assert.deepEqual(started, ['json'], 'the busy model was not started');
      assert.ok(Date.now() - t < 3000);
    } finally {
      for (let i = 0; i < BUSY_AT; i++) end(list[0]);
    }
  });
});

describe('composer units', () => {
  test('parseJsonLoose repairs what free models send', async () => {
    const { parseJsonLoose } = await import('../lib/compose/content');
    assert.deepEqual(parseJsonLoose('Here you go:\n```json\n{"a": 1, "b": [1, 2,],}\n```'), { a: 1, b: [1, 2] });
    assert.deepEqual(parseJsonLoose('{"a": "line one\nline two"}'), { a: 'line one\nline two' });
    // A value cut off mid-sentence is dropped (DI's default fills it) rather than shown half-written.
    assert.deepEqual(parseJsonLoose('{"a": "whole", "b": {"c": "cut off her'), { a: 'whole', b: {} });
    assert.equal(parseJsonLoose('no json here'), null);
  });

  test('coverage counts the sections a reply filled', async () => {
    const { coverage } = await import('../lib/compose/index');
    assert.equal(coverage('social', { headline: 'x', sub: 'y', cta: 'z', eyebrow: 'w' }), 1);
    assert.equal(coverage('landing', { hero: {}, features: {} }), 0.2);
    assert.equal(coverage('deck', null), 0);
  });

  test('a short deck is not padded with stock slides that could contradict the brief', async () => {
    const { normalizeSlides } = await import('../lib/compose/content');
    const { fallbackSlides } = await import('../lib/compose/fallback');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Pitch deck for Ledgerly, raising a 2M seed');
    const fb = fallbackSlides(plan, 'Pitch deck for Ledgerly', 'deck');
    const seven = Array.from({ length: 7 }, (_, i) => ({ kicker: `K${i}`, title: `Slide ${i}` }));
    assert.equal(normalizeSlides({ slides: seven }, fb, 8).slides.length, 7);
    assert.equal(normalizeSlides({ slides: seven.slice(0, 3) }, fb, 8).slides.length, 5);
  });

  test('long copy is clipped at a word, and overlong proof names are dropped rather than cut', async () => {
    const { clip, normalizeLanding } = await import('../lib/compose/content');
    const { fallbackLanding } = await import('../lib/compose/fallback');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    assert.equal(clip('average review time per standard contract', 36), 'average review time per standard');
    assert.equal(clip('of missed clauses are part of the', 32), 'of missed clauses are part');
    const plan = planDesign('Clearwater, a nonprofit for clean water in Sindh');
    const names = ['Indus Community Trust', 'Sindh Rural Support Foundation Network International', 'Karachi Water Fund', 'Thar Education Network'];
    const l = normalizeLanding({ proof: { label: 'Supported by', names } }, fallbackLanding(plan, 'Clearwater'));
    assert.deepEqual(l.proof.names, ['Indus Community Trust', 'Karachi Water Fund', 'Thar Education Network']);
  });

  test('slop words and emoji are cleaned from model copy', async () => {
    const { normalizeGraphic } = await import('../lib/compose/content');
    const { fallbackGraphic } = await import('../lib/compose/fallback');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Instagram post for Brewlab coffee');
    const g = normalizeGraphic({ headline: 'Unlock a seamless morning ☕', sub: 'x', cta: 'y', eyebrow: 'z' }, fallbackGraphic(plan, 'Brewlab coffee', 'social'));
    assert.doesNotMatch(g.headline, /unlock|seamless|☕/i);
  });

  test('a post never states a price, date or address the brief did not give', async () => {
    const { normalizeGraphic, grounded } = await import('../lib/compose/content');
    const { fallbackGraphic } = await import('../lib/compose/fallback');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const brief = 'Instagram post for Brewlab, a coffee roaster in Lahore, launching Yirgacheffe Konga';
    const plan = planDesign(brief);
    const details = ['Launch: 15 Oct 2025', 'Rs 850 per 250 g bag', '123 Main St, Lahore', 'Roasted in Lahore', 'brewlab.pk'];
    const g = normalizeGraphic({ headline: 'New in from Ethiopia', details }, fallbackGraphic(plan, brief, 'social'), brief);
    assert.deepEqual(g.details, ['Roasted in Lahore', 'brewlab.pk']);
    // Figures the brief does give are kept, however they are written.
    assert.ok(grounded('Rs 1850 for 250g', 'Rs 1,850 for a 250g bag'));
    assert.ok(grounded('Sat 7:30pm', 'doors at 7:30pm'));
    assert.ok(!grounded('Sat 8pm', 'doors at 7:30pm'));
    // The fallback poster invents no date or venue.
    assert.deepEqual(fallbackGraphic(plan, brief, 'poster').details.length, 1);
  });

  test('the brief gives the tagline: "Brewlab, a specialty coffee roaster" -> "A specialty coffee roaster."', async () => {
    const { describe: describeBrand } = await import('../lib/compose/fallback');
    assert.equal(describeBrand('Landing page for Brewlab, a specialty coffee roaster in Lahore. Beans.', 'Brewlab'), 'A specialty coffee roaster in Lahore.');
    assert.equal(describeBrand('Make something nice', 'Brewlab'), '');
  });

  test('every job renders a complete, clean page from DI content alone, for several briefs and directions', async () => {
    const { draft } = await import('../lib/compose/index');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const briefs = ['Landing page for Brewlab, a specialty coffee roaster in Lahore', 'Ledgerly, an AI bookkeeping app for freelancers', 'Northfold, an architecture studio in Oslo', 'مقهى في دبي'];
    for (const brief of briefs)
      for (const kind of ['landing', 'social', 'story', 'poster', 'cover', 'thumbnail', 'linkpreview', 'carousel', 'deck']) {
        const plan = planDesign(brief);
        for (const c of plan.concepts) {
          const html = draft(kind, plan, c, brief);
          assert.match(html, /^<!DOCTYPE html>/i, `${kind} doctype`);
          assert.ok(html.includes('id="di-tokens"'), `${kind} tokens`);
          assert.doesNotMatch(html, /undefined|\[object Object\]|NaN|null<\//, `${kind}/${c.archetypeId} for "${brief}" has junk`);
          if (kind === 'deck' || kind === 'carousel') assert.ok((html.match(/class="di-slide/g) ?? []).length >= 5, `${kind} slides`);
          if (kind === 'landing') for (const s of ['hero', 'features', 'cta', 'footer']) assert.ok(html.includes(`data-di-section="${s}"`), `landing ${s}`);
        }
      }
  });

  test('page language follows the copy: English for "a Persian restaurant", Arabic and right-to-left for Arabic copy', async () => {
    const { draft } = await import('../lib/compose/index');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const en = planDesign('Saffron Table, a Persian restaurant in Toronto');
    assert.match(draft('landing', en, en.concepts[0], 'Saffron Table, a Persian restaurant in Toronto'), /<html lang="en">/);
    const ar = planDesign('مقهى في دبي');
    const { langOf } = await import('../lib/compose/kit');
    assert.equal(ar.direction, 'rtl');
    assert.equal(langOf('مقهى في دبي قهوة مختصة'), 'ar');
    assert.equal(langOf('חנות ספרים בתל אביב'), 'he');
  });

  test('restyle keeps the archetype and fonts while switching to dark', async () => {
    const { restyle } = await import('../lib/compose/index');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Ledgerly, an AI bookkeeping app for freelancers');
    const c = plan.concepts[1];
    const r = restyle('Ledgerly, an AI bookkeeping app for freelancers', c, 1, { mode: 'dark' });
    assert.equal(r.concept.mode, 'dark');
    assert.equal(r.concept.fonts.display, c.fonts.display);
    assert.equal(r.concept.css.match(/--font-display:[^;]+/)?.[0], c.css.match(/--font-display:[^;]+/)?.[0]);
  });
  test('the copy judge prefers specific copy over stock phrases', async () => {
    const { copyScore } = await import('../lib/compose/judge');
    const brief = 'Landing page for Harbour Bakery, a sourdough bakery in Lisbon open from 7am';
    const base = { nav: ['Menu', 'Story', 'Visit', 'Order'], navCta: 'Order now', proof: { label: 'As featured in', names: ['Time Out', 'Lisbon Eats'] } };
    const sharp = { ...base, hero: { eyebrow: 'Sourdough in Lisbon', headline: 'Bread that takes 36 hours', sub: 'Harbour Bakery bakes 400 sourdough loaves in Lisbon every morning, ready from 7am.', cta: 'See the menu' }, features: { items: [{ title: '36-hour ferment', body: 'Slow dough for a crust that cracks.' }, { title: 'Open 7am', body: 'Warm loaves before your first coffee.' }] } };
    const stock = { ...base, hero: { eyebrow: 'Welcome', headline: 'Elevate your bread experience', sub: 'Unlock a seamless, cutting-edge, world-class bakery solution.', cta: 'Learn more' }, features: { items: [{ title: 'Innovative', body: 'Leverage our robust and innovative approach.' }, { title: 'Innovative', body: 'Leverage our robust and innovative approach.' }] } };
    assert.ok(copyScore(sharp, brief) > copyScore(stock, brief) + 0.2, `${copyScore(sharp, brief)} vs ${copyScore(stock, brief)}`);
    assert.equal(copyScore(null, brief), 0);
  });

  test('art direction from the model picks the world, hero and features, and ignores what DI cannot draw', async () => {
    const { compose } = await import('../lib/compose/index');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const brief = 'Stillwater, a yoga retreat on the coast of Portugal';
    const plan = planDesign(brief);
    const c = plan.concepts[0];
    const a = compose('landing', plan, c, brief, { art: { world: 'Waves', hero: 'editorial', features: 'list' } });
    assert.deepEqual([(a.content as any).world, (a.content as any).art], ['waves', { hero: 'editorial', features: 'list' }]);
    assert.match(a.html, /class="hero editorial/);
    const b = compose('landing', plan, c, brief, { art: { world: 'lava-lamp', hero: 'diagonal', features: 'carousel' } });
    assert.equal((b.content as any).world, undefined);
    assert.equal((b.content as any).art, undefined);
  });

  test('a fresh composed landing page keeps only proof the brief gave', async () => {
    const { contentFor } = await import('../lib/compose/index');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const brief = 'Thread & Needle, a tailoring studio in Islamabad';
    const plan = planDesign(brief);
    const raw = {
      hero: { headline: 'Clothes that finally fit you', sub: 'Tailoring in Islamabad.', cta: 'Book a fitting', stats: [{ value: '4.9/5', label: 'from 800 reviews' }, { value: '48h', label: 'turnaround' }] },
      proof: { label: 'Trusted by', names: ['Daraz', 'Khaadi', 'Serena'] },
      stats: { title: 'In numbers', items: [{ value: '12k+', label: 'garments' }, { value: '98%', label: 'happy' }, { value: '15', label: 'years' }] },
      testimonials: { title: 'Clients', items: [{ quote: 'Best fit I ever had.', name: 'Ayesha Khan', role: 'Lawyer' }] },
      pricing: { title: 'Prices', plans: [{ name: 'Hem', price: 'Rs 800', features: ['Free pickup'] }, { name: 'Suit', price: 'Rs 9,000', features: ['Two fittings'] }] },
      cta: { title: 'Book a fitting', body: 'Come in.', cta: 'Book', note: '20% off your first alteration' },
    };
    const c = contentFor('landing', plan, brief, raw) as import('../lib/compose/content').LandingContent;
    assert.equal(c.hero.stats.length, 0);
    assert.equal(c.stats.items.length, 0);
    assert.equal(c.proof.names.length, 0);
    assert.equal(c.testimonials.items.length, 0);
    assert.equal(c.pricing, undefined);
    assert.equal(c.cta.note, undefined);
    // When the brief gives them, they stay.
    const given = contentFor('landing', plan, `${brief}. Hems Rs 800, suits Rs 9,000. Featured in Dawn and Aurora.`, { ...raw, proof: { label: 'As featured in', names: ['Dawn', 'Aurora', 'Vogue'] } }) as import('../lib/compose/content').LandingContent;
    assert.deepEqual(given.pricing?.plans.map((p) => p.price), ['Rs 800', 'Rs 9,000']);
    assert.deepEqual(given.proof.names, ['Dawn', 'Aurora']);
  });
});
