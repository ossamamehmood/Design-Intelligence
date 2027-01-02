import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { springEasing, springPosition, SPRING_PRESETS } from '../src/design/motion/springs.js';
import { motionCss, motionProfileFor } from '../src/design/motion/motion-system.js';
import { scrimAlphaFor, worstContrastOverScrim, shaderCanvasHtml, shaderRuntimeJs } from '../src/design/three/shaders.js';
import { muxMp4 } from '../src/render/video.js';
import { ARCHETYPES } from '../src/design/direction/archetypes.js';
import { analyzeBrief } from '../src/design/direction/brief.js';
import { generateConcepts } from '../src/design/direction/concepts.js';
import { buildDesignSystem } from '../src/design/system.js';
import { generateContent } from '../src/design/compose/content.js';
import { heroSection, logosSection, pageShell, planHeroVisual } from '../src/design/compose/web.js';
import { renderMotionTemplate, MOTION_TEMPLATES } from '../src/design/compose/motion-graphics.js';
import { buildBrandAssets } from '../src/design/compose/print.js';
import { relativeLuminanceRgb } from '../src/design/color/oklch.js';
import { skillQuality } from '../src/ingestion/skill-discovery.js';
import { DIRuntime } from '../src/core/runtime.js';
import { invokeTool } from '../src/core/invoke.js';
import { browserAvailable, withBrowser } from '../src/render/browser.js';
import { exportMp4 } from '../src/render/video.js';
import { auditDesign } from '../src/render/audit.js';

function tempRuntime(): { rt: DIRuntime; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-motion-'));
  fs.mkdirSync(path.join(dir, 'data', 'public'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'data', 'public', 'skill-registry.json'), '[]');
  return { rt: new DIRuntime(dir), dir };
}

function bundleFor(brief: string, archetypeId?: string, mode?: 'light' | 'dark') {
  const spec = analyzeBrief(brief);
  const first = generateConcepts(spec)[0];
  const arche = archetypeId ? ARCHETYPES.find((a) => a.id === archetypeId)! : first.archetype;
  const concept = { ...first, archetype: arche, archetypeId: arche.id, title: arche.name, fontPairingId: arche.fontPairings[0], ...(mode ? { mode } : {}) };
  const bundle = buildDesignSystem(spec.brandName, concept);
  return { spec, concept, bundle, content: generateContent(spec, arche) };
}

test('springs: analytic physics — overshoot matches theory, critical damping never overshoots, linear() is well-formed', () => {
  for (const [name, p] of Object.entries(SPRING_PRESETS)) {
    const e = springEasing(p);
    assert.match(e.easing, /^linear\(0, .*1\)$/, name);
    assert.ok(e.durationMs > 50 && e.durationMs < 3000, `${name} duration ${e.durationMs}`);
    const zeta = p.damping / (2 * Math.sqrt(p.stiffness * (p.mass ?? 1)));
    if (zeta < 1 && !p.velocity) {
      const theory = 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta));
      assert.ok(Math.abs(e.overshootPct - theory) < 1, `${name}: ${e.overshootPct}% vs theory ${theory.toFixed(2)}%`);
    }
    assert.ok(Math.abs(springPosition(p, e.durationMs / 1000) - 1) < 0.01, `${name} settled at its own duration`);
  }
  const critical = springEasing({ stiffness: 100, damping: 20, mass: 1 });
  assert.equal(critical.overshootPct, 0);
});

test('motion system: every archetype gets a profile; "none" and reduced motion are honoured; CSS animates compositor-only properties', () => {
  const COMPOSITOR = new Set(['transform', 'opacity', 'filter', 'clip-path']);
  for (const a of ARCHETYPES) {
    for (const intensity of ['auto', 'subtle', 'expressive', 'none'] as const) {
      const m = motionProfileFor(a.id, intensity);
      const css = motionCss(m);
      assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'), `${a.id}/${intensity} reduced-motion block`);
      for (const kf of css.matchAll(/@keyframes [\w-]+\{([\s\S]*?\})\}/g)) {
        for (const prop of kf[1].matchAll(/([a-z-]+)\s*:/g)) assert.ok(COMPOSITOR.has(prop[1]), `${a.id} keyframe animates ${prop[1]}`);
      }
      if (intensity === 'none') {
        assert.equal(m.durationMs, 0);
        assert.equal(m.marquee || m.parallax || m.magnetic || m.countUp || m.chartDraw, false);
      }
    }
  }
  assert.equal(motionProfileFor('civic-accessible').intensity, 'subtle');
  assert.equal(motionProfileFor('data-dense-pro').intensity, 'subtle');
  assert.equal(motionProfileFor('playful-pop').intensity, 'expressive');
});

test('contrast over animated backgrounds: the scrim bound holds against brute-force sampling of real shader output', () => {
  const lin = (v: number) => Math.pow(v, 2.2);
  const enc = (v: number) => Math.pow(Math.max(v, 0), 1 / 2.2);
  const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const cases: Array<{ text: string; pal: string[]; scrim: string }> = [
    { text: '#F5F5F7', pal: ['#0B0D12', '#5A5CFF', '#E879F9', '#1E1B4B'], scrim: '#0B0D12' },
    { text: '#E2E8F0', pal: ['#0F172A', '#14B8A6', '#F59E0B', '#134E4A'], scrim: '#0F172A' },
    { text: '#A1A1AA', pal: ['#09090B', '#FAFAFA', '#FF3366', '#3F3F46'], scrim: '#09090B' },
    { text: '#111827', pal: ['#F8FAFC', '#1D4ED8', '#F472B6', '#94A3B8'], scrim: '#FFFFFF' },
  ];
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const c of cases) {
    const alpha = scrimAlphaFor(c.text, c.pal, c.scrim, 4.5);
    assert.ok(worstContrastOverScrim(c.text, c.pal, c.scrim, alpha) >= 4.5, `bound ${c.text}`);
    const tl = relativeLuminanceRgb(Object.fromEntries(['r', 'g', 'b'].map((k, i) => [k, hexRgb(c.text)[i]])) as { r: number; g: number; b: number });
    const pal = c.pal.map(hexRgb);
    const s = hexRgb(c.scrim);
    for (let n = 0; n < 4000; n++) {
      // Random convex mix in linear light (what the shaders compute), random grain, random fade-in level.
      const w = pal.map(() => rand());
      const sum = w.reduce((a, b) => a + b, 0);
      const px = [0, 1, 2].map((ch) => Math.min(1, Math.max(0, enc(pal.reduce((acc, col, k) => acc + (w[k] / sum) * lin(col[ch]), 0)) + (rand() - 0.5) * 0.06)));
      const fade = rand();
      const back = [0, 1, 2].map((ch) => fade * px[ch] + (1 - fade) * s[ch]);
      const out = [0, 1, 2].map((ch) => alpha * s[ch] + (1 - alpha) * back[ch]);
      const bl = relativeLuminanceRgb({ r: out[0], g: out[1], b: out[2] });
      const ratio = (Math.max(tl, bl) + 0.05) / (Math.min(tl, bl) + 0.05);
      assert.ok(ratio >= 4.5, `${c.text} over sampled pixel: ${ratio.toFixed(2)} (alpha ${alpha})`);
    }
  }
});

test('MP4 muxer: faststart layout, sample tables and durations are consistent', () => {
  const samples = Array.from({ length: 45 }, (_, i) => ({ key: i % 30 === 0, data: Buffer.alloc(100 + i, i) }));
  const mp4 = muxMp4({ width: 1280, height: 720, fps: 30, avcC: Buffer.from([1, 100, 0, 40, 255, 225, 0, 0]), samples });
  const top: string[] = [];
  for (let off = 0; off < mp4.length; ) {
    const size = mp4.readUInt32BE(off);
    top.push(mp4.toString('ascii', off + 4, off + 8));
    off += size;
  }
  assert.deepEqual(top, ['ftyp', 'moov', 'mdat'], 'faststart: moov precedes mdat');
  const at = (t: string) => mp4.indexOf(Buffer.from(t, 'ascii'));
  assert.equal(mp4.readUInt32BE(at('stsz') + 12), 45, 'stsz sample count');
  assert.equal(mp4.readUInt32BE(at('stss') + 8), 2, 'two keyframes');
  assert.equal(mp4.readUInt32BE(at('mvhd') + 20), 1500, 'movie duration 1.5 s in ms timescale');
  const stco = mp4.readUInt32BE(at('stco') + 12);
  assert.equal(mp4.toString('ascii', stco - 4, stco), 'mdat', 'chunk offset points at the first sample');
  assert.equal(mp4.readUInt8(stco), 0, 'first sample bytes');
});

test('web composition: hero visual planning, pause controls, marquee semantics and only-what-is-used scripts', () => {
  const ai = bundleFor('Vectorline - an AI code review copilot for engineering teams. Dark, precise, premium.', 'dark-tech-luxe', 'dark');
  ai.bundle.visual = planHeroVisual(ai.bundle, 'ai');
  assert.equal(ai.bundle.visual.kind, 'scene');
  assert.equal(ai.bundle.visual.scene, 'particles');
  const hero = heroSection(ai.bundle, ai.content);
  assert.ok(hero.includes('data-scene3d') && hero.includes('data-shader='), '3D scene over a live shader background');
  assert.ok(hero.includes('data-motion-toggle') && hero.includes('aria-pressed="false"'), 'WCAG 2.2.2 pause control');
  assert.match(hero, /hero-scrim" style="opacity:0?\.\d+" data-contrast-verified="palette-bound"/);
  const shell = pageShell(ai.bundle, { title: 't', description: 'd', bodyClass: 'page-landing' }, hero);
  assert.ok(shell.includes('assets/shader-bg.js') && shell.includes('assets/scene3d.js'));

  const civic = bundleFor('City permits portal for residents. Accessible and clear.', 'civic-accessible');
  civic.bundle.visual = planHeroVisual(civic.bundle, 'government');
  assert.notEqual(civic.bundle.visual.kind, 'scene');
  const civicHero = heroSection(civic.bundle, civic.content);
  assert.ok(!civicHero.includes('data-motion-toggle'), 'no pause control without live visuals');
  const civicShell = pageShell(civic.bundle, { title: 't', description: 'd', bodyClass: 'page-landing' }, civicHero);
  assert.ok(!civicShell.includes('scene3d.js') && !civicShell.includes('shader-bg.js'), 'no unused runtimes');

  const logos = logosSection(ai.content, ai.bundle);
  assert.ok(logos.includes('data-marquee-toggle'));
  const visible = (logos.match(/<li class="logo-word[^"]*">/g) ?? []).length;
  const hidden = (logos.match(/<li class="logo-word[^"]*" aria-hidden="true">/g) ?? []).length;
  assert.equal(visible, hidden, 'duplicate track is hidden from assistive tech');
  assert.equal(planHeroVisual(ai.bundle, 'ai', 'mockup').kind, 'mockup', 'explicit override wins');
});

test('motion-graphics templates: every template renders a timed, self-contained timeline', () => {
  const { bundle, content, spec } = bundleFor('Fieldnote — a slow-living magazine about craft and food');
  const assets = buildBrandAssets(bundle, spec.brandName, 'monogram', 'F');
  for (const t of MOTION_TEMPLATES) {
    const piece = renderMotionTemplate(t.id, bundle, content, assets);
    assert.equal(piece.width, t.size[0]);
    assert.ok(piece.durationMs >= 2000 && piece.durationMs <= 15000, `${t.id} ${piece.durationMs}`);
    assert.ok(/@keyframes/.test(piece.html) && /prefers-reduced-motion/.test(piece.html), t.id);
    assert.ok(!/src="assets\//.test(piece.html), `${t.id} has no relative asset dependencies`);
  }
});

test('brief understanding: what a business IS beats what it is ABOUT (magazine about food = media)', () => {
  assert.equal(analyzeBrief('Fieldnote — a slow-living magazine about craft and food for home cooks').industry, 'media');
  assert.equal(analyzeBrief('Brewline is a podcast about coffee culture').industry, 'media');
  assert.equal(analyzeBrief('Nonna — a family restaurant in Naples with a weekly newsletter').industry, 'food');
  const { content } = bundleFor('Fieldnote — a slow-living magazine about craft and food for home cooks');
  assert.ok(!/table|project/i.test(content.primaryCta + content.navLinks.join(' ')), `${content.primaryCta} / ${content.navLinks.join(', ')}`);
});

test('skill quality score rewards complete, safe, example-rich skills', () => {
  const rich = skillQuality('Design motion systems. Use when the user asks for animation, easing or motion graphics in a product.', '# A\n## B\n## C\n```bash\nrun\n```\n' + 'x'.repeat(3000), { status: 'clean', hasScripts: true }, 2);
  const stub = skillQuality('', 'short', { status: 'review_needed', hasScripts: false }, 0);
  assert.ok(rich >= 90, `rich ${rich}`);
  assert.ok(stub <= 10, `stub ${stub}`);
});

test('spring + motion-system tools work through the shared invoke path (any AI client)', async () => {
  const { rt, dir } = tempRuntime();
  try {
    const caller = { transport: 'cli' as const, remote: false };
    const s = await invokeTool('di_spring_easing', { preset: 'bouncy' }, { rt, caller });
    assert.equal(s.isError, undefined);
    assert.match((s.data as { easing: string }).easing, /^linear\(/);
    const bad = await invokeTool('di_spring_easing', { stiffness: 100 }, { rt, caller });
    assert.equal(bad.isError, true, 'needs damping too');
    const m = await invokeTool('di_motion_system', { archetype: 'editorial-warmth', include_runtime: false }, { rt, caller });
    const data = m.data as { profile: { textReveal: string }; css: string; runtimeJs?: string };
    assert.equal(data.profile.textReveal, 'lines');
    assert.ok(data.css.includes('linear(') && data.runtimeJs === undefined);
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MP4 export is frame-perfect and verified by playback (requires a local Chromium browser)', { skip: !browserAvailable() }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-mp4-'));
  try {
    const html = path.join(dir, 'clip.html');
    fs.writeFileSync(html, '<!DOCTYPE html><html><head><style>html,body{margin:0;width:640px;height:360px;background:#111}div{width:80px;height:80px;background:#5A5CFF;animation:m 1s linear both}@keyframes m{from{transform:translateX(0)}to{transform:translateX(560px)}}</style></head><body><div></div></body></html>');
    const r = await exportMp4(html, path.join(dir, 'clip.mp4'), { width: 640, height: 360, durationMs: 1000, fps: 30, posterPath: path.join(dir, 'poster.jpg') });
    assert.equal(r.frames, 30);
    assert.equal(r.verified.playable, true);
    assert.equal(r.verified.width, 640);
    assert.ok(Math.abs(r.verified.duration - 1) < 0.05, `duration ${r.verified.duration}`);
    assert.ok(fs.statSync(path.join(dir, 'poster.jpg')).size > 1000);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('every reveal style actually reveals — including fully clipped clip-up / mask-wipe (requires a local Chromium browser)', { skip: !browserAvailable() }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-reveal-'));
  try {
    const { MOTION_RUNTIME_JS } = await import('../src/design/motion/motion-system.js');
    const m = motionProfileFor('bold-sport', 'expressive');
    fs.writeFileSync(path.join(dir, 'app.js'), MOTION_RUNTIME_JS);
    const kinds = ['fade-up', 'fade', 'blur-up', 'scale-in', 'clip-up', 'mask-wipe'];
    const blocks = kinds.map((k) => `<section style="padding:40px"><div class="reveal" data-reveal="${k}" style="height:120px;background:#5A5CFF">${k}</div></section>`).join('');
    const page = path.join(dir, 'page.html');
    fs.writeFileSync(page, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Reveals</title><style>${motionCss(m)}</style></head><body><main>${blocks}</main><script src="app.js" defer></script></body></html>`);
    const states = await withBrowser(async (b) => {
      const p = await b.newPage({ width: 1200, height: 3000 });
      try {
        await p.goto(page, 200);
        await p.settle(5000);
        return await p.evaluate<Array<{ k: string; inView: boolean; clip: string; opacity: string }>>("Array.from(document.querySelectorAll('[data-reveal]')).map((el) => ({ k: el.getAttribute('data-reveal'), inView: el.classList.contains('is-in'), clip: getComputedStyle(el).clipPath, opacity: getComputedStyle(el).opacity }))");
      } finally {
        await p.close();
      }
    });
    for (const s of states) {
      assert.ok(s.inView, `${s.k} never revealed`);
      assert.equal(s.opacity, '1', `${s.k} opacity`);
      assert.ok(!/100%/.test(s.clip), `${s.k} still clipped: ${s.clip}`);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('live shaders compile and draw; QA flags ambient motion without a pause control (requires a local Chromium browser)', { skip: !browserAvailable() }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-shader-'));
  process.env.DI_SOFTWARE_WEBGL = '1'; // CI and containers have no GPU
  try {
    fs.writeFileSync(path.join(dir, 'shader-bg.js'), shaderRuntimeJs());
    const canvases = (['mesh', 'aurora', 'flow', 'dots', 'topo', 'grain', 'waves'] as const)
      .map((p) => `<div style="position:relative;width:240px;height:160px;display:inline-block">${shaderCanvasHtml({ preset: p, colors: ['#0B0D12', '#5A5CFF', '#E879F9', '#1E1B4B'] })}</div>`)
      .join('');
    const page = path.join(dir, 'page.html');
    fs.writeFileSync(page, `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shaders</title><style>.shader-bg{position:absolute;inset:0;width:100%;height:100%}</style></head><body><main><h1>Shaders</h1>${canvases}</main><script src="shader-bg.js" defer></script></body></html>`);
    const ready = await withBrowser(async (b) => {
      const p = await b.newPage({ width: 1200, height: 800 });
      try {
        await p.goto(page, 200);
        return await p.evaluate<{ ready: number; failed: number }>("({ ready: document.querySelectorAll('canvas.shader-ready').length, failed: document.querySelectorAll('canvas.shader-failed').length })");
      } finally {
        await p.close();
      }
    });
    assert.deepEqual(ready, { ready: 7, failed: 0 }, 'all seven shaders compiled and drew a frame');
    const report = await auditDesign(page);
    assert.ok(report.issues.some((i) => i.rule === 'pause-control'), 'ambient motion without pause control is flagged (WCAG 2.2.2)');
    assert.ok(typeof (report.metrics.performance as { cls: number }).cls === 'number', 'performance metrics collected');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
