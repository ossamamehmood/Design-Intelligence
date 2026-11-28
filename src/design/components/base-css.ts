/**
 * Base + component CSS shared by every DI web deliverable.
 * Accessible by construction: 44px targets, visible focus, reduced-motion, semantic states,
 * tabular numerals, balanced headings, and print rules. Archetype controls the personality.
 */
import type { DesignSystemBundle } from '../system.js';

export function baseCss(b: DesignSystemBundle): string {
  const a = b.archetype;
  const boldBorders = a.border === 'bold';
  const hard = a.shadow === 'hard';
  const btnRadius = a.radius === 'round' ? 'var(--radius-pill)' : 'var(--radius-md)';
  const eyebrowFont = a.typeContext === 'product-ui' || a.id === 'dark-tech-luxe' ? 'var(--font-mono)' : 'var(--font-body)';
  const headerBg = 'color-mix(in oklab, var(--color-canvas) 90%, transparent)';

  return `*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;min-height:100vh;background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body);font-size:var(--text-base);line-height:var(--leading-base);-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;text-rendering:optimizeLegibility;font-kerning:normal}
img,svg,video,canvas{display:block;max-width:100%;height:auto}
button,input,select,textarea{font:inherit;color:inherit}
h1,h2,h3,h4,h5,h6{margin:0;font-family:var(--font-display);font-weight:var(--heading-weight);text-transform:var(--heading-case);color:var(--color-text);text-wrap:balance}
h1{font-size:var(--text-5xl);line-height:var(--leading-5xl);letter-spacing:var(--tracking-5xl)}
h2{font-size:var(--text-4xl);line-height:var(--leading-4xl);letter-spacing:var(--tracking-4xl)}
h3{font-size:var(--text-2xl);line-height:var(--leading-2xl);letter-spacing:var(--tracking-2xl)}
h4{font-size:var(--text-xl);line-height:var(--leading-xl);letter-spacing:var(--tracking-xl)}
.display{font-size:var(--text-6xl);line-height:var(--leading-6xl);letter-spacing:var(--tracking-6xl)}
p{margin:0;max-width:var(--measure);text-wrap:pretty}
a{color:var(--color-accent-text);text-decoration-thickness:1px;text-underline-offset:.22em}
a:hover{text-decoration-thickness:2px}
strong{font-weight:650}
code,kbd,samp{font-family:var(--font-mono);font-size:.92em}
hr{border:0;border-top:1px solid var(--color-border-subtle);margin:0}
::selection{background:var(--color-accent);color:var(--color-on-accent)}
:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px;border-radius:var(--radius-sm)}
.skip-link{position:absolute;left:var(--space-5);top:-100px;z-index:100;padding:var(--space-3) var(--space-5);background:var(--color-accent);color:var(--color-on-accent);border-radius:var(--radius-md);font-weight:600;text-decoration:none}
.skip-link:focus{top:var(--space-4)}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.container{width:100%;max-width:var(--container-max);margin-inline:auto;padding-inline:var(--gutter)}
.section{padding-block:var(--section-y);position:relative}
.section + .section{border-top:${a.decorative === 'rules' ? '1px solid var(--color-border-subtle)' : '0'}}
.section-alt{background:var(--color-surface-sunken)}
.section-head{display:grid;gap:var(--space-5);margin-bottom:var(--space-11);max-width:46rem}
.section-head.centered{margin-inline:auto;text-align:center;justify-items:center}
.eyebrow{display:inline-flex;align-items:center;gap:.6em;font-family:${eyebrowFont};font-size:var(--text-xs);line-height:1.4;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--color-text-muted)}
.eyebrow::before{content:"";width:1.75em;height:${boldBorders ? 3 : 1}px;background:var(--color-accent)}
.lead{font-size:var(--text-lg);line-height:1.55;color:var(--color-text-secondary)}
.muted{color:var(--color-text-muted)}
.small{font-size:var(--text-sm)}
.mono{font-family:var(--font-mono)}
.num{font-variant-numeric:tabular-nums lining-nums}
.stack{display:grid;gap:var(--stack,var(--space-5));align-content:start}
.cluster{display:flex;flex-wrap:wrap;gap:var(--space-4);align-items:center}
.grid{display:grid;gap:var(--space-7);grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--min,16rem)),1fr))}
.grid > *,.split > *{min-width:0}
.split{display:grid;gap:var(--space-10);align-items:center;grid-template-columns:1fr}
@media (min-width:960px){.split{grid-template-columns:1.05fr .95fr}.split.reverse > :first-child{order:2}}

/* Buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.55em;min-height:var(--touch-target);padding:0 1.35em;border-radius:${btnRadius};border:var(--border-width) solid transparent;font-family:var(--font-body);font-size:var(--text-sm);font-weight:600;line-height:1;letter-spacing:.01em;text-decoration:none;white-space:nowrap;cursor:pointer;transition:background-color var(--duration-fast) var(--ease-standard),color var(--duration-fast) var(--ease-standard),transform var(--duration-fast) var(--ease-standard),box-shadow var(--duration-fast) var(--ease-standard)}
.btn-primary{background:var(--color-accent);color:var(--color-on-accent)${boldBorders ? ';border-color:var(--color-text)' : ''}${hard ? ';box-shadow:var(--shadow-sm)' : ''}}
.btn-primary:hover{background:var(--color-accent-hover)${hard ? ';transform:translate(-1px,-1px);box-shadow:var(--shadow-md)' : ''}}
.btn-secondary{background:transparent;color:var(--color-text);border-color:${boldBorders ? 'var(--color-text)' : 'var(--color-border-strong)'}}
.btn-secondary:hover{background:var(--color-surface-sunken)}
.btn-ghost{background:transparent;color:var(--color-accent-text);padding-inline:.6em}
.btn-ghost:hover{background:var(--color-accent-subtle)}
.btn:active{transform:translateY(1px)}
.btn[disabled],.btn[aria-disabled="true"]{opacity:.55;cursor:not-allowed}
.btn-lg{min-height:52px;padding-inline:1.6em;font-size:var(--text-base)}
.btn .arrow{transition:transform var(--duration-fast) var(--ease-standard)}
.btn:hover .arrow{transform:translateX(3px)}

/* Surfaces */
.card{position:relative;background:var(--color-surface);border:var(--border-width) solid ${boldBorders ? 'var(--color-text)' : 'var(--color-border-subtle)'};border-radius:var(--radius-lg);padding:clamp(var(--space-6),3vw,var(--space-8));box-shadow:var(--shadow-sm)}
.card-elevated{background:var(--color-surface-elevated);box-shadow:var(--shadow-md)}
.card h3{font-size:var(--text-xl);line-height:var(--leading-xl);letter-spacing:var(--tracking-xl)}
.card p{color:var(--color-text-secondary)}
.icon-tile{display:grid;place-items:center;width:44px;height:44px;border-radius:var(--radius-md);background:var(--color-accent-subtle);color:var(--color-accent-text)${boldBorders ? ';border:2px solid var(--color-text)' : ''}}
.icon-tile svg{width:22px;height:22px}
.badge{display:inline-flex;align-items:center;gap:.4em;padding:.3em .7em;border-radius:var(--radius-pill);font-size:var(--text-xs);font-weight:600;line-height:1.2;background:var(--color-accent-subtle);color:var(--color-accent-text)}
.badge-success{background:var(--color-success-subtle);color:var(--color-success)}
.badge-warning{background:var(--color-warning-subtle);color:var(--color-warning)}
.badge-danger{background:var(--color-danger-subtle);color:var(--color-danger)}
.badge-info{background:var(--color-info-subtle);color:var(--color-info)}
.badge-neutral{background:var(--color-surface-sunken);color:var(--color-text-secondary)}
.alert{display:flex;gap:var(--space-4);align-items:flex-start;padding:var(--space-5);border-radius:var(--radius-md);border-inline-start:4px solid;color:var(--color-text)}
.alert-success{background:var(--color-success-subtle);border-color:var(--color-success)}
.alert-warning{background:var(--color-warning-subtle);border-color:var(--color-warning)}
.alert-danger{background:var(--color-danger-subtle);border-color:var(--color-danger)}
.alert-info{background:var(--color-info-subtle);border-color:var(--color-info)}

/* Forms */
.field{display:grid;gap:var(--space-2)}
.label{font-size:var(--text-sm);font-weight:600;color:var(--color-text)}
.hint{font-size:var(--text-sm);color:var(--color-text-muted)}
.input,.select,.textarea{width:100%;min-height:var(--touch-target);padding:.7em .95em;border:var(--border-width) solid var(--color-border-strong);border-radius:var(--radius-md);background:var(--color-surface-elevated);color:var(--color-text);transition:border-color var(--duration-fast) var(--ease-standard),box-shadow var(--duration-fast) var(--ease-standard)}
.input::placeholder,.textarea::placeholder{color:var(--color-text-muted);opacity:1}
.input:focus-visible,.select:focus-visible,.textarea:focus-visible{outline:none;border-color:var(--color-focus);box-shadow:0 0 0 3px color-mix(in oklab,var(--color-focus) 35%,transparent)}
.textarea{min-height:7.5rem;resize:vertical}
.check{display:flex;gap:var(--space-3);align-items:center;min-height:var(--touch-target)}
.check input{width:20px;height:20px;accent-color:var(--color-accent)}

/* Tables */
.table-wrap{width:100%;overflow-x:auto;border:1px solid var(--color-border-subtle);border-radius:var(--radius-lg);background:var(--color-surface)}
table{width:100%;border-collapse:collapse;font-size:var(--text-sm);font-variant-numeric:tabular-nums}
th{font-weight:600;color:var(--color-text-muted);text-align:start;font-size:var(--text-xs);letter-spacing:.06em;text-transform:uppercase;background:var(--color-surface-sunken)}
th,td{padding:.85rem 1rem;border-bottom:1px solid var(--color-border-subtle);white-space:nowrap}
tbody tr:last-child td{border-bottom:0}
tbody tr:hover{background:color-mix(in oklab,var(--color-accent-subtle) 45%,transparent)}
td.num,th.num{text-align:end}

/* Header & navigation */
.site-header{position:sticky;top:0;z-index:30;background:${headerBg};backdrop-filter:saturate(1.3) blur(12px);-webkit-backdrop-filter:saturate(1.3) blur(12px);border-bottom:var(--border-width) solid ${boldBorders ? 'var(--color-text)' : 'var(--color-border-subtle)'}}
.nav{display:flex;align-items:center;justify-content:space-between;gap:var(--space-6);min-height:72px}
.brand{display:inline-flex;align-items:center;gap:.6rem;color:var(--color-text);text-decoration:none;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-lg);letter-spacing:var(--tracking-lg);text-transform:var(--heading-case)}
.brand svg{width:32px;height:32px;flex:none}
.nav-links{display:none;gap:var(--space-2);list-style:none;margin:0;padding:0}
.nav-links a{display:inline-flex;align-items:center;min-height:var(--touch-target);padding:0 .8rem;border-radius:var(--radius-md);color:var(--color-text-secondary);text-decoration:none;font-size:var(--text-sm);font-weight:500}
.nav-links a:hover{color:var(--color-text);background:var(--color-surface-sunken)}
.nav-actions{display:flex;gap:var(--space-3);align-items:center}
@media (min-width:900px){.nav-links{display:flex}}
@media (max-width:560px){.nav-actions .btn-secondary{display:none}}

/* Footer */
.site-footer{padding-block:var(--space-12) var(--space-10);border-top:1px solid var(--color-border-subtle);background:var(--color-surface-sunken);color:var(--color-text-secondary);font-size:var(--text-sm)}
.footer-grid{display:grid;gap:var(--space-9);grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr))}
.footer-grid h2{font-family:var(--font-body);font-size:var(--text-sm);font-weight:600;text-transform:none;letter-spacing:0;margin-bottom:var(--space-4)}
.footer-grid ul{list-style:none;margin:0;padding:0;display:grid;gap:var(--space-1)}
.footer-grid a{color:var(--color-text-secondary);text-decoration:none;display:inline-flex;align-items:center;min-height:var(--touch-target)}
.footer-grid a:hover{color:var(--color-text);text-decoration:underline}
.footer-base{margin-top:var(--space-10);padding-top:var(--space-6);border-top:1px solid var(--color-border-subtle);display:flex;flex-wrap:wrap;gap:var(--space-4);justify-content:space-between}

/* Decorative systems */
.decor-grid{position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(var(--color-border-subtle) 1px,transparent 1px),linear-gradient(90deg,var(--color-border-subtle) 1px,transparent 1px);background-size:56px 56px;-webkit-mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%);mask-image:radial-gradient(ellipse 70% 60% at 50% 30%,#000 30%,transparent 75%);opacity:.7}
.decor-dots{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(color-mix(in oklab,var(--color-text) 22%,transparent) 1.2px,transparent 1.3px);background-size:18px 18px;-webkit-mask-image:linear-gradient(180deg,#000,transparent 70%);mask-image:linear-gradient(180deg,#000,transparent 70%);opacity:.6}
.hero{position:relative;overflow:hidden;isolation:isolate}
.hero > .container{position:relative;z-index:1}

/* Motion */
.reveal{opacity:0;transform:translateY(14px);transition:opacity var(--duration-slow) var(--ease-enter),transform var(--duration-slow) var(--ease-enter)}
.reveal.is-visible{opacity:1;transform:none}
html:not(.js) .reveal{opacity:1;transform:none}
@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms !important;animation-iteration-count:1 !important;transition-duration:.01ms !important;scroll-behavior:auto !important}.reveal{opacity:1;transform:none}}

/* Print */
@media print{.site-header,.skip-link,.nav-actions{display:none}body{background:#fff;color:#000}.section{padding-block:1.5rem;break-inside:avoid}a{color:inherit}}
`;
}

/** Progressive-enhancement runtime: reveal-on-scroll + theme toggle. ~1KB, no dependencies. */
export const BASE_RUNTIME_JS = `(function(){
  var d=document.documentElement;d.classList.add('js');
  var els=[].slice.call(document.querySelectorAll('.reveal'));
  var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduce||!('IntersectionObserver' in window)){els.forEach(function(e){e.classList.add('is-visible')});}
  else{var io=new IntersectionObserver(function(entries){entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('is-visible');io.unobserve(en.target);}})},{rootMargin:'0px 0px -8% 0px',threshold:0.08});els.forEach(function(e){io.observe(e)});}
  document.querySelectorAll('[data-theme-toggle]').forEach(function(btn){btn.addEventListener('click',function(){var cur=d.getAttribute('data-theme')||btn.getAttribute('data-default-theme')||'light';var next=cur==='dark'?'light':'dark';d.setAttribute('data-theme',next);btn.setAttribute('aria-pressed',String(next==='dark'));});});
})();
`;
