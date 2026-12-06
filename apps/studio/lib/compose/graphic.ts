/**
 * DI Composer, part 5: fixed-canvas graphics. Social posts, stories and posters (one canvas), carousels and
 * decks (stacked .di-slide canvases). Layouts follow the archetype: type-led compositions for announcements and
 * numbers, photo-led ones with a proper scrim when an image sells it.
 */
import type { StudioConcept, StudioPlan } from '../engine/engine.mjs';
import type { GraphicContent, SlidesContent } from './content';
import { bars, doc, esc, fitType, icon, kinetic, MOTION_VARS, photo, type Profile, profileOf, withHighlight } from './kit';

const BASE = (p: Profile, w: number, h: number) => `
*,*::before,*::after{box-sizing:border-box}
html,body{margin:0;width:${w}px;background:var(--color-canvas)}
body{color:var(--color-text);font-family:var(--font-body);-webkit-font-smoothing:antialiased;--scale:${p.scale}}
h1,h2,h3{font-family:var(--font-display);font-weight:var(--heading-weight);text-transform:var(--heading-case);margin:0;text-wrap:balance}
p{margin:0;text-wrap:pretty}
ul,ol{margin:0;padding:0;list-style:none}
img,svg{display:block}
.hl{font-style:${p.italic ? 'italic' : 'normal'};color:var(--color-accent-text)${p.eyebrow === 'tag' || p.card === 'hard' ? ';background:var(--fill-accent-img,linear-gradient(var(--color-accent),var(--color-accent))) 0 55%/100% 84% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--color-on-accent);padding:0 .1em;font-style:normal' : ''}}
.cv{position:relative;width:${w}px;height:${h}px;overflow:hidden;background:var(--color-canvas)}
.eb{display:inline-flex;align-items:center;gap:14px;font-size:24px;letter-spacing:.14em;text-transform:uppercase;font-weight:600;${p.eyebrow === 'pill' ? 'background:var(--color-accent-subtle);color:var(--color-accent-text);padding:14px 26px;border-radius:999px;letter-spacing:.04em;text-transform:none;font-size:26px' : p.eyebrow === 'tag' ? 'background:var(--color-text);color:var(--color-canvas);padding:10px 18px;font-family:var(--font-mono)' : p.eyebrow === 'mono' ? 'font-family:var(--font-mono);color:var(--color-accent-text)' : 'color:var(--color-text-secondary)'}}
${p.eyebrow === 'mono' ? '.eb::before{content:"";width:16px;height:16px;background:var(--fill-accent,var(--color-accent))}' : p.eyebrow === 'caps' ? '.eb::before{content:"";width:48px;height:2px;background:currentColor}' : ''}
.mark{display:flex;align-items:center;gap:14px;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:30px}
.mark i{width:48px;height:48px;display:grid;place-items:center;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent);border-radius:${p.eyebrow === 'pill' ? '50%' : p.card === 'hard' ? '0' : 'var(--g-radius-sm,10px)'};font-style:normal;font-size:24px;font-weight:700}
.btn{display:inline-flex;align-items:center;gap:14px;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent);font-weight:600;font-size:28px;padding:22px 34px;border-radius:${p.eyebrow === 'pill' ? '999px' : 'var(--radius-md)'}${p.card === 'hard' ? ';border:3px solid var(--color-text);box-shadow:6px 6px 0 var(--color-text)' : ''}}
.btn svg{width:28px;height:28px}
.ph{margin:0;position:absolute;inset:0;overflow:hidden}
.ph-art{position:absolute;inset:0;background:radial-gradient(80% 60% at 20% 15%,color-mix(in oklch,var(--color-accent) 45%,var(--color-surface)),transparent 65%),radial-gradient(70% 60% at 85% 85%,color-mix(in oklch,var(--color-secondary) 40%,var(--color-surface)),transparent 60%),linear-gradient(160deg,var(--color-surface-sunken),var(--color-surface))}
/* Until (or unless) the photo arrives, the slot is a designed piece: a soft duotone field, a fine dot grid and the
   brand's initial cropped huge, so a post never shows an empty box. */
.ph-art::after{content:"";position:absolute;inset:0;background-image:radial-gradient(color-mix(in oklch,var(--color-text) 14%,transparent) 1.2px,transparent 1.6px);background-size:22px 22px;-webkit-mask-image:linear-gradient(200deg,#000,transparent 70%);mask-image:linear-gradient(200deg,#000,transparent 70%)}
.ph-art::before{content:attr(data-mark);position:absolute;right:-.04em;bottom:-.3em;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--mark-size,620px);line-height:1;letter-spacing:-.04em;color:color-mix(in oklch,var(--color-accent) 62%,transparent);${p.italic ? 'font-style:italic;' : ''}text-transform:var(--heading-case)}
.ph img{position:absolute;inset:0 0 auto 0;width:100%;height:112%;object-fit:cover;opacity:0;transition:opacity .8s ease}
.ph img.in{opacity:1}
.rule{height:${p.divider === 'thick' ? '4px' : '2px'};background:var(--color-text);opacity:${p.divider === 'thick' ? 1 : 0.85}}
.num{font-variant-numeric:tabular-nums}
${MOTION(p)}`;

/**
 * Motion for graphics, in the HTML only. Posts play a short load-in (the headline word by word, then the details);
 * slides animate as each one scrolls into view and chart bars grow from the baseline. Everything sits behind
 * reduced-motion, scroll timelines behind @supports, and .di-still / .di-capturing (exports) show the finished frame.
 */
const MOTION = (p: Profile) => `:root{${MOTION_VARS[p.motion]}}
@keyframes rise{from{opacity:0;translate:0 var(--m-y)}}
@keyframes settle{from{scale:1.1}}
@keyframes grow{from{scale:1 0}}
@media (prefers-reduced-motion:no-preference){
.kin .w{display:inline-block;animation:rise var(--m-load) var(--ease-enter) both;animation-delay:calc(.12s + var(--i) * var(--m-word))}
.cv .eb,.cv .handle,.cv .sub,.cv .details,.cv .foot{animation:rise var(--m-load) var(--ease-enter) both;animation-delay:var(--d,.5s)}
.cv .eb{--d:0s}.cv .handle{--d:.06s}.cv .details{--d:.65s}.cv .foot{--d:.8s}
.ph-art,.ph img.in{animation:settle 2.4s var(--ease-standard) both}
.cv .device,.di-slide .ring{animation:rise 1.4s var(--ease-enter) both}
.di-slide:first-of-type :is(.k,.t,.b,.media,.stat){animation:rise var(--m-load) var(--ease-enter) both}
.di-slide:first-of-type .t{animation-delay:.1s}.di-slide:first-of-type .b{animation-delay:.25s}
@supports (animation-timeline:view()){
/* Each slide clips its overflow, which makes it a scroll container of its own; its content follows the slide's
   timeline on the page instead of view(), which would measure against the slide and never move. */
.di-slide{view-timeline:--slide}
.di-slide:not(:first-of-type) :is(.k,.t,.b,.stat,.media,.ui,.cards li,.bl li,.big-n){animation:rise linear both;animation-timeline:--slide;animation-range:entry 10% entry 70%}
.di-slide:not(:first-of-type) :is(.b,.cards li:nth-child(2),.bl li:nth-child(2)){animation-range:entry 16% entry 76%}
.di-slide:not(:first-of-type) :is(.stat,.ui,.cards li:nth-child(3),.bl li:nth-child(3)){animation-range:entry 22% entry 82%}
.di-slide:not(:first-of-type) .bars rect{transform-box:fill-box;transform-origin:50% 100%;animation:grow linear both;animation-timeline:--slide;animation-range:entry 30% entry 95%}
}
}
.di-still *,.di-still *::before,.di-still *::after,.di-capturing *,.di-capturing *::before,.di-capturing *::after{animation:none!important;transition:none!important}`;

const initial = (b: string) => esc(b[0] ?? 'D');

/** How a photo-led post is composed, by direction, so posts from different directions don't share one layout. */
const POST_LAYOUT: Record<string, 'split' | 'overlay' | 'framed'> = {
  'dark-tech-luxe': 'overlay', 'bold-sport': 'overlay', 'quiet-luxury': 'overlay', 'gallery-avant': 'overlay',
  'soft-organic': 'framed', 'playful-pop': 'framed', 'nordic-calm': 'framed', 'civic-accessible': 'framed', 'swiss-precision': 'framed', 'retro-modern': 'framed',
};

/** Canvas size of each single-canvas graphic DI composes. */
export const GRAPHIC_SIZE: Record<string, [number, number]> = {
  social: [1080, 1350],
  story: [1080, 1920],
  poster: [1240, 1754],
  cover: [1500, 1500],
  thumbnail: [1280, 720],
  linkpreview: [1200, 630],
};

/** Social post, story, poster or cover; wide canvases (thumbnail, link preview) go to renderWide. */
export function renderGraphic(kind: string, c: GraphicContent, plan: StudioPlan, concept: StudioConcept): string {
  const p = profileOf(concept);
  const [w, h] = GRAPHIC_SIZE[kind] ?? GRAPHIC_SIZE.social;
  if (w > h * 1.3) return renderWide(kind, c, plan, concept, w, h);
  const pad = kind === 'poster' || kind === 'story' || kind === 'cover' ? 96 : 84;
  const safeTop = kind === 'story' ? 260 : pad;
  const safeBottom = kind === 'story' ? 260 : pad;
  const photoLed = c.visual === 'photo';
  const big = kind === 'poster' || kind === 'cover';
  // Bold display archetypes set wider type, and uppercase wider still (the longest word must fit the column).
  const gw = /--heading-case:\s*uppercase/.test(concept.css) ? 0.72 : p.scale > 1.1 ? 0.66 : 0.58;
  const max = Math.round((big ? 220 : 180) * Math.min(1.15, p.scale));
  const arrow = icon('arrow', 0, 28);
  let css = BASE(p, w, h);
  let inner: string;
  const layout = photoLed ? POST_LAYOUT[concept.archetypeId] ?? 'split' : 'type';
  const details = c.details.length ? `<div class="details">${c.details.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : '';
  const foot = `<div class="foot"><span class="mark"><i>${initial(c.brand)}</i>${esc(c.brand)}</span><span class="btn"><span>${esc(c.cta)}</span>${arrow}</span></div>`;
  if (layout === 'overlay') {
    // Overlay: the photo fills the frame, a deep scrim carries white type at the foot. Loud and immersive, for
    // directions that sell a mood. The scrim is a fixed near-black so the type reads on any photo or theme.
    const size = fitType(c.headline, w - pad * 2, Math.round(h * (kind === 'story' ? 0.26 : 0.27)), { gw, lh: 0.96, max, min: 56, maxLines: 4 });
    css += `
.cv{color:#fff}
.scrim{position:absolute;inset:0;background:linear-gradient(to top,rgb(8 8 12/.9) 0,rgb(8 8 12/.7) 34%,rgb(8 8 12/0) 66%),linear-gradient(to bottom,rgb(8 8 12/.5),rgb(8 8 12/0) 24%)}
.top{position:absolute;left:${pad}px;right:${pad}px;top:${safeTop}px;display:flex;justify-content:space-between;align-items:center;gap:24px}
.cv .eb{background:rgb(255 255 255/.16);color:#fff;padding:12px 22px;border-radius:999px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.handle{font-size:24px;color:rgb(255 255 255/.82);font-family:var(--font-mono)}
.bottom{position:absolute;left:${pad}px;right:${pad}px;bottom:${safeBottom}px}
.head{font-size:${size}px;line-height:.96;letter-spacing:-.02em;color:#fff}
.cv .hl{background:var(--fill-accent-img,linear-gradient(var(--color-accent),var(--color-accent))) 0 55%/100% 84% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--color-on-accent);padding:0 .1em;font-style:normal}
.sub{font-size:${big ? 34 : 32}px;line-height:1.35;color:rgb(255 255 255/.86);max-width:30ch;margin-top:26px}
.details{display:flex;flex-wrap:wrap;gap:10px 32px;font-size:${big ? 32 : 26}px;color:rgb(255 255 255/.92);margin-top:26px;padding-top:22px;border-top:1px solid rgb(255 255 255/.3)}.details span:first-child{font-weight:700}
.foot{display:flex;justify-content:space-between;align-items:center;gap:24px;margin-top:40px}
.mark{color:#fff}`;
    inner = `<div style="position:absolute;inset:0;--mark-size:${Math.round(h * 0.9)}px">${photo(c.imagePrompt, w, h, concept, c.headline, '', true, c.brand[0] ?? '')}</div><div class="scrim" aria-hidden="true"></div>
<div class="top"><span class="eb">${esc(c.eyebrow)}</span><span class="handle">${esc(c.handle)}</span></div>
<div class="bottom"><h1 class="head kin">${kinetic(c.headline, c.highlight)}</h1><p class="sub">${esc(c.sub)}</p>${details}${foot}</div>`;
  } else if (layout === 'framed') {
    // Framed: the hook leads on the canvas, the photo sits in a card below with the facts as chips on it. Calm,
    // friendly and clearly ordered, for directions that read as considerate rather than loud.
    const size = fitType(c.headline, w - pad * 2, Math.round(h * (kind === 'story' ? 0.2 : 0.21)), { gw, lh: 0.98, max: Math.round(max * 0.92), min: 52, maxLines: 3 });
    const cardH = Math.max(320, Math.round(h * (kind === 'story' ? 0.4 : 0.38)));
    const hard = p.card === 'hard';
    css += `
.cv{padding:${safeTop}px ${pad}px ${safeBottom}px;display:flex;flex-direction:column;gap:${kind === 'story' ? 44 : 34}px}
.frame{display:flex;justify-content:space-between;align-items:center;gap:24px}
.handle{font-size:24px;opacity:.75;font-family:var(--font-mono)}
.head{font-size:${size}px;line-height:.98;letter-spacing:-.025em}
.sub{font-size:${big ? 34 : 30}px;line-height:1.35;color:var(--color-text-secondary);max-width:32ch;margin-top:22px}
.card{position:relative;flex:1;min-height:${cardH}px;border-radius:var(--g-radius-lg,28px);overflow:hidden${hard ? ';border:3px solid var(--color-text);box-shadow:10px 10px 0 var(--color-text)' : ';box-shadow:0 30px 60px -30px rgb(0 0 0/.35)'}}
.details{position:absolute;left:24px;right:24px;bottom:24px;display:flex;flex-wrap:wrap;gap:10px}
.details span{background:var(--color-canvas);color:var(--color-text);padding:12px 20px;border-radius:999px;font-size:${big ? 28 : 24}px;font-weight:600;box-shadow:0 6px 18px -8px rgb(0 0 0/.35)}
.foot{display:flex;justify-content:space-between;align-items:center;gap:24px}`;
    inner = `<div class="frame"><span class="eb">${esc(c.eyebrow)}</span><span class="handle">${esc(c.handle)}</span></div>
<div><h1 class="head kin">${kinetic(c.headline, c.highlight)}</h1><p class="sub">${esc(c.sub)}</p></div>
<div class="card" style="--mark-size:${Math.round(cardH * 1.1)}px">${photo(c.imagePrompt, w - pad * 2, cardH, concept, c.headline, '', true, c.brand[0] ?? '')}${details}</div>
${foot}`;
  } else if (photoLed) {
    // Split: the image owns the top, the type sits on a solid panel so it reads at thumbnail size.
    const split = Math.round(h * (kind === 'story' ? 0.5 : big ? 0.48 : 0.5));
    // Room for the headline: the panel minus its padding, the sub, the details and the footer.
    const room = h - split - Math.round(pad * 0.9) - safeBottom - 90 - 130 - (c.details.length ? 80 : 0);
    const size = fitType(c.headline, w - pad * 2, room, { gw, lh: 0.98, max, min: 56, maxLines: 4 });
    css += `
.top{position:absolute;left:0;right:0;top:0;height:${split}px}
.panel{position:absolute;left:0;right:0;top:${split}px;bottom:0;background:${p.band === 'inverse' ? 'var(--color-text)' : p.band === 'accent' ? 'var(--color-accent)' : 'var(--color-canvas)'};color:${p.band === 'inverse' ? 'var(--color-text-inverse)' : p.band === 'accent' ? 'var(--color-on-accent)' : 'var(--color-text)'};padding:${Math.round(pad * 0.9)}px ${pad}px ${safeBottom}px;display:flex;flex-direction:column;justify-content:space-between}
.panel .hl{${p.band !== 'sunken' ? 'color:inherit;text-decoration:underline;text-decoration-thickness:.06em;text-underline-offset:.12em;background:none' : ''}}
.head{font-size:${size}px;line-height:.98;letter-spacing:-.02em}
.sub{font-size:${big ? 34 : 32}px;line-height:1.35;opacity:.82;max-width:28ch;margin-top:28px}
.foot{display:flex;justify-content:space-between;align-items:center;gap:24px}
/* On a coloured panel the button swaps the panel's own two colours (not currentColor: inside .btn that is the
   button's text colour, which left a white button with light text on dark inverse panels). */
${p.band === 'inverse' ? '.panel .btn{background:var(--color-text-inverse);color:var(--color-text)}' : p.band === 'accent' ? '.panel .btn{background:var(--color-on-accent);color:var(--color-accent)}' : ''}
.chip{position:absolute;left:${pad}px;top:${safeTop}px}
.tagline{position:absolute;right:${pad}px;top:${safeTop}px;background:var(--color-canvas);color:var(--color-text);padding:12px 20px;font-size:22px;border-radius:999px;font-weight:600}
.details{display:flex;flex-wrap:wrap;gap:12px 36px;font-size:${big ? 34 : 26}px;opacity:.9}.details span:first-child{font-weight:700}
.mark{color:inherit}${p.band === 'accent' ? '.panel .mark i{background:var(--color-on-accent);color:var(--color-accent)}' : ''}`;
    inner = `<div class="top" style="--mark-size:${Math.round(split * 1.15)}px">${photo(c.imagePrompt, w, split, concept, c.headline, '', true, c.brand[0] ?? '')}<span class="eb chip" style="background:var(--color-canvas)${p.eyebrow === 'tag' ? ';color:var(--color-text)' : ''}">${esc(c.eyebrow)}</span></div>
<div class="panel"><div><h1 class="head kin">${kinetic(c.headline, c.highlight)}</h1><p class="sub">${esc(c.sub)}</p>${c.details.length ? `<div class="details" style="margin-top:28px">${c.details.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : ''}</div>
<div class="foot"><span class="mark"><i>${initial(c.brand)}</i>${esc(c.brand)}</span><span class="btn"><span>${esc(c.cta)}</span>${arrow}</span></div></div>`;
  } else {
    // Type-led: one huge hook, an accent device, and a quiet frame.
    const room = h - safeTop - safeBottom - 80 - 200 - 110 - (c.details.length ? 180 : 0);
    const size = fitType(c.headline, w - pad * 2, room, { gw, lh: 0.94, max: Math.round(max * 1.1), min: 64, maxLines: 5 });
    const accentBg = p.band === 'accent' || p.card === 'hard';
    css += `
.cv{background:${accentBg ? 'var(--color-accent)' : 'var(--color-canvas)'};color:${accentBg ? 'var(--color-on-accent)' : 'var(--color-text)'};padding:${safeTop}px ${pad}px ${safeBottom}px;display:flex;flex-direction:column;justify-content:space-between}
${accentBg ? '.cv .hl{background:linear-gradient(var(--color-text),var(--color-text)) 0 55%/100% 84% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--color-canvas);padding:0 .08em;font-style:normal}.cv .eb{background:color-mix(in oklch,currentColor 16%,transparent);color:inherit}.cv .mark i{background:var(--color-text);color:var(--color-canvas)}.cv .btn{background:var(--color-text);color:var(--color-canvas)}' : ''}
.frame{display:flex;justify-content:space-between;align-items:center}
.head{font-size:${size}px;line-height:.94;letter-spacing:-.03em}
.sub{font-size:${big ? 38 : 34}px;line-height:1.35;opacity:.8;max-width:26ch;margin-top:40px}
.device{position:absolute;right:-${Math.round(w * 0.16)}px;top:${Math.round(h * 0.08)}px;width:${Math.round(w * 0.62)}px;height:${Math.round(w * 0.62)}px;border-radius:50%;border:${p.divider === 'thick' ? 6 : 2}px solid ${accentBg ? 'color-mix(in oklch,currentColor 35%,transparent)' : 'var(--color-accent)'};opacity:.9}
.device::after{content:"";position:absolute;inset:18%;border-radius:50%;background:${accentBg ? 'color-mix(in oklch,currentColor 12%,transparent)' : 'var(--color-accent-subtle)'}}
.details{display:grid;gap:10px;font-size:28px;border-top:2px solid currentColor;padding-top:28px;margin-bottom:40px}
.details span:first-child{font-weight:700}
.foot{display:flex;justify-content:space-between;align-items:center;gap:24px}
.handle{font-size:24px;opacity:.75;font-family:var(--font-mono)}`;
    inner = `<div class="device" aria-hidden="true"></div>
<div class="frame" style="position:relative"><span class="eb">${esc(c.eyebrow)}</span><span class="handle">${esc(c.handle)}</span></div>
<div style="position:relative"><h1 class="head kin">${kinetic(c.headline, c.highlight)}</h1><p class="sub">${esc(c.sub)}</p></div>
<div style="position:relative">${c.details.length ? `<div class="details">${c.details.map((d) => `<span>${esc(d)}</span>`).join('')}</div>` : ''}<div class="foot"><span class="mark"><i>${initial(c.brand)}</i>${esc(c.brand)}</span><span class="btn"><span>${esc(c.cta)}</span>${arrow}</span></div></div>`;
  }
  // A cover is a title and a picture: no button on it.
  if (kind === 'cover') css += '\n.cv .btn{display:none}';
  return doc(`${c.brand}: ${c.headline}`, css, `<main class="cv" data-di-section="${kind}">${inner}</main>`, { dir: plan.direction });
}

/**
 * Wide canvases: a video thumbnail (1280x720, seen at 168x94 in a feed) and a link preview (1200x630, seen in
 * chats). Both are read in a glance, so the hook is set as big as it fits, there are no buttons, and the image,
 * when there is one, takes the right side. A thumbnail keeps its bottom-right corner clear for the video length.
 */
function renderWide(kind: string, c: GraphicContent, plan: StudioPlan, concept: StudioConcept, w: number, h: number): string {
  const p = profileOf(concept);
  const thumb = kind === 'thumbnail';
  const pad = thumb ? 64 : 60;
  const gw = /--heading-case:\s*uppercase/.test(concept.css) ? 0.72 : p.scale > 1.1 ? 0.66 : 0.58;
  const photoLed = c.visual === 'photo';
  const textW = photoLed ? Math.round(w * (thumb ? 0.56 : 0.58)) - pad * 2 : w - pad * 2 - (thumb ? 0 : 120);
  // Height left for the headline: the frame minus padding, the eyebrow row and (link preview) the sub and the foot.
  const room = h - pad * 2 - 70 - (thumb ? 30 : 150);
  // Short hooks are set huge; a long one (the contract asks for 2-5 words, but a model may send more) shrinks and
  // takes a fourth line rather than running off the canvas.
  const size = fitType(c.headline, textW, room, { gw, lh: 0.94, max: thumb ? 190 : 120, min: thumb ? 56 : 44, maxLines: 4 });
  const accentBg = !photoLed && (p.band === 'accent' || p.card === 'hard');
  let css = BASE(p, w, h);
  css += `
.cv{display:grid;grid-template-columns:${photoLed ? `${thumb ? 56 : 58}% 1fr` : '1fr'};background:${accentBg ? 'var(--color-accent)' : 'var(--color-canvas)'};color:${accentBg ? 'var(--color-on-accent)' : 'var(--color-text)'}}
.txt{position:relative;z-index:1;padding:${pad}px;display:flex;flex-direction:column;justify-content:space-between;gap:24px;min-width:0}
.frame{display:flex;justify-content:space-between;align-items:center;gap:24px}
.head{font-size:${size}px;line-height:.94;letter-spacing:-.03em;overflow-wrap:break-word}
.sub{font-size:30px;line-height:1.3;opacity:.82;max-width:34ch;margin-top:20px}
.foot{display:flex;justify-content:space-between;align-items:center;gap:24px}
.site{font-family:var(--font-mono);font-size:24px;opacity:.8}
.pic{position:relative;min-height:100%;overflow:hidden}
${accentBg ? '.cv .hl{background:linear-gradient(var(--color-text),var(--color-text)) 0 55%/100% 84% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--color-canvas);padding:0 .08em;font-style:normal}.cv .eb{background:color-mix(in oklch,currentColor 16%,transparent);color:inherit}.cv .mark i{background:var(--color-text);color:var(--color-canvas)}' : ''}
.device{position:absolute;right:-${Math.round(h * 0.3)}px;top:-${Math.round(h * 0.2)}px;width:${Math.round(h * 1.1)}px;height:${Math.round(h * 1.1)}px;border-radius:50%;border:${p.divider === 'thick' ? 6 : 2}px solid ${accentBg ? 'color-mix(in oklch,currentColor 35%,transparent)' : 'var(--color-accent)'};opacity:.9;pointer-events:none}
.device::after{content:"";position:absolute;inset:18%;border-radius:50%;background:${accentBg ? 'color-mix(in oklch,currentColor 12%,transparent)' : 'var(--color-accent-subtle)'}}`;
  const head = `<h1 class="head kin">${kinetic(c.headline, c.highlight)}</h1>`;
  // A thumbnail is the hook and the picture; a link preview adds the line under the title and the site name.
  const body = thumb ? `<div>${head}</div>` : `<div>${head}<p class="sub">${esc(c.sub)}</p></div>`;
  const foot = thumb
    ? `<div class="foot"><span class="mark"><i>${initial(c.brand)}</i>${esc(c.brand)}</span></div>`
    : `<div class="foot"><span class="mark"><i>${initial(c.brand)}</i>${esc(c.brand)}</span><span class="site">${esc(c.handle)}</span></div>`;
  // A thumbnail carries no small print: the eyebrow would be 3 px tall in the feed.
  const txt = `<div class="txt">${thumb ? '<div></div>' : `<div class="frame"><span class="eb">${esc(c.eyebrow)}</span></div>`}${body}${foot}</div>`;
  const inner = photoLed
    ? `${txt}<div class="pic" style="--mark-size:${Math.round(h * 0.95)}px">${photo(c.imagePrompt, Math.round(w * (thumb ? 0.44 : 0.42)), h, concept, c.headline, '', true, c.brand[0] ?? '')}</div>`
    : `<div class="device" aria-hidden="true"></div>${txt}`;
  return doc(`${c.brand}: ${c.headline}`, css, `<main class="cv" data-di-section="${kind}">${inner}</main>`, { dir: plan.direction });
}

/** Carousel (1080x1350 slides) or pitch deck (1920x1080 slides). */
export function renderSlides(kind: 'carousel' | 'deck', c: SlidesContent, plan: StudioPlan, concept: StudioConcept): string {
  const p = profileOf(concept);
  const deck = kind === 'deck';
  const [w, h] = deck ? [1920, 1080] : [1080, 1350];
  const pad = deck ? 120 : 84;
  const n = c.slides.length;
  const css =
    BASE(p, w, h) +
    `
.di-slide{position:relative;width:${w}px;height:${h}px;overflow:hidden;padding:${pad}px;display:flex;flex-direction:column;justify-content:space-between;background:var(--color-canvas);color:var(--color-text)}
.di-slide.inv{background:var(--color-text);color:var(--color-text-inverse)}
.di-slide.acc{background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent)}
.di-slide.inv .hl,.di-slide.acc .hl{color:inherit;text-decoration:underline;text-decoration-thickness:.07em;text-underline-offset:.12em;background:none}
.di-slide.inv .eb,.di-slide.acc .eb{color:inherit;background:color-mix(in oklch,currentColor 14%,transparent)}
.di-slide.inv .mark i,.di-slide.acc .mark i{color:inherit;background:currentColor}
.di-slide.inv .mark i b{color:var(--color-text)}.di-slide.acc .mark i b{color:var(--color-accent)}
.mark i b{font-weight:700}
.chrome{display:flex;justify-content:space-between;align-items:center;font-size:${deck ? 24 : 22}px;position:relative;z-index:2}
.dots{display:flex;gap:10px}.dots i{width:${deck ? 12 : 10}px;height:${deck ? 12 : 10}px;border-radius:50%;background:currentColor;opacity:.25}.dots i.on{opacity:1}
.pg{font-family:var(--font-mono);opacity:.7}
.t{font-size:${deck ? 92 : 96}px;line-height:1.02;letter-spacing:-.025em;overflow-wrap:break-word}
.t.xl{font-size:${deck ? 136 : 128}px;line-height:.95}
.b{font-size:${deck ? 34 : 34}px;line-height:1.4;opacity:.8;max-width:${deck ? '46ch' : '26ch'};margin-top:${deck ? 36 : 32}px}
.k{font-family:var(--font-mono);font-size:${deck ? 26 : 24}px;letter-spacing:.12em;text-transform:uppercase;color:var(--color-accent-text);margin-bottom:28px;display:block}
.di-slide.inv .k,.di-slide.acc .k{color:inherit;opacity:.8}
.cols{display:grid;grid-template-columns:1.1fr .9fr;gap:96px;align-items:center;flex:1;padding-block:40px}
.stat b{display:block;white-space:nowrap;font-family:var(--font-display);font-size:${deck ? 200 : 180}px;line-height:.9;letter-spacing:-.04em;color:var(--color-accent-text);font-variant-numeric:tabular-nums}
.di-slide.inv .stat b,.di-slide.acc .stat b{color:inherit}
.stat span{font-size:30px;opacity:.75}
.bl{display:grid;gap:22px;margin-top:40px;font-size:${deck ? 32 : 30}px;padding:0;list-style:none}
.bl li{display:flex;gap:18px;align-items:flex-start}
.bl svg{flex:none;width:34px;height:34px;color:var(--color-accent-text);margin-top:4px}
.di-slide.inv .bl svg,.di-slide.acc .bl svg{color:inherit}
.bars{width:100%;height:auto}
.media{position:relative;height:100%;min-height:${deck ? 640 : 560}px;border-radius:${p.card === 'hard' ? '0' : 'var(--g-radius-lg,24px)'};overflow:hidden}
.media .ph{position:absolute;inset:0}
.ring{position:absolute;right:-${Math.round(w * (deck ? 0.06 : 0.2))}px;top:-${Math.round(h * (deck ? 0.34 : 0.18))}px;width:${Math.round(h * (deck ? 0.72 : 0.52))}px;aspect-ratio:1;border-radius:50%;border:${p.divider === 'thick' ? 6 : 2}px solid color-mix(in oklch,currentColor 30%,transparent);pointer-events:none}
.cols,.statement{position:relative;z-index:1}
.ring::after{content:"";position:absolute;inset:18%;border-radius:50%;background:color-mix(in oklch,currentColor 8%,transparent)}
.big-n{position:absolute;right:${pad}px;bottom:${pad + 70}px;font-family:var(--font-display);font-size:${deck ? 420 : 380}px;line-height:.8;opacity:.07;letter-spacing:-.05em;pointer-events:none}
.ui{background:var(--color-surface);color:var(--color-text);border:1px solid var(--color-border-subtle);border-radius:var(--g-radius-lg,24px);box-shadow:var(--shadow-lg);padding:40px;display:grid;gap:20px}
.ui .row{display:flex;justify-content:space-between;align-items:center;font-size:28px;padding-bottom:18px;border-bottom:1px solid var(--color-border-subtle)}
.ui .row b{font-variant-numeric:tabular-nums}
.ui .row b.ok{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:color-mix(in oklch,var(--color-accent) 14%,transparent);color:var(--color-accent-text)}
.ui .row b.ok svg{width:26px;height:26px}
.cards{display:grid;gap:22px;padding:0;list-style:none;align-content:center}
.cards li{display:grid;grid-template-columns:auto 1fr;gap:32px;align-items:baseline;padding:34px 40px;border-radius:${p.card === 'hard' ? '0' : 'var(--g-radius-md,20px)'};background:color-mix(in oklch,currentColor 5%,transparent);border:1px solid color-mix(in oklch,currentColor 10%,transparent);font-size:34px;line-height:1.3}
.cards li b{font-family:var(--font-mono);font-size:26px;color:var(--color-accent-text);letter-spacing:.06em}
.di-slide.inv .cards li b,.di-slide.acc .cards li b{color:inherit;opacity:.7}
.statement{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;max-width:1500px}
.statement .t{line-height:1}
.statement .b{max-width:52ch}
`;
  // Titles are fitted to their column and a height budget, never a fixed size: uppercase directions set wider.
  const caps = /--heading-case:\s*uppercase/.test(concept.css);
  const tgw = caps ? 0.7 : p.scale > 1.1 ? 0.62 : 0.56;
  const T = (text: string, where: 'col' | 'statement' | 'full' | 'photo', xl: boolean) => {
    const width = where === 'col' ? 860 : where === 'statement' ? (deck ? 1500 : 912) : where === 'photo' ? 912 : deck ? 1500 : 912;
    const height = where === 'photo' ? 300 : deck ? (xl ? 560 : 440) : xl ? 600 : 480;
    const max = xl ? (deck ? 136 : 128) : where === 'statement' ? 118 : deck ? 92 : 96;
    return ` style="font-size:${fitType(text, width, height, { gw: tgw, lh: xl ? 0.95 : 1.02, max, min: 44, maxLines: xl ? 5 : 4 })}px"`;
  };
  const chrome = (i: number) => `<div class="chrome"><span class="mark" style="font-size:${deck ? 28 : 26}px"><i style="width:40px;height:40px;font-size:20px"><b>${initial(c.brand)}</b></i>${esc(c.brand)}</span>${deck ? `<span class="pg">${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}</span>` : `<span class="dots">${c.slides.map((_, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</span>`}</div>`;
  // A stat stays on one line: the figure shrinks to its column instead of wrapping ("2 minutes").
  const statSize = (v: string, width: number) => fitType(v, width, 400, { gw: 0.62, lh: 0.9, max: deck ? 200 : 180, min: 64, maxLines: 1 });
  const bullets = (b?: string[]) => (b?.length ? `<ul class="bl">${b.map((x) => `<li>${icon('check', 0, 34)}<span>${esc(x)}</span></li>`).join('')}</ul>` : '');
  const slides = c.slides
    .map((s, i) => {
      const first = i === 0;
      const last = i === n - 1;
      const tone = first ? (c.visual === 'photo' ? '' : p.band === 'inverse' ? 'inv' : 'acc') : last ? (p.band === 'accent' ? 'inv' : 'acc') : i % 3 === 2 ? 'inv' : '';
      let mid: string;
      if (first && c.visual === 'photo') {
        mid = deck
          ? `<div class="cols"><div><span class="k">${esc(s.kicker)}</span><h1 class="t xl"${T(s.title, 'col', true)}>${esc(s.title)}</h1><p class="b">${esc(s.body)}</p></div><div class="media">${photo(c.imagePrompt, 880, 840, concept, s.title, '', true, c.brand[0] ?? '')}</div></div>`
          : `<div style="position:relative;flex:1;margin:40px -${pad}px;"><div class="media" style="position:absolute;inset:0;border-radius:0">${photo(c.imagePrompt, w, 700, concept, s.title, '', true, c.brand[0] ?? '')}</div></div><div style="margin-bottom:40px"><span class="k">${esc(s.kicker)}</span><h1 class="t"${T(s.title, 'photo', false)}>${esc(s.title)}</h1></div>`;
      } else if (s.data?.length && deck) {
        mid = `<div class="cols"><div><span class="k">${esc(s.kicker)}</span><h${first ? 1 : 2} class="t"${T(s.title, 'col', false)}>${esc(s.title)}</h${first ? 1 : 2}><p class="b">${esc(s.body)}</p>${s.stat ? `<div class="stat" style="margin-top:48px"><b style="font-size:${statSize(s.stat.value, deck ? 870 : 910)}px">${esc(s.stat.value)}</b><span>${esc(s.stat.label)}</span></div>` : ''}</div><div>${bars(s.data, s.labels ?? [])}</div></div>`;
      } else if (s.stat && deck) {
        mid = `<div class="cols"><div><span class="k">${esc(s.kicker)}</span><h${first ? 1 : 2} class="t"${T(s.title, 'col', false)}>${esc(s.title)}</h${first ? 1 : 2}><p class="b">${esc(s.body)}</p>${bullets(s.bullets)}</div><div class="stat"><b style="font-size:${statSize(s.stat.value, deck ? 710 : 910)}px">${esc(s.stat.value)}</b><span>${esc(s.stat.label)}</span></div></div>`;
      } else if (deck && /product/i.test(s.kicker) && c.visual !== 'type') {
        mid = `<div class="cols"><div><span class="k">${esc(s.kicker)}</span><h${first ? 1 : 2} class="t"${T(s.title, 'col', false)}>${esc(s.title)}</h${first ? 1 : 2}><p class="b">${esc(s.body)}</p>${bullets(s.bullets)}</div><div class="ui">${(s.bullets?.length ? s.bullets : ['Live status', 'Risks flagged', 'Decisions logged']).map((x, j) => `<div class="row"><span>${esc(x)}</span><b class="ok">${icon('check', j, 28)}</b></div>`).join('')}</div></div>`;
      } else if (deck && !first && s.bullets && s.bullets.length >= 2) {
        mid = `<div class="cols"><div><span class="k">${esc(s.kicker)}</span><h${first ? 1 : 2} class="t"${T(s.title, 'col', false)}>${esc(s.title)}</h${first ? 1 : 2}><p class="b">${esc(s.body)}</p></div><ul class="cards">${s.bullets.map((x, j) => `<li><b>${String(j + 1).padStart(2, '0')}</b><span>${esc(x)}</span></li>`).join('')}</ul></div>`;
      } else if (deck && !first && !s.stat) {
        mid = `<div class="statement"><span class="k">${esc(s.kicker)}</span><h2 class="t${last ? ' xl' : ''}"${T(s.title, 'statement', last)}>${esc(s.title)}</h2><p class="b">${esc(s.body)}</p></div>`;
      } else {
        mid = `<div style="position:relative;z-index:1"><span class="k">${esc(s.kicker)}</span><h${first ? 1 : 2} class="t${first || last ? ' xl' : ''}"${T(s.title, 'full', first || last)}>${esc(s.title)}</h${first ? 1 : 2}><p class="b">${esc(s.body)}</p>${bullets(s.bullets)}${s.stat ? `<div class="stat" style="margin-top:48px"><b style="font-size:${statSize(s.stat.value, deck ? 1500 : 910)}px">${esc(s.stat.value)}</b><span>${esc(s.stat.label)}</span></div>` : ''}</div>`;
      }
      const big = !first && !last && !deck ? `<span class="big-n" aria-hidden="true">${i}</span>` : '';
      const ring = (first || last) && !(first && c.visual === 'photo') ? '<div class="ring" aria-hidden="true"></div>' : '';
      const foot = deck ? `<div class="chrome"><span style="opacity:.6">${esc(c.handle)}</span><span style="opacity:.6">${esc(c.brand)}</span></div>` : `<div class="chrome"><span style="opacity:.7">${esc(c.handle)}</span><span style="display:flex;align-items:center;gap:10px;font-weight:600">${last ? 'Save this post' : 'Swipe'} ${icon('arrow', 0, 26)}</span></div>`;
      return `<section class="di-slide ${tone}" data-di-section="slide-${i + 1}">${ring}${chrome(i)}${big}${mid}${foot}</section>`;
    })
    .join('\n');
  return doc(`${c.brand} ${deck ? 'pitch deck' : 'carousel'}`, css, slides, { dir: plan.direction });
}
