import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forRegion, pageCss, readFragment, regionPhotos, regionPrompt, regionSystem, tokenNames } from '../lib/region';
import { restoreAssets, stashAssets } from '../lib/assets';
import { cutoutInputs, lastFileUrl, CUTOUT_SPACES } from '../lib/images/gradio';
import { planDesign } from '../lib/engine/engine.mjs';

const plan = planDesign('A specialty coffee roastery in Lahore called Ember & Oak');
const concept = plan.concepts[0];

test('readFragment keeps one element and drops page wrappers, fences and external scripts', () => {
  const r = readFragment('Sure! Here it is:\n```html\n<!DOCTYPE html><html><body><section class="hero"><h1>Roasted at dawn</h1><script src="https://evil.example/x.js"></script></section></body></html>\n```', '<section class="hero"><h1>Old</h1></section>');
  assert.equal(r.cov, 1);
  assert.equal(r.raw?.html, '<section class="hero"><h1>Roasted at dawn</h1></section>');
});

test('readFragment rejects empty or placeholder answers and marks cut-off ones as partial', () => {
  assert.equal(readFragment('I cannot help with that.', '<h1>x</h1>').cov, 0);
  assert.equal(readFragment('<p>Lorem ipsum dolor sit amet</p>', '<p>x</p>').cov < 0.9, true);
  assert.equal(readFragment('<section><div><div><div><p>Half a reply', '<section></section>').cov < 0.9, true);
  assert.equal(readFragment('<div class="card"><h3>New</h3></div>', '<article><h3>Old</h3></article>').cov, 0.9);
});

test('photos keep their image when the description stays and get a new one when it changes', () => {
  const original = '<figure><img data-di-src="https://image.pollinations.ai/prompt/old?seed=1" data-di-photo="coffee beans on slate" alt="beans" width="800" height="600"></figure>';
  const kept = regionPhotos('<figure class="x"><img data-di-photo="coffee beans on slate" alt="beans" width="800" height="600"></figure>', original, concept);
  assert.match(kept, /data-di-src="https:\/\/image\.pollinations\.ai\/prompt\/old\?seed=1"/);
  const fresh = regionPhotos('<figure><img data-di-photo="a pour-over at golden hour" alt="pour-over" width="800" height="600"></figure>', original, concept);
  assert.match(fresh, /data-di-src="https:\/\/image\.pollinations\.ai\/prompt\//);
  assert.doesNotMatch(fresh, /prompt\/old/);
  assert.match(fresh, /data-di-photo="a pour-over at golden hour"/);
});

test('the element sent to the model has no generated URLs or editing marks', () => {
  const el = forRegion('<img data-di-src="https://x/y" src="blob:abc" class="in" data-di-target="1" contenteditable="true" data-di-photo="p">');
  assert.equal(el, '<img data-di-photo="p">');
});

test('page CSS skips DI tokens and lists the custom properties a fragment can use', () => {
  const html = '<style id="di-tokens">:root{--color-accent:#f00}</style><style>/* c */ .hero{color:var(--ink)} :root{--space-4: 16px}</style>';
  const css = pageCss(html);
  assert.doesNotMatch(css, /color-accent/);
  assert.match(css, /\.hero/);
  assert.deepEqual(tokenNames(css), ['--space-4']);
});

test('region prompts carry the brief, the element, the CSS and the change', () => {
  const sys = regionSystem(plan, concept, ['--color-accent']);
  assert.match(sys, /ONE element/);
  assert.match(sys, /--color-accent/);
  const user = regionPrompt({ brief: 'Coffee', element: '<h1>Hi</h1>', css: '.a{}', instruction: 'Bolder' });
  assert.match(user, /<h1>Hi<\/h1>/);
  assert.match(user, /CHANGE REQUESTED: Bolder/);
});

test('data URL pictures are stashed out of prompts and restored after', () => {
  const pic = `data:image/webp;base64,${'A'.repeat(400)}`;
  const html = `<img src="${pic}"><div style="background:url(${pic})"></div><img src="data:image/png;base64,AAAA">`;
  const s = stashAssets(html);
  assert.equal(s.assets.length, 1);
  assert.equal(s.html, '<img src="di-asset:0"><div style="background:url(di-asset:0)"></div><img src="data:image/png;base64,AAAA">');
  assert.equal(restoreAssets(s.html, s.assets), html);
});

test('cut-out Spaces get the picture in the image input and keep their other defaults', () => {
  const params = [
    { parameter_name: 'images', component: 'Image' },
    { parameter_name: 'resolution', component: 'Textbox' },
    { parameter_name: 'weights_file', component: 'Radio', parameter_default: 'BiRefNet' },
  ];
  const data = cutoutInputs(params, 'data:image/jpeg;base64,AA');
  assert.deepEqual(data, [{ url: 'data:image/jpeg;base64,AA', meta: { _type: 'gradio.FileData' } }, '', 'BiRefNet']);
  assert.ok(CUTOUT_SPACES.length >= 2);
});

test('an image slider answer gives the after picture', () => {
  const out = [[{ url: 'https://s.hf.space/file=before.png' }, { url: 'https://s.hf.space/file=after.png' }]];
  assert.equal(lastFileUrl(out), 'https://s.hf.space/file=after.png');
  assert.equal(lastFileUrl([{ path: '/tmp/x.png', url: 'https://s.hf.space/file=x.png' }]), 'https://s.hf.space/file=x.png');
});

test('a cut-out runs the Space API end to end and only fetches the file from the Space itself', async () => {
  const { cutout, forgetPlans, spaceOrigin } = await import('../lib/images/gradio');
  forgetPlans();
  const origin = spaceOrigin('not-lain/background-removal');
  const seen: string[] = [];
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const u = String(input);
    seen.push(u);
    if (u === `${origin}/gradio_api/info`) return Response.json({ named_endpoints: { '/png': { parameters: [{ parameter_name: 'f', component: 'Image' }] } } });
    if (u === `${origin}/gradio_api/call/png`) {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.data[0].url, 'data:image/jpeg;base64,AAAA');
      return Response.json({ event_id: 'abc123' });
    }
    if (u === `${origin}/gradio_api/call/png/abc123`) return new Response(`event: complete\ndata: [{"path":"/tmp/x.png","url":"${origin}/gradio_api/file=/tmp/x.png"}]\n\n`);
    if (u === `${origin}/gradio_api/file=/tmp/x.png`) return new Response(new Uint8Array([137, 80, 78, 71]), { headers: { 'content-type': 'image/png' } });
    return new Response('no', { status: 404 });
  }) as typeof fetch;
  try {
    const res = await cutout({ id: 'not-lain/background-removal', api: 'png' }, 'data:image/jpeg;base64,AAAA');
    assert.ok(res);
    assert.equal(res!.headers.get('content-type'), 'image/png');
    assert.equal(seen.length, 4);
  } finally {
    globalThis.fetch = real;
  }
});

test('a Space that is out of free GPU time says so', async () => {
  const { cutout, forgetPlans, spaceOrigin, SpaceBusy } = await import('../lib/images/gradio');
  forgetPlans();
  const origin = spaceOrigin('ZhengPeng7/BiRefNet_demo');
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const u = String(input);
    if (u.endsWith('/gradio_api/info')) return Response.json({ named_endpoints: { '/image': { parameters: [{ parameter_name: 'images', component: 'Image' }] } } });
    if (u.endsWith('/call/image')) return Response.json({ event_id: 'e1' });
    if (u.endsWith('/call/image/e1')) return new Response('event: error\ndata: null\n\n');
    return new Response('no', { status: 404 });
  }) as typeof fetch;
  try {
    await assert.rejects(cutout({ id: 'ZhengPeng7/BiRefNet_demo', api: 'image' }, 'data:image/png;base64,AA'), (e) => e instanceof SpaceBusy && e.quota);
    assert.ok(origin.startsWith('https://zhengpeng7-birefnet-demo'));
  } finally {
    globalThis.fetch = real;
  }
});

test("a gateway's paid-model refusal benches that model, never the whole provider", async () => {
  const { classify } = await import('../lib/llm');
  assert.equal(classify(401, '{"error":{"code":"PAID_MODEL_AUTH_REQUIRED","message":"This is a paid model"}}'), 'model');
  assert.equal(classify(403, 'This model requires a paid plan or credits'), 'model');
  assert.equal(classify(401, '{"error":"Invalid API key"}'), 'auth');
  assert.equal(classify(429, 'rate limit'), 'rate');
});
