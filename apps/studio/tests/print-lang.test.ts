import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsPDF } from 'jspdf';
import { BLEED_MM, captureScale, cropMarks, dpiOf, layPrintPages, printSpec, sheetOf } from '../lib/print';
import { applyLang, detectLang, langByCode, languageBlock, scriptOf } from '../lib/lang';
import { KINDS, SLIDE_KINDS, buildSystemPrompt } from '../lib/prompt';

test('print sizes: posters on A3, flyers on A5, cards at 85 x 55 mm, and 300 dpi or better', () => {
  const poster = printSpec('poster', 1240, 1754);
  assert.deepEqual([poster.w, poster.h], [297, 420]);
  assert.ok(dpiOf(1240 * captureScale(poster, 1240), poster.w) >= 300);
  const flyer = printSpec('flyer', 874, 1240);
  assert.deepEqual([flyer.w, flyer.h], [148, 210]);
  assert.ok(dpiOf(874 * captureScale(flyer, 874), flyer.w) >= 300);
  const card = printSpec('card', 1004, 650);
  assert.deepEqual([card.w, card.h], [85, 55]);
  assert.equal(captureScale(card, 1004), 1); // the card canvas is already 300 dpi
  const post = printSpec('social', 1080, 1350); // no paper size: 150 dpi of its pixels
  assert.equal(post.w, 182.9);
});

test('crop marks sit outside the bleed, in line with the trim, two per corner', () => {
  const spec = printSpec('card', 1004, 650);
  const sheet = sheetOf(spec);
  const marks = cropMarks(spec);
  assert.equal(marks.length, 8);
  const trim = { x0: sheet.margin, y0: sheet.margin, x1: sheet.margin + spec.w, y1: sheet.margin + spec.h };
  for (const [x1, y1, x2, y2] of marks) {
    assert.ok(x1 === x2 || y1 === y2, 'straight lines');
    // Every mark stays clear of the trimmed artwork plus its bleed.
    const inside = (x: number, y: number) => x > trim.x0 - BLEED_MM && x < trim.x1 + BLEED_MM && y > trim.y0 - BLEED_MM && y < trim.y1 + BLEED_MM;
    assert.ok(!inside(x1, y1) && !inside(x2, y2), `mark ${[x1, y1, x2, y2]} runs into the bleed`);
    // ...and lines up with a trim edge.
    assert.ok([trim.x0, trim.x1].includes(x1) || [trim.y0, trim.y1].includes(y1));
    assert.ok(x1 >= 0 && y1 >= 0 && x2 <= sheet.w && y2 <= sheet.h);
  }
});

test('a print PDF has one sheet per page at trim plus marks, artwork placed with bleed', () => {
  const spec = printSpec('card', 1004, 650);
  const sheet = sheetOf(spec);
  const pdf = new jsPDF({ unit: 'mm', format: [sheet.w, sheet.h], orientation: 'landscape', compress: false });
  const px = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/yQALCAABAAEBAREA/8wABgAQEAX/2gAIAQEAAD8A0s8g/9k=';
  const placed: number[][] = [];
  const spy = Object.assign(pdf, { addImage: (...a: unknown[]) => (placed.push(a.slice(2, 6) as number[]), pdf) });
  layPrintPages(spy as never, spec, [{ url: px, format: 'JPEG', trimPx: 1004 }, { url: px, format: 'JPEG', trimPx: 1004 }], 'kite');
  assert.equal(pdf.getNumberOfPages(), 2);
  assert.equal(Math.round(pdf.internal.pageSize.getWidth()), Math.round(sheet.w));
  assert.deepEqual(placed[0], [sheet.margin - BLEED_MM, sheet.margin - BLEED_MM, spec.w + 6, spec.h + 6]);
  const raw = pdf.output();
  assert.match(raw, /300 dpi · 3 mm bleed/);
});

test('languages: script detection, named languages and the Urdu/Persian split', () => {
  assert.equal(scriptOf('Hello world'), 'latin');
  assert.equal(scriptOf('مرحبا بالعالم'), 'arabic');
  assert.equal(scriptOf('東京の夜はきれいです'), 'kana'); // kanji with kana reads as Japanese
  assert.equal(scriptOf('北京欢迎你'), 'han');
  assert.equal(detectLang('A poster for a jazz night in Japanese')?.code, 'ja');
  assert.equal(detectLang('Landing page, Arabic copy, for a Dubai bakery')?.code, 'ar');
  assert.equal(detectLang('Menu card in traditional Chinese')?.code, 'zh-Hant');
  assert.equal(detectLang('ایک کافی شاپ کا پوسٹر جو لاہور میں ہے')?.code, 'ur');
  assert.equal(detectLang('پوستر برای یک کافه در تهران')?.code, 'fa');
  assert.equal(detectLang('카페 포스터')?.code, 'ko');
  assert.equal(detectLang('A landing page for a Berlin bakery'), null);
});

test('applyLang sets lang and dir and puts the script face behind the direction fonts', () => {
  const page = `<!DOCTYPE html><html lang="en"><head><style id="di-tokens">:root{--font-display:'Fraunces', serif;--font-body:'Inter', sans-serif}</style></head><body><h1>x</h1></body></html>`;
  const ar = applyLang(page, langByCode('ar'));
  assert.match(ar, /<html lang="ar" dir="rtl">/);
  assert.match(ar, /--font-display:'Fraunces', 'Noto Kufi Arabic', serif/);
  assert.match(ar, /--font-body:'Inter', 'Noto Sans Arabic', sans-serif/);
  assert.match(ar, /fonts\.googleapis\.com\/css2\?family=Noto\+Kufi\+Arabic/);
  assert.ok(ar.indexOf('id="di-lang"') > ar.indexOf('id="di-tokens"'), 'after the tokens so it wins');
  assert.equal(applyLang(ar, langByCode('ar')), ar, 'idempotent');
  const ja = applyLang(page, langByCode('ja'));
  assert.match(ja, /<html lang="ja">/);
  assert.match(ja, /line-break:strict/);
  assert.equal(applyLang(page, null), page);
  assert.equal(applyLang(page, langByCode('en')), page);
});

test('the designer gets the script rules: RTL mirroring, no tracking on Arabic, CJK line rules', () => {
  const ar = languageBlock(langByCode('ar'));
  assert.match(ar, /mirror the whole layout/);
  assert.match(ar, /never letter-space/);
  assert.match(languageBlock(langByCode('ja')), /full-width punctuation/);
  assert.match(languageBlock(langByCode('ko')), /keep-all/);
  assert.equal(languageBlock(null), '');
});

test('new formats are registered with their sizes, and slide formats are told every slide size', () => {
  const by = (id: string) => KINDS.find((k) => k.id === id)!;
  assert.deepEqual([by('appstore').width, by('appstore').height], [645, 1398]); // x2 = 1290 x 2796
  assert.deepEqual([by('card').width, by('card').height], [1004, 650]);
  assert.deepEqual([by('flyer').width, by('flyer').height], [874, 1240]);
  assert.deepEqual([by('infographic').width, by('infographic').height], [1200, 2400]);
  assert.ok(SLIDE_KINDS.has('appstore') && SLIDE_KINDS.has('card'));
});

void buildSystemPrompt;

test('scene inputs: IC-Light params filled by name, sizes snapped to 64', async () => {
  const { sceneInputs, sceneSize, sceneSpaces, scenePrompt } = await import('../lib/images/scene');
  const names = ['input_fg', 'prompt', 'image_width', 'image_height', 'num_samples', 'seed', 'steps', 'a_prompt', 'n_prompt', 'cfg', 'highres_scale', 'highres_denoise', 'lowres_denoise', 'bg_source'];
  const params = names.map((n) => ({ parameter_name: n, label: n === 'num_samples' ? 'Images' : n === 'bg_source' ? 'Lighting Preference' : n, parameter_default: n === 'cfg' ? 2 : 0.5 }));
  const out = sceneInputs(params, { image: 'data:image/jpeg;base64,AA', prompt: 'on marble', width: 768, height: 1024, seed: 7 });
  assert.deepEqual(out[0], { url: 'data:image/jpeg;base64,AA', meta: { _type: 'gradio.FileData' } });
  assert.equal(out[1], 'on marble');
  assert.deepEqual(out.slice(2, 7), [768, 1024, 1, 7, 25]);
  assert.match(String(out[7]), /quality/);
  assert.match(String(out[8]), /watermark/);
  assert.equal(out[9], 2);
  assert.equal(out[13], 'None');
  assert.deepEqual(sceneSize(1080, 1350), { width: 832, height: 1024 });
  assert.deepEqual(sceneSize(100, 100), { width: 256, height: 256 });
  assert.equal(sceneSpaces({ DI_SCENE_SPACES: 'a/b:relight, bad space' })[0].api, 'relight');
  assert.equal(sceneSpaces({})[0].id, 'lllyasviel/IC-Light');
  assert.match(scenePrompt(''), /stone/);
});

test('a Space with built-in inputs is still called when its /info is unreadable (Gradio 4)', async () => {
  const { callSpace, forgetPlans } = await import('../lib/images/gradio');
  const { SCENE_SPACES, sceneInputs } = await import('../lib/images/scene');
  forgetPlans();
  const real = globalThis.fetch;
  const seen: string[] = [];
  let sent: unknown[] = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    seen.push(`${init?.method ?? 'GET'} ${url}`);
    if (url.endsWith('/info')) return new Response('<html>app</html>', { status: 200, headers: { 'content-type': 'text/html' } });
    if (url.endsWith('/upload')) return Response.json(['/tmp/gradio/abc/input.png']);
    if (url.endsWith('/call/process_relight')) return (sent = JSON.parse(String(init!.body)).data), Response.json({ event_id: 'ev1' });
    if (url.endsWith('/call/process_relight/ev1')) return new Response('event: complete\ndata: [{"url":"https://lllyasviel-ic-light.hf.space/file=a.png"},[{"image":{"url":"https://lllyasviel-ic-light.hf.space/file=b.png"}}]]\n\n');
    return new Response('', { status: 404 });
  }) as typeof fetch;
  try {
    const out = await callSpace(SCENE_SPACES[0], (p) => sceneInputs(p, { image: 'data:image/png;base64,AA', prompt: 'on marble', width: 512, height: 640, seed: 3 }));
    assert.ok(out, 'called');
    assert.ok(seen.includes('POST https://lllyasviel-ic-light.hf.space/call/process_relight'), seen.join('\n'));
    assert.equal(sent.length, 14);
    assert.ok(seen.includes('POST https://lllyasviel-ic-light.hf.space/upload'), 'the picture is uploaded first');
    assert.equal((sent[0] as { path?: string }).path, '/tmp/gradio/abc/input.png');
    assert.equal(sent[1], 'on marble');
    assert.equal(sent[13], 'None');
  } finally {
    globalThis.fetch = real;
    forgetPlans();
  }
});

test('file URLs from a Gradio 4 answer are made absolute on the Space', async () => {
  const { spaceFileUrl, lastFileUrl } = await import('../lib/images/gradio');
  const sp = { id: 'lllyasviel/IC-Light' };
  assert.equal(spaceFileUrl(sp, '/file=/tmp/a.png'), 'https://lllyasviel-ic-light.hf.space/file=/tmp/a.png');
  assert.equal(spaceFileUrl(sp, 'http://lllyasviel-ic-light.hf.space/file=/tmp/a.png'), 'https://lllyasviel-ic-light.hf.space/file=/tmp/a.png');
  assert.equal(spaceFileUrl(sp, 'https://evil.example/a.png'), 'https://evil.example/a.png');
  assert.equal(spaceFileUrl(sp, 'https://lllyasviel-ic-light.hf.space/call/process_relight/file=/tmp/gradio/04ce/image.png'), 'https://lllyasviel-ic-light.hf.space/file=/tmp/gradio/04ce/image.png');
  assert.equal(spaceFileUrl(sp, 'https://lllyasviel-ic-light.hf.space/gradio_api/call/relight/file=/tmp/x.webp'), 'https://lllyasviel-ic-light.hf.space/gradio_api/file=/tmp/x.webp');
  assert.equal(lastFileUrl([null, [{ image: { path: '/tmp/b.png', url: null, meta: { _type: 'gradio.FileData' } } }]]), '/file=/tmp/b.png');
});
