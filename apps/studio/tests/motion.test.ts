// R3 motion: the Lottie builder, the HyperFrames project, the video plan, the video verdict reader, the icon
// sanitisers and the .ico writer. Rendering and encoding run in a real browser (tests/browser).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToBez, parseColor, svgVectors, svgToLottie, dotLottieFiles, textBox } from '../lib/client/lottie';
import { hyperframesProject, HF } from '../lib/client/hyperframes';
import { planVideo, codecFor } from '../lib/client/video';
import { readVerdict } from '../lib/videoCheck';
import { safeSvg, safeLottie } from '../lib/vector';
import { icoFrom, iconSquare } from '../lib/client/motionExport';
import { ANIMATE, MOTION_FIX } from '../lib/motionPrompt';

test('pathToBez reads absolute, relative, H/V, close and arcs into cubic paths', () => {
  const [sq] = pathToBez('M0 0 H10 V10 h-10 z');
  assert.equal(sq.c, true);
  assert.deepEqual(sq.v, [[0, 0], [10, 0], [10, 10], [0, 10]]);
  const [arc] = pathToBez('M0 0 A5 5 0 0 1 10 0');
  assert.ok(arc.v.length >= 2, 'an arc becomes at least one cubic');
  const last = arc.v[arc.v.length - 1];
  assert.ok(Math.abs(last[0] - 10) < 1e-6 && Math.abs(last[1]) < 1e-6);
  const [q] = pathToBez('m2 2 c1 0 2 1 2 2 s1 2 2 2');
  assert.deepEqual(q.v[q.v.length - 1], [6, 6]);
  assert.equal(pathToBez('M0 0 L1 1 M5 5 L6 6').length, 2);
});

test('parseColor handles hex, rgb(a), named, none and currentColor', () => {
  assert.deepEqual(parseColor('#ff0000'), [255, 0, 0, 1]);
  assert.deepEqual(parseColor('#0f0'), [0, 255, 0, 1]);
  assert.deepEqual(parseColor('rgba(0, 0, 255, 0.5)'), [0, 0, 255, 0.5]);
  assert.equal(parseColor('url(#g)'), undefined);
  assert.equal(parseColor('none'), null);
  assert.deepEqual(parseColor('currentColor', [0.2, 0.2, 0.2, 1]), [0.2, 0.2, 0.2, 1]);
});

test('svgVectors takes plain drawings and refuses what Lottie cannot hold', () => {
  const ok = svgVectors('<svg viewBox="0 0 24 24"><path d="M2 2 L22 22" stroke="#000" fill="none"/><circle cx="12" cy="12" r="4" fill="red"/></svg>');
  assert.ok(ok && ok.shapes.length === 2);
  for (const bad of ['<linearGradient id="g"/>', '<text>hi</text>', '<image href="x.png"/>', '<path transform="rotate(4)" d="M0 0L1 1"/>', '<path fill="url(#g)" d="M0 0L1 1"/>']) {
    assert.equal(svgVectors(`<svg viewBox="0 0 24 24">${bad}<path d="M0 0 L1 1" stroke="#000"/></svg>`), null, bad);
  }
});

test('stroke="none" does not inherit the parent stroke', () => {
  const v = svgVectors('<svg viewBox="0 0 10 10"><g stroke="#000"><rect x="1" y="1" width="8" height="8" stroke="none" fill="#f00"/></g></svg>')!;
  assert.ok(v.shapes.every((s) => !s.stroke));
});

test('svgToLottie makes a valid animation that draws strokes on', () => {
  const l = svgToLottie('<svg viewBox="0 0 24 24"><path d="M4 12 L10 18 L20 6" stroke="#111" stroke-width="2" fill="none"/></svg>', 512, 2)!;
  assert.ok(l);
  assert.equal(l.w, 512);
  assert.equal(l.h, 512);
  assert.ok(l.op >= l.fr * 2);
  assert.ok(JSON.stringify(l).includes('"ty":"tm"'), 'a trim path draws the stroke on');
  assert.ok(safeLottie(l), 'passes DI\'s own Lottie check');
  assert.equal(svgToLottie('<svg><text>x</text></svg>'), null);
});

test('dotLottie files hold a v2 manifest and the animation', () => {
  const l = svgToLottie('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="#0af"/></svg>')!;
  const f = dotLottieFiles(l, 'My Logo!');
  const m = JSON.parse(f['manifest.json']);
  assert.equal(m.version, '2');
  assert.equal(m.animations[0].id, 'my-logo-');
  assert.ok(f['a/my-logo-.json']);
  assert.deepEqual(JSON.parse(f['a/my-logo-.json']).w, l.w);
});

test('textBox covers every row of a text op', () => {
  const op = { k: 't', s: 0, n: 'T', x: 100, b: 40, rows: ['Hello', 'world'], w: 120, f: 'Inter', wt: 400, it: false, sz: 20, lh: 26, ls: 0, c: [0, 0, 0, 1], al: 'center', u: false, o: 1 } as const;
  const b = textBox(op as never);
  assert.ok(b.x < 100 - 60 && b.x + b.w > 100 + 60, 'centred text is covered on both sides');
  assert.ok(b.y < 40 - 20 && b.y + b.h > 40 + 26, 'both rows are covered');
});

test('hyperframesProject wraps the design in a timed root and moves fonts and photos to assets', () => {
  const font = Buffer.from('fontbytes').toString('base64');
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width"><style>@font-face{src:url(data:font/woff2;base64,${font})} body > header{color:red} @keyframes a{from{opacity:0}}</style><script data-di-bridge>x()</script></head><body><header><img src="https://img.test/a.jpg?w=1&amp;h=2"></header></body></html>`;
  const files = hyperframesProject({ html, title: 'Launch Card', width: 1080, height: 1350, seconds: 5.04, images: new Map([['https://img.test/a.jpg?w=1&h=2', { bytes: new Uint8Array([1, 2]), type: 'image/jpeg' }]]) });
  const index = files['index.html'] as string;
  assert.match(index, /<div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1080" data-height="1350">/);
  assert.match(index, /window\.__timelines/);
  assert.match(index, /#root > header/);
  assert.doesNotMatch(index, /data-di-bridge/);
  assert.doesNotMatch(index, /width=device-width/);
  assert.match(index, /assets\/fonts\/font-1\.woff2/);
  assert.match(index, /assets\/images\/photo-1\.jpg/);
  assert.doesNotMatch(index, /img\.test/);
  assert.deepEqual([...(files['assets/images/photo-1.jpg'] as Uint8Array)], [1, 2]);
  assert.equal(Buffer.from(files['assets/fonts/font-1.woff2'] as Uint8Array).toString(), 'fontbytes');
  assert.equal(index.indexOf('<div id="root"') < index.indexOf('<header>'), true);
  const pkg = JSON.parse(files['package.json'] as string);
  assert.match(pkg.scripts.render, new RegExp(`hyperframes@${HF.replace(/\./g, '\\.')} render`));
  assert.equal(JSON.parse(files['meta.json'] as string).id, 'launch-card');
});

test('planVideo keeps sizes even, caps the long side and holds the last frame', () => {
  assert.deepEqual(planVideo({ w: 1080, h: 1350 }, 2), { width: 1080, height: 1350, fps: 30, seconds: 4.5 });
  const big = planVideo({ w: 2560, h: 1441 }, 30);
  assert.equal(big.width, 1920);
  assert.equal(big.height % 2, 0);
  assert.equal(big.seconds, 12);
  assert.equal(planVideo({ w: 100, h: 100 }, 0).seconds, 3);
});

test('codecFor picks a profile that fits the size', () => {
  assert.equal(codecFor(1280, 720), 'avc1.42001f');
  assert.equal(codecFor(1080, 1350), 'avc1.640028');
  assert.equal(codecFor(1920, 1080), 'avc1.640028');
  assert.equal(codecFor(2560, 1440), 'avc1.640033');
});

test('readVerdict reads the video model\'s JSON and ignores noise', () => {
  assert.deepEqual(readVerdict('Sure! {"ok": true, "issues": []}', 'm'), { ok: true, issues: [], model: 'm' });
  const v = readVerdict('```json\n{"ok": false, "issues": [{"at": "1.5s", "problem": "Headline cut off at the right edge"}, "Text overlaps the button"]}\n```', 'm')!;
  assert.equal(v.ok, false);
  assert.equal(v.issues.length, 2);
  assert.equal(v.issues[0].at, '1.5s');
  assert.equal(readVerdict('{"ok": true, "issues": [{"problem": "Logo flickers at 2s"}]}', 'm')!.ok, false, 'issues make it a fail');
  assert.equal(readVerdict('{"ok": false, "issues": [{"at": "0.0s", "problem": "text cut off at the frame edge or by a box"}]}', 'm')!.ok, true, 'a bare echo of the prompt is dropped');
  assert.equal(readVerdict('{"ok": false, "issues": [{"at": "0.1s", "problem": "The frame is blank"}]}', 'm')!.ok, true, 'the empty first frame of a build-up is intended');
  assert.equal(readVerdict('{"ok": false, "issues": [{"at": "3s", "problem": "The frame goes black"}]}', 'm')!.ok, false);
  assert.equal(readVerdict('no json', 'm'), null);
  assert.equal(readVerdict('{"fine": 1}', 'm'), null);
});

test('safeSvg strips scripts, handlers, foreign content and outside links', () => {
  const s = safeSvg('junk <svg viewBox="0 0 24 24" onload="x()"><script>alert(1)</script><foreignObject><div/></foreignObject><a href="https://evil.test"><path d="M0 0L1 1" style="fill:url(https://evil.test/x)"/></a><use href="#a"/></svg> trailing')!;
  assert.ok(s.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  for (const bad of ['onload', '<script', 'foreignObject', 'evil.test']) assert.ok(!s.includes(bad), bad);
  assert.ok(s.includes('href="#a"'), 'local references stay');
  assert.equal(safeSvg('<svg></svg>'), null, 'an SVG with nothing drawn is refused');
  assert.equal(safeSvg('no svg here'), null);
});

test('safeLottie checks the shape and drops expressions', () => {
  assert.equal(safeLottie({ fr: 30 }), null);
  assert.equal(safeLottie(null), null);
  const l = safeLottie({ v: '5.7.0', fr: 30, w: 100, h: 100, ip: 0, op: 60, layers: [{ ty: 4, ks: { o: { a: 0, k: 100, x: 'alert(1)' } } }] })!;
  assert.ok(l);
  assert.ok(!JSON.stringify(l).includes('alert'));
});

test('icoFrom writes a valid ICO directory pointing at each PNG', () => {
  const a = new Uint8Array([137, 80, 78, 71, 1]);
  const b = new Uint8Array([137, 80, 78, 71, 2, 3]);
  const ico = icoFrom([{ size: 16, bytes: a }, { size: 256, bytes: b }]);
  const dv = new DataView(ico.buffer);
  assert.equal(dv.getUint16(2, true), 1);
  assert.equal(dv.getUint16(4, true), 2);
  assert.equal(ico[6], 16);
  assert.equal(ico[22], 0, '256 is written as 0');
  const off2 = dv.getUint32(22 + 12, true);
  assert.deepEqual([...ico.slice(off2, off2 + b.length)], [...b]);
  assert.equal(ico.length, 6 + 32 + a.length + b.length);
});

test('iconSquare centres on the largest mark, else the middle square', () => {
  const sq = iconSquare([{ k: 'v', s: 0, n: 'mark', x: 10, y: 20, w: 40, h: 40, o: 1, d: '' } as never], 400, 100);
  assert.equal(sq.s, 50);
  assert.equal(sq.x + sq.s / 2, 30);
  assert.deepEqual(iconSquare([], 400, 100), { x: 150, y: 0, s: 100 });
});

test('the animate instruction keeps the design and asks for exportable, accessible motion', () => {
  for (const must of ['Keep the layout', 'prefers-reduced-motion', '2.5 s', 'transform, opacity']) assert.ok(ANIMATE.includes(must), must);
  assert.match(MOTION_FIX(['Headline is cut off']), /- Headline is cut off/);
});

test('the export list matches the Studio menu', async () => {
  const { readFileSync } = await import('node:fs');
  const { EXPORTS, MOTION_EXPORTS } = await import('../lib/exportList');
  const src = readFileSync(new URL('../components/studio/Studio.tsx', import.meta.url), 'utf8');
  const menu = [...src.matchAll(/role="menuitem" onClick=\{\(\) => doExport\('([a-z-]+)'\)\}/g)].map((m) => m[1]);
  assert.deepEqual([...menu].sort(), [...EXPORTS].sort());
  for (const m of MOTION_EXPORTS) assert.ok(EXPORTS.includes(m));
});
