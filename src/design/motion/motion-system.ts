/**
 * DI Motion Language.
 *
 * Each creative archetype gets its own choreography (how things enter, how controls respond,
 * what moves on scroll) generated as plain CSS + a ~4 KB dependency-free runtime. Principles:
 *  - compositor-only properties (transform, opacity, filter, clip-path); will-change only while moving
 *  - physically-based springs via CSS linear(); cubic-bezier fallbacks for older engines
 *  - progressive enhancement: content is fully visible without JS; native scroll-driven animations
 *    and View Transitions where supported
 *  - prefers-reduced-motion disables movement entirely; auto-moving content has a pause control (WCAG 2.2.2)
 */
import { springPreset } from './springs.js';

export type MotionIntensity = 'none' | 'subtle' | 'expressive';
export type RevealKind = 'fade-up' | 'fade' | 'blur-up' | 'scale-in' | 'clip-up' | 'mask-wipe';

export interface MotionProfile {
  intensity: MotionIntensity;
  reveal: RevealKind;
  mediaReveal: RevealKind;
  textReveal: 'none' | 'words' | 'lines';
  distance: number;
  durationMs: number;
  staggerMs: number;
  ease: string;
  hover: 'lift' | 'glow' | 'tilt' | 'none';
  pressSpring: string; // spring preset name
  popSpring: string;
  magnetic: boolean;
  parallax: boolean;
  marquee: boolean;
  countUp: boolean;
  chartDraw: boolean;
  scrollProgress: boolean;
  viewTransitions: boolean;
}

const BASE: Omit<MotionProfile, 'intensity'> = {
  reveal: 'fade-up', mediaReveal: 'fade-up', textReveal: 'none', distance: 16, durationMs: 620, staggerMs: 70,
  ease: 'cubic-bezier(0.16, 1, 0.3, 1)', hover: 'lift', pressSpring: 'snappy', popSpring: 'smooth', magnetic: false,
  parallax: false, marquee: false, countUp: true, chartDraw: true, scrollProgress: false, viewTransitions: true,
};

const ARCHETYPE_MOTION: Record<string, Partial<MotionProfile>> = {
  'swiss-precision': { reveal: 'fade-up', distance: 12, durationMs: 560, staggerMs: 60, hover: 'lift', marquee: true },
  'editorial-warmth': { reveal: 'fade-up', mediaReveal: 'clip-up', textReveal: 'lines', durationMs: 760, staggerMs: 90, hover: 'none', parallax: true, scrollProgress: true },
  'dark-tech-luxe': { reveal: 'blur-up', mediaReveal: 'scale-in', textReveal: 'words', durationMs: 700, staggerMs: 55, hover: 'glow', magnetic: true, parallax: true, marquee: true },
  'neo-brutalist': { reveal: 'scale-in', mediaReveal: 'scale-in', textReveal: 'words', durationMs: 520, staggerMs: 45, hover: 'lift', pressSpring: 'bouncy', popSpring: 'bouncy', magnetic: true, marquee: true },
  'quiet-luxury': { reveal: 'fade', mediaReveal: 'mask-wipe', textReveal: 'lines', durationMs: 1100, staggerMs: 120, hover: 'none', pressSpring: 'heavy', popSpring: 'heavy', parallax: true, countUp: false },
  'soft-organic': { reveal: 'fade-up', mediaReveal: 'scale-in', durationMs: 700, staggerMs: 80, hover: 'lift', popSpring: 'gentle', parallax: true },
  'playful-pop': { reveal: 'scale-in', mediaReveal: 'scale-in', textReveal: 'words', durationMs: 600, staggerMs: 50, hover: 'tilt', pressSpring: 'bouncy', popSpring: 'bouncy', magnetic: true, marquee: true },
  'nordic-calm': { reveal: 'fade', mediaReveal: 'fade', durationMs: 900, staggerMs: 100, hover: 'none', popSpring: 'gentle', parallax: true },
  'data-dense-pro': { reveal: 'fade', mediaReveal: 'fade', distance: 8, durationMs: 320, staggerMs: 30, hover: 'none', viewTransitions: true },
  'bold-sport': { reveal: 'clip-up', mediaReveal: 'clip-up', textReveal: 'words', durationMs: 480, staggerMs: 40, hover: 'lift', pressSpring: 'snappy', magnetic: true, parallax: true, marquee: true },
  'civic-accessible': { reveal: 'fade', mediaReveal: 'fade', distance: 0, durationMs: 220, staggerMs: 0, hover: 'none', countUp: false, chartDraw: false, viewTransitions: false },
  'retro-modern': { reveal: 'scale-in', mediaReveal: 'scale-in', textReveal: 'words', durationMs: 620, staggerMs: 60, hover: 'lift', pressSpring: 'bouncy', popSpring: 'bouncy', marquee: true },
  'gallery-avant': { reveal: 'fade', mediaReveal: 'mask-wipe', textReveal: 'lines', durationMs: 1000, staggerMs: 110, hover: 'none', parallax: true },
};

export function motionProfileFor(archetypeId: string, intensity: MotionIntensity | 'auto' = 'auto'): MotionProfile {
  const merged = { ...BASE, ...(ARCHETYPE_MOTION[archetypeId] ?? {}) };
  const level: MotionIntensity = intensity === 'auto' ? (archetypeId === 'civic-accessible' ? 'subtle' : archetypeId === 'data-dense-pro' ? 'subtle' : 'expressive') : intensity;
  if (level === 'none') {
    return { ...merged, intensity: 'none', reveal: 'fade', mediaReveal: 'fade', textReveal: 'none', distance: 0, durationMs: 0, staggerMs: 0, hover: 'none', magnetic: false, parallax: false, marquee: false, countUp: false, chartDraw: false, scrollProgress: false, viewTransitions: false };
  }
  if (level === 'subtle') {
    return { ...merged, intensity: 'subtle', textReveal: 'none', distance: Math.min(merged.distance, 10), durationMs: Math.min(merged.durationMs, 520), magnetic: false, parallax: false, hover: merged.hover === 'tilt' ? 'lift' : merged.hover, scrollProgress: false };
  }
  return { ...merged, intensity: 'expressive' };
}

/** Generates the motion stylesheet for a profile. */
export function motionCss(m: MotionProfile): string {
  const press = springPreset(m.pressSpring);
  const pop = springPreset(m.popSpring);
  const hover = springPreset('smooth');
  const enter: Record<RevealKind, string> = {
    'fade-up': `transform:translate3d(0,${m.distance}px,0)`,
    fade: 'transform:none',
    'blur-up': `transform:translate3d(0,${Math.round(m.distance * 0.6)}px,0);filter:blur(10px)`,
    'scale-in': 'transform:scale(.94)',
    'clip-up': 'clip-path:inset(100% 0 0 0);opacity:1',
    'mask-wipe': 'clip-path:inset(0 100% 0 0);opacity:1',
  };
  const revealRules = (Object.keys(enter) as RevealKind[]).map((k) => `.js [data-reveal="${k}"]{${enter[k]}}`).join('\n');
  return `/* DI motion language — ${m.intensity} */
:root{--motion-duration:${m.durationMs}ms;--motion-stagger:${m.staggerMs}ms;--motion-ease:${m.ease};--motion-text-duration:${Math.round(m.durationMs * 1.1)}ms;--motion-text-stagger:${Math.max(30, Math.round(m.staggerMs * 0.9))}ms;--spring-press:${press.easing};--spring-press-duration:${Math.min(press.durationMs, 700)}ms;--spring-pop:${pop.easing};--spring-pop-duration:${Math.min(pop.durationMs, 900)}ms;--spring-hover:${hover.easing};--spring-hover-duration:${Math.min(hover.durationMs, 600)}ms}
@supports not (transition-timing-function:linear(0,1)){:root{--spring-press:${press.fallback};--spring-pop:${pop.fallback};--spring-hover:cubic-bezier(.22,1,.36,1)}}
.js [data-reveal]{opacity:0;transition:opacity var(--motion-duration) var(--motion-ease),transform var(--motion-duration) var(--motion-ease),filter var(--motion-duration) var(--motion-ease),clip-path var(--motion-duration) var(--motion-ease);transition-delay:calc(var(--i,0) * var(--motion-stagger))}
.js [data-reveal="scale-in"]{transition-timing-function:var(--motion-ease),var(--spring-pop),var(--motion-ease),var(--motion-ease);transition-duration:var(--motion-duration),var(--spring-pop-duration),var(--motion-duration),var(--motion-duration)}
${revealRules}
.js [data-reveal].is-in{opacity:1;transform:none;filter:none;clip-path:inset(0 0 0 0)}
.js [data-reveal].is-moving{will-change:transform,opacity}
.split-word{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em;margin-bottom:-.12em}
.split-word>span{display:inline-block;transform:translate3d(0,108%,0);transition:transform var(--motion-text-duration) var(--motion-ease);transition-delay:calc(var(--w,0) * var(--motion-text-stagger) + 80ms)}
.is-in .split-word>span,[data-split].is-in .split-word>span{transform:none}
.btn{transition:transform var(--spring-press-duration) var(--spring-press),background-color var(--duration-fast) var(--ease-standard),color var(--duration-fast) var(--ease-standard),box-shadow var(--duration-fast) var(--ease-standard),border-color var(--duration-fast) var(--ease-standard)}
.btn:active{transform:scale(.97)}
[data-hover="lift"]{transition:transform var(--spring-hover-duration) var(--spring-hover),box-shadow var(--spring-hover-duration) var(--motion-ease)}
[data-hover="lift"]:hover{transform:translate3d(0,-4px,0);box-shadow:var(--shadow-lg)}
[data-hover="tilt"]{transform:perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform var(--spring-hover-duration) var(--spring-hover)}
[data-spotlight]{position:relative;isolation:isolate}
[data-spotlight]::after{content:"";position:absolute;inset:-1px;border-radius:inherit;pointer-events:none;background:radial-gradient(420px circle at var(--mx,50%) var(--my,50%),color-mix(in oklab,var(--color-accent) 22%,transparent),transparent 45%);opacity:0;transition:opacity 260ms var(--motion-ease);z-index:-1}
[data-spotlight]:hover::after{opacity:1}
[data-magnetic]{transform:translate3d(var(--tx,0),var(--ty,0),0);transition:transform var(--spring-pop-duration) var(--spring-pop),background-color var(--duration-fast) var(--ease-standard)}
.marquee{display:flex;align-items:center;gap:var(--space-4)}
.marquee-mask{flex:1;min-width:0;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent);mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)}
.marquee-track{display:flex;align-items:center;gap:var(--space-11);padding:0 var(--space-11) 0 0;width:max-content;list-style:none;margin:0;animation:di-marquee var(--marquee-duration,42s) linear infinite}
.marquee-track>li{white-space:nowrap}
.marquee.is-paused .marquee-track,.marquee-mask:hover .marquee-track,.marquee:focus-within .marquee-track{animation-play-state:paused}
.marquee-toggle{flex:none;display:inline-grid;place-items:center;width:var(--touch-target);height:var(--touch-target);border-radius:50%;border:1px solid var(--color-border-strong);background:var(--color-surface-elevated);color:var(--color-text);cursor:pointer}
.marquee-toggle svg{width:16px;height:16px}
.di-motion-paused .marquee-track{animation-play-state:paused}
.motion-toggle{position:absolute;inset-inline-end:var(--gutter);bottom:var(--space-5);z-index:3;display:inline-grid;place-items:center;width:var(--touch-target);height:var(--touch-target);border-radius:50%;border:1px solid var(--color-border-strong);background:color-mix(in oklab,var(--color-surface-elevated) 88%,transparent);color:var(--color-text);cursor:pointer;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.motion-toggle svg{width:16px;height:16px}
html:not(.js) .motion-toggle{display:none}
.motion-toggle:hover{background:var(--color-surface-elevated)}
@keyframes di-marquee{to{transform:translate3d(-50%,0,0)}}
.count-up{font-variant-numeric:tabular-nums}
.js [data-draw] [data-draw-path]{stroke-dasharray:var(--len,2000);stroke-dashoffset:var(--len,2000);transition:stroke-dashoffset 1600ms var(--motion-ease)}
.js [data-draw].is-in [data-draw-path]{stroke-dashoffset:0}
${m.parallax || m.scrollProgress ? `@supports (animation-timeline:view()){
${m.parallax ? '[data-parallax]{animation:di-parallax linear both;animation-timeline:view();animation-range:cover 0% cover 100%}\n@keyframes di-parallax{from{transform:translate3d(0,var(--parallax,36px),0)}to{transform:translate3d(0,calc(var(--parallax,36px) * -1),0)}}' : ''}
${m.scrollProgress ? '.scroll-progress{position:fixed;inset:0 0 auto 0;height:3px;z-index:60;background:var(--color-accent);transform-origin:0 50%;animation:di-progress linear both;animation-timeline:scroll(root)}\n@keyframes di-progress{from{transform:scaleX(0)}to{transform:scaleX(1)}}' : ''}
}` : ''}
${m.viewTransitions ? '@view-transition{navigation:auto}\n::view-transition-old(root),::view-transition-new(root){animation-duration:280ms;animation-timing-function:cubic-bezier(.2,0,0,1)}' : ''}
@media (prefers-reduced-motion:reduce){.js [data-reveal]{opacity:1!important;transform:none!important;filter:none!important;clip-path:none!important;transition:none!important}.split-word>span{transform:none!important;transition:none!important}.marquee-track{animation:none!important;flex-wrap:wrap;justify-content:center;width:auto;padding:0}.marquee-track [aria-hidden="true"]{display:none}.marquee-mask{-webkit-mask-image:none;mask-image:none}.marquee-toggle,.motion-toggle{display:none}[data-parallax],.scroll-progress{animation:none!important}[data-magnetic],[data-hover="tilt"]{transform:none!important}.js [data-draw] [data-draw-path]{stroke-dashoffset:0!important;transition:none!important}}
`;
}

/** Dependency-free motion runtime (reveals, split text, count-up, chart draw, pointer effects, marquee, theme). */
export const MOTION_RUNTIME_JS = `(function(){
  var d=document.documentElement;d.classList.add('js');
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia&&matchMedia('(pointer: fine)').matches;
  function each(sel,fn){Array.prototype.forEach.call(document.querySelectorAll(sel),fn)}
  var P=window.__diPending=window.__diPending||new Set();
  var PAUSE='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',PLAY='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>';
  // Site-wide "pause motion" preference (WCAG 2.2.2): remembered across pages; shader/3D runtimes listen for di:motion.
  var paused=false;try{paused=localStorage.getItem('di-motion-paused')==='1'}catch(e){}
  if(paused)d.classList.add('di-motion-paused');
  // Upgrade .reveal markup with the page's motion profile; stagger siblings (capped) so grids cascade.
  var dk=d.getAttribute('data-motion-reveal')||'fade-up',dm=d.getAttribute('data-motion-media')||dk;
  each('.reveal:not([data-reveal])',function(el){el.setAttribute('data-reveal',el.hasAttribute('data-media')||el.tagName==='FIGURE'?dm:dk)});
  each('[data-reveal]',function(el){if(el.style.getPropertyValue('--i'))return;var sib=Array.prototype.filter.call(el.parentElement?el.parentElement.children:[],function(s){return s.hasAttribute('data-reveal')});el.style.setProperty('--i',Math.min(Math.max(sib.indexOf(el),0),8))});
  // Split text into masked words (screen readers get one clean copy).
  each('[data-split]',function(el){
    var text=el.textContent.replace(/\\s+/g,' ').trim(); if(!text)return;
    el.textContent='';var sr=document.createElement('span');sr.className='sr-only';sr.textContent=text;el.appendChild(sr);
    text.split(' ').forEach(function(w,i){var o=document.createElement('span');o.className='split-word';o.setAttribute('aria-hidden','true');var n=document.createElement('span');n.textContent=w;o.appendChild(n);el.appendChild(o);el.appendChild(document.createTextNode(' '));o.style.setProperty('--w',i)});
    if(el.getAttribute('data-split')==='lines'){var tops=[];Array.prototype.forEach.call(el.querySelectorAll('.split-word'),function(s){var t=s.offsetTop,ix=tops.indexOf(t);if(ix<0){tops.push(t);ix=tops.length-1}s.style.setProperty('--w',ix)})}
  });
  // Chart draw-on: measure path lengths.
  each('[data-draw] [data-draw-path]',function(p){try{p.style.setProperty('--len',Math.ceil(p.getTotalLength()))}catch(e){}});
  // Count-up numbers keep prefix/suffix/decimals; final value is the real text.
  function countUp(el){var m=el.textContent.trim().match(/^([^\\d-]*)(-?[\\d,]*\\.?\\d+)(.*)$/);if(!m||/\\d/.test(m[3]))return;var target=parseFloat(m[2].replace(/,/g,''));var dec=(m[2].split('.')[1]||'').length;var t0=null,dur=1400;
    function fmt(v){return m[1]+v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec})+m[3]}
    function step(ts){if(t0===null)t0=ts;var k=Math.min(1,(ts-t0)/dur),e=1-Math.pow(1-k,4);el.textContent=fmt(target*e);if(k<1)requestAnimationFrame(step);else{el.textContent=fmt(target);P.delete(el)}}
    P.add(el);el.textContent=fmt(0);requestAnimationFrame(step)}
  var targets=document.querySelectorAll('[data-reveal],[data-split],[data-draw],[data-count]');
  function show(el){el.classList.add('is-in','is-moving');setTimeout(function(){el.classList.remove('is-moving')},2200);if(el.hasAttribute('data-count')&&!reduce)countUp(el)}
  if(reduce||!('IntersectionObserver' in window)){Array.prototype.forEach.call(targets,function(el){el.classList.add('is-in')})}
  else{var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;var t=e.target;if(t.__diSelf)show(t);(t.__diKids||[]).forEach(show);io.unobserve(t)})},{rootMargin:'0px 0px -6% 0px',threshold:0.12});
    // Chromium measures intersection through the target's own clip-path, so a fully clipped (clip-up / mask-wipe)
    // element would never report as visible. Observe its unclipped parent instead and reveal it from there.
    Array.prototype.forEach.call(targets,function(el){var k=el.getAttribute('data-reveal'),p=el.parentElement;if((k==='clip-up'||k==='mask-wipe')&&p){(p.__diKids=p.__diKids||[]).push(el);io.observe(p)}else{el.__diSelf=true;io.observe(el)}})}
  // Pointer effects (fine pointers only, never with reduced motion).
  if(fine&&!reduce){
    each('[data-magnetic]',function(el){var r=null;el.addEventListener('pointermove',function(e){r=r||el.getBoundingClientRect();var x=(e.clientX-r.left-r.width/2)/r.width,y=(e.clientY-r.top-r.height/2)/r.height;el.style.setProperty('--tx',(x*10).toFixed(2)+'px');el.style.setProperty('--ty',(y*8).toFixed(2)+'px')});el.addEventListener('pointerleave',function(){r=null;el.style.setProperty('--tx','0px');el.style.setProperty('--ty','0px')})});
    each('[data-hover="tilt"]',function(el){el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect();el.style.setProperty('--ry',(((e.clientX-r.left)/r.width-.5)*8).toFixed(2)+'deg');el.style.setProperty('--rx',((.5-(e.clientY-r.top)/r.height)*6).toFixed(2)+'deg')});el.addEventListener('pointerleave',function(){el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg')})});
    each('[data-spotlight]',function(el){el.addEventListener('pointermove',function(e){var r=el.getBoundingClientRect();el.style.setProperty('--mx',(e.clientX-r.left)+'px');el.style.setProperty('--my',(e.clientY-r.top)+'px')})});
  }
  // Pause controls (WCAG 2.2.2): constant label + aria-pressed (no double signalling); the icon mirrors the state.
  each('[data-marquee-toggle]',function(btn){btn.addEventListener('click',function(){var m=btn.closest('.marquee');var p=m.classList.toggle('is-paused');btn.setAttribute('aria-pressed',String(p));btn.innerHTML=p?PLAY:PAUSE})});
  function setMotion(p){paused=p;d.classList.toggle('di-motion-paused',p);try{if(p)localStorage.setItem('di-motion-paused','1');else localStorage.removeItem('di-motion-paused')}catch(e){}
    each('[data-motion-toggle]',function(b){b.setAttribute('aria-pressed',String(p));b.innerHTML=p?PLAY:PAUSE});try{window.dispatchEvent(new CustomEvent('di:motion',{detail:{paused:p}}))}catch(e){}}
  each('[data-motion-toggle]',function(b){b.setAttribute('aria-pressed',String(paused));b.innerHTML=paused?PLAY:PAUSE;b.addEventListener('click',function(){setMotion(!paused)})});
  // Theme toggle with a View Transition where available.
  each('[data-theme-toggle]',function(btn){btn.addEventListener('click',function(){var cur=d.getAttribute('data-theme')||btn.getAttribute('data-default-theme')||'light';var next=cur==='dark'?'light':'dark';function apply(){d.setAttribute('data-theme',next);btn.setAttribute('aria-pressed',String(next==='dark'))}if(document.startViewTransition&&!reduce)document.startViewTransition(apply);else apply()})});
})();
`;
