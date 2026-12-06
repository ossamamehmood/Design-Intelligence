/**
 * DI's agent engine: the model designs the whole page from a DESIGN.md reference and the skills, and DI wraps the
 * result (tokens and theme, safety net, generated photos), checks it for invented facts and can swap its theme.
 * Run: npm test (in apps/studio). No network.
 */
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { startMock, type MockServer } from './mock-provider';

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

async function run(models: string[], extra: Record<string, unknown> = {}) {
  const { POST } = await import('../app/api/generate/route');
  const keys = models.map((m, i) => ({ id: `a${i}`, provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: m }));
  const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief: 'Landing page for Brewlab, a specialty coffee roaster in Lahore', kind: 'landing', keys, useFree: false, ...extra }) }));
  const text = await res.text();
  const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  return { events, done: events.find((x) => x.e === 'done')?.d };
}

describe('agent generation', () => {
  test('the model designs the page by default; DI adds tokens, theme, safety net and a reference', async () => {
    const r = await run(['html']);
    assert.ok(r.done, 'done');
    assert.equal(r.done.composed, undefined);
    assert.ok(!r.events.some((x) => x.e === 'draft'), 'no template draft');
    assert.deepEqual(r.done.content, { agent: true });
    assert.ok(r.done.html.includes('id="di-tokens"') && r.done.html.includes('--fill-accent'), 'tokens and theme layer');
    assert.ok(r.done.html.includes('data-di-safe'), 'safety net');
    assert.ok(r.done.reference?.name, 'designed from a DESIGN.md reference');
  });

  test('Best mode races two models: a stalled one does not hold the design up', async () => {
    const t = Date.now();
    const r = await run(['stall', 'html'], { best: true });
    assert.ok(r.done, 'done');
    assert.equal(r.done.model, 'html');
    assert.equal(r.events.filter((x) => x.e === 'model').length, 2, 'both lanes started');
    const firstModel = r.events.findIndex((x) => x.e === 'model');
    const secondModel = r.events.findIndex((x, i) => x.e === 'model' && i > firstModel);
    const firstDelta = r.events.findIndex((x) => x.e === 'delta');
    assert.ok(secondModel < firstDelta, 'the second lane starts before anything streams');
    assert.ok(Date.now() - t < 10_000, `took ${Date.now() - t} ms`);
  });

  test('when every model fails, DI still delivers a composed design, marked as such', async () => {
    const r = await run(['rate', 'quota'], { kind: 'social' });
    assert.ok(r.done, 'done');
    assert.equal(r.done.composed, true);
    assert.match(r.done.model, /composer/);
  });

  test('the system prompt carries the reference, the anti-template brief and the photo contract', async () => {
    const { buildSystemPrompt, kindById } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const { pickReference } = await import('../lib/refs');
    const brief = 'Ledgerly, an AI bookkeeping app for freelancers';
    const plan = planDesign(brief);
    const ref = pickReference(brief, plan, plan.concepts[0], 0);
    assert.ok(ref && !ref.named);
    const sys = buildSystemPrompt(plan, plan.concepts[0], kindById('landing'), {}, ref);
    assert.match(sys, /DESIGN REFERENCE/);
    assert.match(sys, /DON'T TEMPLATE IT/);
    assert.match(sys, /data-di-photo/);
  });
});

describe('references', () => {
  test('a reference named in the brief is used for its look, never for its name', async () => {
    const { namedReference, pickReference, referenceBlock, REFS } = await import('../lib/refs');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    assert.ok(REFS.length > 100);
    assert.equal(namedReference('A landing page for my tea shop, styled like Stripe')?.name.toLowerCase().includes('stripe'), true);
    assert.equal(namedReference('A checkout page that takes Stripe payments'), undefined);
    const brief = 'Portfolio for a photographer, Linear style';
    const plan = planDesign(brief);
    const r = pickReference(brief, plan, plan.concepts[0]);
    assert.equal(r?.named, true);
    assert.match(referenceBlock(r!.card, true), /never use .*name/);
  });

  test('graphic formats learn from brand-led references, never from product UI', async () => {
    const { pickReference } = await import('../lib/refs');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const productUi = /Productivity|Developer|Backend|AI & LLM|Design & Creative/;
    for (const [brief, kind] of [
      ['A poster for a jazz night at Blue Room, Friday 9pm', 'poster'],
      ['Event poster for a techno party in a Berlin warehouse', 'poster'],
      ['Instagram post for Brewlab, a specialty coffee roaster in Lahore', 'social'],
      ['Wedding invitation for Sara and Omar, garden ceremony in Lahore', 'story'],
    ] as const) {
      const plan = planDesign(brief);
      for (let seed = 0; seed < plan.concepts.length; seed++) {
        const r = pickReference(brief, plan, plan.concepts[seed], seed, kind);
        assert.ok(r, `${brief}: a reference`);
        assert.doesNotMatch(r!.card.category, productUi, `${kind} "${brief}" (${plan.concepts[seed].archetypeId}) got ${r!.card.id}`);
      }
    }
  });

  test('dashboards still learn from product UI, and a named reference always wins', async () => {
    const { pickReference } = await import('../lib/refs');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const brief = 'Analytics dashboard for Ledgerly, a bookkeeping app for small cafes';
    const plan = planDesign(brief);
    const r = pickReference(brief, plan, plan.concepts[0], 0, 'dashboard');
    assert.match(r!.card.category + r!.card.id, /Productivity|Developer|Backend|AI|Fintech|Principles|dashboard/);
    const named = 'Jazz night poster, styled like Linear';
    assert.equal(pickReference(named, planDesign(named), planDesign(named).concepts[0], 0, 'poster')?.named, true);
  });

  test('looks and remixes from awesome-claude-design can be asked for by name', async () => {
    const { namedReference } = await import('../lib/refs');
    assert.equal(namedReference('Notes app landing page, inspired by Granola')?.id, 'awesome-claude-design/granola');
    assert.equal(namedReference('Fintech pitch site, Stripe x A24 vibe')?.id, 'awesome-claude-design/stripe-x-a24');
    assert.equal(namedReference('A landing page for my tea shop, styled like Stripe')?.id, 'stripe');
  });
});

describe('agent output', () => {
  test('photos become generated images with a loader; a second pass changes nothing', async () => {
    const { withPhotos } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const c = planDesign('Fernhouse plant shop').concepts[0];
    const page = '<html><head></head><body><img data-di-photo="a monstera on a windowsill, soft light" alt="Monstera" width="800" height="600"></body></html>';
    const once = withPhotos(page, c);
    assert.match(once, /data-di-src="[^"]+"/);
    assert.equal((once.match(/data-di-src=/g) ?? []).length, 1);
    assert.equal(withPhotos(once, c), once);
  });

  test('published pieces flag dates, prices and phone numbers the brief never gave', async () => {
    const { inventedFacts } = await import('../lib/prompt');
    const html = '<h1>The lineup</h1><p>13–15 March 2026 · Tickets Rs 4,500 · call 0300 1234567</p><p>Day 01</p>';
    const found = inventedFacts(html, 'Harbour Lights, a music festival in Karachi');
    assert.ok(found.some((f) => /March/.test(f)) && found.some((f) => /4,500/.test(f)) && found.some((f) => /0300/.test(f)), found.join(' | '));
    assert.deepEqual(inventedFacts('<p>Tickets Rs 4,500</p>', 'Harbour Lights, tickets Rs 4,500'), []);
  });

  test('DI catches made-up offers, hours, stats, addresses and quotes, and leaves sample screens alone', async () => {
    const { inventedFacts, buildSystemPrompt, kindById, GROUNDED } = await import('../lib/prompt');
    const brief = 'Landing page for IronBox, a gym in Dubai Marina';
    const page = `<h1>IronBox</h1><a class="btn">Claim a free session</a><p>Free delivery over AED 45. Use code IRON20 for 20% off.</p>
      <p>Open Monday to Friday, 05:00 to 23:00. Since 2019.</p><p>118 Marina Walk Road</p><p>94% renew after month one</p>
      <p>Rated 4.9/5</p><figure><blockquote>They rebuilt me from an empty bar.</blockquote><figcaption>Sara M., member</figcaption></figure><a href="mailto:x">hello@ironbox.example</a>
      <div class="screen" data-di-sample><div><p>Invoice due 12 Jun</p><b>£8,420</b></div></div>`;
    const found = inventedFacts(page, brief).join(' | ');
    for (const want of [/free session/i, /20% off/, /05:00/, /2019/, /118 Marina/, /94%/, /4\.9\/5/, /customer quote/]) assert.match(found, want);
    assert.match(inventedFacts('<p>Open Monday to Friday, closed Sunday</p>', brief).join(' | '), /Monday to Friday/);
    assert.deepEqual(inventedFacts('<blockquote>A size is a number on a label. We work from your shoulders.</blockquote>', brief), [], "a brand's own statement is not a review");
    assert.doesNotMatch(found, /8,420|12 Jun/, 'sample data inside data-di-sample is not checked');
    // The same words are fine when the brief gives them.
    assert.deepEqual(inventedFacts('<p>Free delivery in Lahore. 20% off this Eid.</p>', 'Bakery post: free delivery in Lahore, 20% off this Eid'), []);
    assert.deepEqual(inventedFacts('<p>Open daily until 11pm</p><dl><dt>Monday to Friday</dt><dd>8am to 11pm</dd></dl>', 'Cafe, open daily 8am until 11pm'), []);
    assert.deepEqual(inventedFacts('<h1>Fresh sourdough, baked in Lahore</h1><a>Order a loaf</a>', 'Crumb & Co bakery in Lahore, now baking sourdough'), []);
    // Every page people publish carries the rule; a product screen may use sample data.
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign(brief);
    for (const k of ['landing', 'social', 'deck', 'email']) {
      assert.ok(GROUNDED.has(k));
      assert.match(buildSystemPrompt(plan, plan.concepts[0], kindById(k)), /Never make up an offer or promotion/);
    }
    assert.doesNotMatch(buildSystemPrompt(plan, plan.concepts[0], kindById('dashboard')), /Never make up an offer/);
  });

  test("each kind of job also gets DI's own pack for it (a deck gets di-slides)", async () => {
    const { buildSystemPrompt, kindById } = await import('../lib/prompt');
    const brain = (await import('../lib/brain.json')).default as { packs: Record<string, string[]> };
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Pitch deck for Northlight, an invoice tracker for freelancers');
    assert.ok(brain.packs['di-slides']?.length && brain.packs['di-diagrams']?.length, 'new packs are in the brain');
    const deck = buildSystemPrompt(plan, plan.concepts[0], kindById('deck'));
    assert.ok(deck.includes(brain.packs['di-slides'][0]), 'deck prompt carries a di-slides rule');
    assert.ok(!buildSystemPrompt(plan, plan.concepts[0], kindById('social')).includes(brain.packs['di-slides'][0]));
  });

  test('a refine sends the model its own design; a theme change swaps tokens and keeps photos', async () => {
    const { finishAgentHtml, forModel, injectTokens, retheme } = await import('../lib/prompt');
    const { planDesign } = await import('../lib/engine/engine.mjs');
    const plan = planDesign('Brewlab coffee roaster');
    const [a, b] = plan.concepts;
    const page = '<!DOCTYPE html><html><head><!-- DI:TOKENS --></head><body><h1>Brewlab</h1><img data-di-photo="coffee beans" alt="" width="600" height="400"></body></html>';
    const done = finishAgentHtml(injectTokens(page, a), a);
    const model = forModel(done);
    assert.ok(model.includes('<!-- DI:TOKENS -->') && !model.includes('di-tokens') && !model.includes('data-di-safe') && !model.includes('data-di-src'));
    const src = done.match(/data-di-src="([^"]+)"/)![1];
    const next = retheme(done, b);
    assert.ok(next.includes(b.css.slice(0, 200)), 'new tokens');
    assert.ok(!next.includes(a.css.slice(0, 200)) || a.css.slice(0, 200) === b.css.slice(0, 200), 'old tokens gone');
    assert.ok(next.includes(src), 'photo kept');
    assert.equal((next.match(/data-di-safe/g) ?? []).length, 1);
  });
});

describe('user references', () => {
  test('only public https pages are fetched', async () => {
    const { safeUrl } = await import('../lib/userRef');
    for (const bad of ['localhost:3000', 'http://127.0.0.1', 'https://10.0.0.1/x', 'https://intranet.corp', 'https://user:pw@site.com', 'https://site.com:8443', 'file:///etc/passwd', 'https://[::1]/']) assert.equal(safeUrl(bad), null, bad);
    assert.equal(safeUrl('stripe.com')?.href, 'https://stripe.com/');
    assert.equal(safeUrl('http://example.org/a')?.protocol, 'https:');
  });

  test('a page becomes a design description: colours, fonts, radius, structure', async () => {
    const { siteGuide } = await import('../lib/userRef');
    const html = `<html><head><title>Acme Cloud</title><meta name="description" content="Ship faster."><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;700&family=Inter" rel="stylesheet"><style>:root{--brand:#ff5a1f;--ink:#0b0b0c}body{font-family:"Space Grotesk",sans-serif;color:#0b0b0c;background:#fafaf7}.btn{border-radius:999px;background:#ff5a1f}.card{border-radius:14px}</style></head><body><header></header><main><section><h1>Deploy in one click</h1></section><section><h2>Built for teams</h2></section></main><footer></footer></body></html>`;
    const g = siteGuide(new URL('https://acme.dev'), html, '.x{color:#ff5a1f}');
    assert.ok(g);
    assert.equal(g!.name, 'Acme Cloud');
    assert.match(g!.guide, /--brand: #ff5a1f/);
    assert.match(g!.guide, /#ff5a1f \(\d+x\)/);
    assert.match(g!.guide, /Space Grotesk/);
    assert.match(g!.guide, /999px/);
    assert.match(g!.guide, /header > main > section > section > footer/);
    assert.match(g!.guide, /h1 "Deploy in one click"/);
  });

  test("a DESIGN.md reference goes into the prompt as the user's look, never their brand", async () => {
    const { resolveUserReference, userReferenceBlock } = await import('../lib/userRef');
    const r = await resolveUserReference({ kind: 'md', value: '---\nname: Midnight Gallery\ncolors:\n  primary: "#111"\n---\n## Overview\nQuiet, dark, lots of space.' }, AbortSignal.timeout(1000));
    assert.equal(r?.name, 'Midnight Gallery');
    const block = userReferenceBlock(r!);
    assert.match(block, /THE USER'S REFERENCE/);
    assert.match(block, /Never copy its brand name/);
    assert.match(block, /Quiet, dark/);
  });
});

describe('agent judging', () => {
  test('whole-page designers lead the free pool; small models go last', async () => {
    const { designRank } = await import('../lib/agentJudge');
    const order = ['poolside/laguna-xs-2.1', 'some/unknown-model', 'baidu/ernie-5.5-flash-preview:free', 'gpt-oss-20b', 'nvidia/nemotron-3.5-super-vl:free'].sort((a, b) => designRank(a) - designRank(b));
    assert.deepEqual(order, ['baidu/ernie-5.5-flash-preview:free', 'nvidia/nemotron-3.5-super-vl:free', 'some/unknown-model', 'poolside/laguna-xs-2.1', 'gpt-oss-20b']);
  });

  test('a misspelled brand or placeholder text costs a design the race', async () => {
    const { judgeWords } = await import('../lib/agentJudge');
    const brief = 'Poster for Harbour Lights, a music festival in Karachi';
    assert.equal(judgeWords('<h1>Harbour Lights</h1><p>Karachi by the sea</p>', brief, 'Harbour Lights').penalty, 0);
    assert.equal(judgeWords('<h1>HARBOUR<br>LIGHTS</h1>', brief, 'Harbour Lights').penalty, 0);
    assert.equal(judgeWords('<h1>Haven Light</h1>', brief, 'Harbour Lights').penalty, 25);
    assert.equal(judgeWords('<h1>Harbour Lights</h1><p>DATE | PLACE | DETAILS</p>', brief, 'Harbour Lights').penalty, 20);
    assert.equal(judgeWords('<h1>Crumb &amp; Co</h1>', 'A post for Crumb & Co bakery', 'Crumb & Co').penalty, 0);
  });
});

describe('copy judge', () => {
  test("the brief's style words printed as copy are caught, real copy is not", async () => {
    const { toneEcho, judgeWords } = await import('../lib/agentJudge');
    const brief = 'Instagram post for Nightjar, a jazz bar in Lisbon, announcing Thursday late sessions with live trios. Moody, warm, a little playful.';
    assert.equal(toneEcho('<p>Nightjar. Thursday nights.</p><p>Moody, warm, a little playful.</p>', brief), 'Moody, warm, a little playful');
    assert.equal(toneEcho('<p>Live trios every Thursday, warm room, late finish.</p>', brief), undefined);
    assert.equal(toneEcho('<h1>Calm skin</h1>', 'Landing page for Oreum. Calm, premium, tactile.'), undefined);
    assert.ok(judgeWords('<h1>Nightjar</h1><p>Moody, warm, a little playful.</p>', brief, 'Nightjar').penalty >= 12);
  });
});

test('invented web addresses and social handles are caught; ones from the brief are fine', async () => {
  const { inventedFacts } = await import('../lib/prompt');
  const brief = 'A poster for Blue Room, a jazz club in Manchester: Friday late session with the Ama Owusu Trio, 9pm.';
  assert.deepEqual(inventedFacts('<h1>Ama Owusu Trio</h1><p>Friday, 9pm</p><p>blueroom.co.uk</p><p>@blueroommcr</p>', brief), ['blueroom.co.uk', '@blueroommcr']);
  assert.deepEqual(inventedFacts('<p>www.kiln.studio/book</p><p>hello@kiln.studio</p><p>@kilnlisbon</p>', 'Kiln, Lisbon. Site kiln.studio, email hello@kiln.studio, Instagram @kilnlisbon'), []);
  assert.deepEqual(inventedFacts('<p>Built with Node.js and Next.js. Version 2.0, 3.5x faster, e.g. on mobile.</p>', 'an app'), []);
});
