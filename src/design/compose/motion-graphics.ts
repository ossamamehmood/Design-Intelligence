/**
 * Motion-graphics templates: self-contained, timed CSS timelines (every animation is a CSS/Web
 * Animation, so frames can be seeked deterministically and exported to MP4/APNG).
 * Numbers count with animatable @property integers, springs use CSS linear(), and every piece
 * has a reduced-motion final state when viewed live.
 */
import type { DesignSystemBundle } from '../system.js';
import type { PageContent } from './content.js';
import type { BrandAssets } from './print.js';
import { springPreset } from '../motion/springs.js';
import { icon } from './visuals.js';
import { esc } from './web.js';

export type MotionTemplate = 'logo-sting' | 'kinetic-type' | 'product-reel' | 'stat-counter' | 'social-story';

export const MOTION_TEMPLATES: Array<{ id: MotionTemplate; name: string; description: string; size: [number, number] }> = [
  { id: 'logo-sting', name: 'Logo sting', description: 'Brand mark assembles shape by shape, wordmark rises, tagline lands.', size: [1920, 1080] },
  { id: 'kinetic-type', name: 'Kinetic typography', description: 'The headline delivered in punchy word groups, ending on the brand.', size: [1080, 1350] },
  { id: 'product-reel', name: 'Product reel', description: 'Intro, three feature scenes with progress, and a call-to-action card.', size: [1920, 1080] },
  { id: 'stat-counter', name: 'Stat counter', description: 'A key number counts up with supporting bars and label.', size: [1080, 1080] },
  { id: 'social-story', name: 'Story (9:16)', description: 'Brand intro, headline, proof point and CTA for Stories/Reels/TikTok.', size: [1080, 1920] },
];

export interface MotionPiece {
  template: MotionTemplate;
  html: string;
  width: number;
  height: number;
  durationMs: number;
}

function shell(b: DesignSystemBundle, w: number, h: number, title: string, css: string, body: string): string {
  const t = b.theme;
  const bounce = springPreset(b.motion?.popSpring ?? 'smooth');
  const press = springPreset('snappy');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=${w}"><title>${esc(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${esc(b.type.fontsUrl)}">
<style>
@property --int{syntax:'<integer>';inherits:false;initial-value:0}
@property --frac{syntax:'<integer>';inherits:false;initial-value:0}
:root{--accent:${t.accent};--on-accent:${t.onAccent};--canvas:${t.canvas};--surface:${t.surface};--sunken:${t.surfaceSunken};--text:${t.textPrimary};--text-2:${t.textSecondary};--secondary:${b.colors.scales.secondary[500]};--light:${b.colors.scales.brand[200]};--deep:${b.colors.scales.brand[800]};--display:${b.type.stacks.display};--body:${b.type.stacks.body};--hw:${b.type.pairing.headingWeight};--case:${b.type.pairing.displayCase === 'uppercase' ? 'uppercase' : 'none'};--spring:${bounce.easing};--snap:${press.easing};--out:cubic-bezier(.16,1,.3,1);--in:cubic-bezier(.7,0,.84,0)}
@supports not (animation-timing-function:linear(0,1)){:root{--spring:${bounce.fallback};--snap:${press.fallback}}}
*{box-sizing:border-box}html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden;background:var(--canvas)}
.stage{position:relative;width:${w}px;height:${h}px;overflow:hidden;background:var(--canvas);color:var(--text);font-family:var(--body)}
.display{font-family:var(--display);font-weight:var(--hw);text-transform:var(--case);letter-spacing:-.02em;line-height:1}
.a{animation-fill-mode:both;animation-duration:700ms;animation-timing-function:var(--out)}
@keyframes rise{from{transform:translate3d(0,110%,0)}to{transform:none}}
@keyframes fadeUp{from{opacity:0;transform:translate3d(0,40px,0)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes fadeOut{from{opacity:1}to{opacity:0}}
@keyframes pop{from{opacity:0;transform:scale(.4) rotate(-14deg)}to{opacity:1;transform:none}}
@keyframes wipeIn{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes wipeUp{from{clip-path:inset(100% 0 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes wipeOut{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes growY{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes slideIn{from{transform:translate3d(120px,0,0);opacity:0}to{transform:none;opacity:1}}
${css}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-delay:0s!important;animation-duration:1ms!important}}
</style></head><body><main class="stage" aria-label="${esc(title)}">${body}</main></body></html>`;
}

function markChildrenCss(selector: string, count: number, startMs: number, stepMs: number): string {
  return Array.from({ length: count }, (_, i) => `${selector}>*:nth-child(${i + 1}){transform-box:fill-box;transform-origin:center;animation:pop 760ms var(--spring) ${startMs + i * stepMs}ms both}`).join('\n');
}

function letters(text: string, startMs: number, stepMs: number): string {
  return [...text]
    .map((ch, i) => (ch === ' ' ? ' ' : `<span class="ltr" style="animation-delay:${startMs + i * stepMs}ms">${esc(ch)}</span>`))
    .join('');
}

export function renderMotionTemplate(template: MotionTemplate, b: DesignSystemBundle, c: PageContent, a: BrandAssets, size?: [number, number]): MotionPiece {
  const def = MOTION_TEMPLATES.find((m) => m.id === template) ?? MOTION_TEMPLATES[0];
  const [w, h] = size ?? def.size;
  const unit = Math.min(w, h) / 1080;
  const mark = a.markSvg.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true" class="mk"').replace(/width="64" height="64"/, '');
  const childCount = (a.markSvg.replace(/^<svg[^>]*>/, '').match(/<(rect|circle|path|text|ellipse|polygon)\b/g) ?? []).length || 1;

  if (template === 'logo-sting') {
    const name = c.brand;
    const css = `.bg{position:absolute;inset:0;background:var(--accent);animation:wipeIn 700ms var(--out) 0ms both}
.wrap{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:${Math.round(40 * unit)}px}
.mark{width:${Math.round(230 * unit)}px;height:${Math.round(230 * unit)}px;filter:drop-shadow(0 ${Math.round(20 * unit)}px ${Math.round(40 * unit)}px rgba(0,0,0,.18))}
.mark .mk{width:100%;height:100%;overflow:visible}
${markChildrenCss('.mark .mk', childCount, 450, 110)}
.word{font-size:${Math.round(132 * unit)}px;color:var(--on-accent);display:flex;overflow:hidden;padding-bottom:.08em}
.ltr{display:inline-block;animation:rise 760ms var(--out) both}
.tag{font-size:${Math.round(34 * unit)}px;color:var(--on-accent);opacity:.92;animation:fadeUp 700ms var(--out) ${1500 + name.length * 45}ms both;max-width:80%;text-align:center}`;
    // On the accent field the mark is reversed (white), exactly as the brand guidelines specify.
    const markRev = a.reversedSvg.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true" class="mk"').replace(/width="64" height="64"/, '');
    const body = `<div class="bg"></div><div class="wrap"><div class="mark">${markRev}</div><div class="word display" aria-label="${esc(name)}">${letters(name, 1100, 45)}</div><p class="tag">${esc(c.tagline)}</p></div>`;
    return { template, html: shell(b, w, h, `${name} logo sting`, css, body), width: w, height: h, durationMs: 1500 + name.length * 45 + 1900 };
  }

  if (template === 'kinetic-type') {
    const words = c.heroHeadline.replace(/[.!]$/, '').split(/\s+/);
    const groups: string[][] = [];
    for (let i = 0; i < words.length; i += words.length > 6 ? 2 : 1) groups.push(words.slice(i, i + (words.length > 6 ? 2 : 1)));
    const per = 620;
    const cards = groups
      .map((g, i) => {
        const startMs = i * per;
        const flip = i % 2 === 1;
        return `<div class="card${flip ? ' alt' : ''}" style="animation:wipeUp 420ms var(--out) ${startMs}ms both${i < groups.length - 1 ? `, fadeOut 160ms linear ${startMs + per - 120}ms forwards` : ''}"><span class="display">${esc(g.join(' '))}</span></div>`;
      })
      .join('');
    const endStart = groups.length * per + 120;
    const css = `.card{position:absolute;inset:0;display:grid;place-items:center;padding:${Math.round(80 * unit)}px;background:var(--canvas)}
.card.alt{background:var(--accent);color:var(--on-accent)}
.card .display{font-size:${Math.round(170 * unit)}px;text-align:center;line-height:.95}
.end{position:absolute;inset:0;background:var(--canvas);display:grid;align-content:center;justify-items:start;gap:${Math.round(28 * unit)}px;padding:${Math.round(96 * unit)}px;animation:wipeIn 520ms var(--out) ${endStart}ms both}
.end h1{margin:0;font-size:${Math.round(108 * unit)}px}
.end .rule{width:${Math.round(160 * unit)}px;height:${Math.round(10 * unit)}px;background:var(--accent);transform-origin:left;animation:grow 600ms var(--out) ${endStart + 350}ms both}
.end .brand{display:flex;align-items:center;gap:${Math.round(18 * unit)}px;font-size:${Math.round(40 * unit)}px;animation:fadeUp 600ms var(--out) ${endStart + 500}ms both}
.end .brand svg{width:${Math.round(64 * unit)}px;height:${Math.round(64 * unit)}px}`;
    const body = `${cards}<section class="end"><h1 class="display">${esc(c.heroHeadline)}</h1><div class="rule"></div><div class="brand display">${mark}<span>${esc(c.brand)}</span></div></section>`;
    return { template, html: shell(b, w, h, `${c.brand} kinetic type`, css, body), width: w, height: h, durationMs: endStart + 2200 };
  }

  if (template === 'stat-counter') {
    const s = c.stats[0];
    const m = s.value.match(/^([^\d-]*)(-?[\d,]*)(?:\.(\d+))?(.*)$/) ?? ['', '', s.value, '', ''];
    const intVal = parseInt((m[2] || '0').replace(/,/g, ''), 10) || 0;
    const frac = m[3] ?? '';
    const css = `.wrap{position:absolute;inset:0;padding:${Math.round(96 * unit)}px;display:grid;align-content:space-between}
.label{font-size:${Math.round(40 * unit)}px;color:var(--text-2);max-width:18ch;animation:fadeUp 700ms var(--out) 200ms both}
.num{font-size:${Math.round(300 * unit)}px;letter-spacing:-.05em;color:var(--text);display:flex;align-items:baseline}
.int{--int:${intVal};counter-reset:i var(--int);animation:count 1800ms cubic-bezier(.16,1,.3,1) 400ms both}
.int::after{content:counter(i)}
${frac ? `.frac{counter-reset:f var(--frac);animation:countF 1800ms cubic-bezier(.16,1,.3,1) 400ms both}.frac::after{content:counter(f${frac.length > 1 ? ', decimal-leading-zero' : ''})}` : ''}
@keyframes count{from{--int:0}to{--int:${intVal}}}
${frac ? `@keyframes countF{from{--frac:0}to{--frac:${parseInt(frac, 10)}}}` : ''}
.bars{display:flex;align-items:flex-end;gap:${Math.round(18 * unit)}px;height:${Math.round(220 * unit)}px}
.bars span{flex:1;background:var(--light);border-radius:${Math.round(10 * unit)}px ${Math.round(10 * unit)}px 0 0;transform-origin:bottom;animation:growY 900ms var(--spring) both}
.bars span:last-child{background:var(--accent)}
.brand{display:flex;align-items:center;gap:${Math.round(16 * unit)}px;font-size:${Math.round(34 * unit)}px;animation:fade 600ms linear 2200ms both}
.brand svg{width:${Math.round(52 * unit)}px;height:${Math.round(52 * unit)}px}`;
    const heights = [38, 46, 52, 61, 70, 86];
    const body = `<div class="wrap"><p class="label">${esc(s.label.charAt(0).toUpperCase() + s.label.slice(1))}</p><div class="num display" aria-label="${esc(s.value)}">${esc(m[1])}<span class="int"></span>${frac ? `.<span class="frac"></span>` : ''}${esc(m[4])}</div><div class="bars" aria-hidden="true">${heights.map((hh, i) => `<span style="height:${hh}%;animation-delay:${900 + i * 120}ms"></span>`).join('')}</div><div class="brand display">${mark}<span>${esc(c.brand)}</span></div></div>`;
    return { template, html: shell(b, w, h, `${c.brand} stat`, css, body), width: w, height: h, durationMs: 3400 };
  }

  if (template === 'product-reel') {
    const feats = c.features.slice(0, 3);
    const intro = 1300;
    const per = 1700;
    const outro = intro + feats.length * per;
    const css = `.intro{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:${Math.round(24 * unit)}px;background:var(--canvas);animation:wipeOut 480ms var(--in) ${intro - 300}ms forwards}
.intro .mk-wrap{width:${Math.round(120 * unit)}px;height:${Math.round(120 * unit)}px;animation:pop 700ms var(--spring) 100ms both}.intro svg{width:100%;height:100%}
.intro h1{margin:0;font-size:${Math.round(120 * unit)}px;animation:fadeUp 700ms var(--out) 250ms both}
.scene{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1.1fr;align-items:center;gap:${Math.round(80 * unit)}px;padding:0 ${Math.round(140 * unit)}px;background:var(--surface)}
.scene .tile{width:${Math.round(260 * unit)}px;height:${Math.round(260 * unit)}px;border-radius:${Math.round(56 * unit)}px;display:grid;place-items:center;background:var(--accent);color:var(--on-accent);justify-self:end}
.scene .tile svg{width:46%;height:46%}
.scene h2{margin:0 0 ${Math.round(20 * unit)}px;font-size:${Math.round(84 * unit)}px}
.scene p{margin:0;font-size:${Math.round(36 * unit)}px;line-height:1.35;color:var(--text-2);max-width:22ch}
.scene .idx{font-size:${Math.round(28 * unit)}px;color:var(--text-2);margin-bottom:${Math.round(16 * unit)}px;font-family:var(--body);font-weight:600}
.bar{position:absolute;left:0;bottom:0;height:${Math.round(10 * unit)}px;width:100%;background:var(--accent);transform-origin:left}
.outro{position:absolute;inset:0;display:grid;place-items:center;align-content:center;gap:${Math.round(36 * unit)}px;background:var(--accent);color:var(--on-accent);animation:wipeIn 520ms var(--out) ${outro}ms both}
.outro h2{margin:0;font-size:${Math.round(110 * unit)}px;text-align:center;max-width:16ch}
.outro .cta{font-family:var(--body);font-weight:700;font-size:${Math.round(40 * unit)}px;padding:${Math.round(22 * unit)}px ${Math.round(48 * unit)}px;border-radius:999px;background:var(--on-accent);color:var(--accent);animation:pop 700ms var(--spring) ${outro + 450}ms both}`;
    const scenes = feats
      .map((f, i) => {
        const s0 = intro + i * per;
        return `<section class="scene" style="animation:slideIn 520ms var(--out) ${s0}ms both${i < feats.length - 1 ? `, fadeOut 200ms linear ${s0 + per - 160}ms forwards` : ''}"><div class="tile" style="animation:pop 700ms var(--spring) ${s0 + 120}ms both">${icon(f.icon)}</div><div><div class="idx">0${i + 1} / 0${feats.length}</div><h2 class="display" style="animation:fadeUp 600ms var(--out) ${s0 + 200}ms both">${esc(f.title)}</h2><p style="animation:fadeUp 600ms var(--out) ${s0 + 330}ms both">${esc(f.body)}</p></div><div class="bar" style="animation:grow ${per - 200}ms linear ${s0}ms both"></div></section>`;
      })
      .join('');
    const body = `${scenes}<section class="intro"><div class="mk-wrap">${mark}</div><h1 class="display">${esc(c.brand)}</h1></section><section class="outro"><h2 class="display">${esc(c.ctaHeading)}</h2><span class="cta">${esc(c.primaryCta)}</span></section>`;
    return { template, html: shell(b, w, h, `${c.brand} product reel`, css, body), width: w, height: h, durationMs: outro + 2300 };
  }

  // social-story
  const s = c.stats[0];
  const css = `.p{position:absolute;inset:0;display:grid;align-content:center;padding:${Math.round(96 * unit)}px;gap:${Math.round(30 * unit)}px}
.p1{background:var(--accent);color:var(--on-accent);justify-items:center;animation:wipeOut 450ms var(--in) 1500ms forwards}
.p1 .mk-wrap{width:${Math.round(200 * unit)}px;height:${Math.round(200 * unit)}px;animation:pop 760ms var(--spring) 150ms both}.p1 svg{width:100%;height:100%}
.p1 .name{font-size:${Math.round(90 * unit)}px;animation:fadeUp 600ms var(--out) 450ms both}
.p2{background:var(--canvas);animation:fadeOut 220ms linear 4100ms forwards}
.p2 h1{margin:0;font-size:${Math.round(128 * unit)}px;line-height:.98}
.p2 .w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.08em}.p2 .w span{display:inline-block;animation:rise 640ms var(--out) both}
.p3{background:var(--sunken);animation:fade 300ms linear 4150ms both, fadeOut 220ms linear 6300ms forwards}
.p3 .big{font-size:${Math.round(260 * unit)}px;letter-spacing:-.05em;animation:pop 700ms var(--spring) 4300ms both}
.p3 p{font-size:${Math.round(48 * unit)}px;color:var(--text-2);margin:0;max-width:16ch;animation:fadeUp 600ms var(--out) 4550ms both}
.p4{background:var(--accent);color:var(--on-accent);justify-items:start;align-content:space-between;animation:wipeUp 520ms var(--out) 6350ms both}
.p4 .brand-row{display:flex;align-items:center;gap:${Math.round(20 * unit)}px;font-size:${Math.round(44 * unit)}px;animation:fade 500ms linear 6700ms both}
.p4 .brand-row svg{width:${Math.round(72 * unit)}px;height:${Math.round(72 * unit)}px}
.p4 .end{display:grid;gap:${Math.round(40 * unit)}px;justify-items:start;padding-bottom:${Math.round(120 * unit)}px}
.p4 h2{margin:0;font-size:${Math.round(110 * unit)}px;line-height:1}
.p4 .cta{font-family:var(--body);font-weight:700;font-size:${Math.round(46 * unit)}px;padding:${Math.round(26 * unit)}px ${Math.round(54 * unit)}px;border-radius:999px;background:var(--on-accent);color:var(--accent);animation:pop 700ms var(--spring) 6900ms both}`;
  const words = c.heroHeadline.split(/\s+/);
  const rev = a.reversedSvg.replace(/role="img" aria-label="[^"]*"/, 'aria-hidden="true"').replace(/width="64" height="64"/, '');
  const body = `<section class="p p4"><div class="brand-row display">${rev}<span>${esc(c.brand)}</span></div><div class="end"><h2 class="display">${esc(c.ctaHeading)}</h2><span class="cta">${esc(c.primaryCta)} →</span></div></section>
<section class="p p3"><div class="big display">${esc(s.value)}</div><p>${esc(s.label)}</p></section>
<section class="p p2"><h1 class="display">${words.map((wd, i) => `<span class="w"><span style="animation-delay:${1750 + i * 110}ms">${esc(wd)}</span></span>`).join(' ')}</h1></section>
<section class="p p1"><div class="mk-wrap">${rev}</div><div class="name display">${esc(c.brand)}</div></section>`;
  return { template: 'social-story', html: shell(b, w, h, `${c.brand} story`, css, body), width: w, height: h, durationMs: 9000 };
}

/** Brand loader set: live HTML gallery with copy-paste CSS for each loader. */
export function renderLoaders(b: DesignSystemBundle, c: PageContent): string {
  const t = b.theme;
  const css = `body{margin:0;font-family:${b.type.stacks.body};background:${t.canvas};color:${t.textPrimary}}
main{max-width:1100px;margin:0 auto;padding:64px 24px}h1{font-family:${b.type.stacks.display};font-size:40px;margin:0 0 32px}
.grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
figure{margin:0;background:${t.surface};border:1px solid ${t.borderSubtle};border-radius:16px;padding:28px;display:grid;gap:18px;justify-items:center}
figcaption{font-size:14px;color:${t.textSecondary}}
.l-ring{width:44px;height:44px;border-radius:50%;border:4px solid ${b.colors.scales.brand[100]};border-top-color:${t.accent};animation:spin .9s linear infinite}
.l-dots{display:flex;gap:8px}.l-dots span{width:12px;height:12px;border-radius:50%;background:${t.accent};animation:bob 1s ease-in-out infinite}.l-dots span:nth-child(2){animation-delay:.12s}.l-dots span:nth-child(3){animation-delay:.24s}
.l-bar{width:160px;height:6px;border-radius:99px;background:${b.colors.scales.brand[100]};overflow:hidden;position:relative}.l-bar::after{content:"";position:absolute;inset:0;width:40%;border-radius:inherit;background:${t.accent};animation:slide 1.2s cubic-bezier(.65,0,.35,1) infinite}
.l-pulse{width:44px;height:44px;border-radius:50%;background:${t.accent};animation:pulse 1.3s cubic-bezier(.22,1,.36,1) infinite}
.l-skel{width:180px;display:grid;gap:8px}.l-skel span{height:12px;border-radius:6px;background:linear-gradient(90deg,${t.surfaceSunken} 25%,${b.colors.scales.brand[100]} 50%,${t.surfaceSunken} 75%);background-size:300% 100%;animation:shimmer 1.4s linear infinite}.l-skel span:last-child{width:60%}
@keyframes spin{to{transform:rotate(1turn)}}@keyframes bob{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-8px);opacity:1}}
@keyframes slide{0%{transform:translateX(-110%)}100%{transform:translateX(260%)}}@keyframes pulse{0%{transform:scale(.6);opacity:1}100%{transform:scale(1.3);opacity:0}}@keyframes shimmer{to{background-position:-100% 0}}
@media (prefers-reduced-motion:reduce){[class^="l-"],[class^="l-"] *,[class^="l-"]::after{animation-duration:3s!important}}`;
  const items: Array<[string, string]> = [
    ['l-ring', 'Ring spinner'],
    ['l-dots', 'Bouncing dots'],
    ['l-bar', 'Indeterminate bar'],
    ['l-pulse', 'Pulse'],
    ['l-skel', 'Skeleton shimmer'],
  ];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(c.brand)} loaders</title><link rel="stylesheet" href="${esc(b.type.fontsUrl)}"><style>${css}</style></head>
<body><main><h1>${esc(c.brand)} loading states</h1><div class="grid">${items
    .map(([cls, label]) => `<figure><div class="${cls}" role="status" aria-label="Loading">${cls === 'l-dots' ? '<span></span><span></span><span></span>' : cls === 'l-skel' ? '<span></span><span></span><span></span>' : ''}</div><figcaption>${label}</figcaption></figure>`)
    .join('')}</div></main></body></html>`;
}
