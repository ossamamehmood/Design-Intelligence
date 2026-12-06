/**
 * DI Composer, part 4: the landing page. A hand-built section library that takes its whole look from the
 * direction's tokens and archetype profile, and its words from the model's JSON. Every section is responsive,
 * accessible (landmarks, focus styles, alt text, real buttons and details/summary), and marked with
 * data-di-section so it converts to Figma layers and React components.
 */
import type { StudioConcept, StudioPlan } from '../engine/engine.mjs';
import type { LandingContent } from './content';
import { doc, esc, icon, kinetic, MOTION_VARS, photo, profileOf, sparkArea, type Profile } from './kit';
import { bandSky, heroSky, seedOf, SKY_CSS, skyScript, worldOf, type World } from './world';

const CSS = (p: Profile) => `
${SKY_CSS}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;scroll-behavior:smooth}
body{margin:0;background:var(--color-canvas);color:var(--color-text);font-family:var(--font-body);font-size:var(--text-base);line-height:var(--leading-base);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;--scale:${p.scale};--btn-r:${p.eyebrow === 'pill' ? 'var(--radius-pill)' : 'var(--radius-md)'};--card-r:${p.card === 'hard' ? 'var(--radius-md)' : 'var(--radius-lg)'}}
img,svg{display:block;max-width:100%}
a{color:inherit;text-decoration:none}
h1,h2,h3,h4{font-family:var(--font-display);font-weight:var(--heading-weight);text-transform:var(--heading-case);margin:0;text-wrap:balance;color:inherit}
p{margin:0;text-wrap:pretty}
ul,ol{margin:0;padding:0;list-style:none}
:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px;border-radius:4px}
.wrap{width:min(100% - 2*var(--gutter),var(--container-max));margin-inline:auto}
section{padding-block:var(--section-y)}
.skip{position:absolute;inset-inline-start:16px;top:16px;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.skip:focus{width:auto;height:auto;clip-path:none;z-index:99;background:var(--color-surface);padding:8px 12px}
/* Fit: display type never outgrows its cell. A cell is a size container; --ch is the longest word (or the whole
   figure for numbers that must stay on one line), --gw the face's average glyph width in em. */
.cell{container-type:inline-size;min-width:0}
.fit{font-size:min(var(--fs),calc(100cqi / (var(--ch,8) * var(--gw,.6))))!important}
/* type */
.h1{font-size:calc(var(--text-6xl) * var(--scale));line-height:var(--leading-6xl);letter-spacing:var(--tracking-6xl)}
.h2{--fs:var(--text-4xl);font-size:var(--text-4xl);line-height:var(--leading-4xl);letter-spacing:var(--tracking-4xl)}
.h3{font-size:var(--text-xl);line-height:var(--leading-xl);letter-spacing:var(--tracking-xl)}
.lead{font-size:var(--text-lg);line-height:var(--leading-lg);color:var(--color-text-secondary);max-width:var(--measure)}
.muted{color:var(--color-text-secondary)}
.hl{font-style:${p.italic ? 'italic' : 'normal'};color:var(--color-accent-text)${p.card === 'hard' || p.eyebrow === 'tag' ? ';background:var(--fill-accent-img,linear-gradient(var(--color-accent),var(--color-accent))) 0 55%/100% 84% no-repeat;-webkit-box-decoration-break:clone;box-decoration-break:clone;color:var(--color-on-accent);padding:0 .12em;font-style:normal' : ''}}
.num{font-variant-numeric:tabular-nums}
/* eyebrow */
.eb{display:inline-flex;align-items:center;gap:.6em;font-size:var(--text-xs);line-height:1.2;margin-bottom:var(--space-5);${
  p.eyebrow === 'mono'
    ? 'font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.14em;color:var(--color-accent-text)'
    : p.eyebrow === 'caps'
      ? 'text-transform:uppercase;letter-spacing:.18em;font-weight:600;color:var(--color-text-secondary)'
      : p.eyebrow === 'pill'
        ? 'background:var(--color-accent-subtle);color:var(--color-accent-text);padding:.55em 1em;border-radius:var(--radius-pill);font-weight:600;font-size:var(--text-sm)'
        : 'font-family:var(--font-mono);text-transform:uppercase;letter-spacing:.1em;background:var(--color-text);color:var(--color-canvas);padding:.45em .8em;font-weight:600'
}}
${p.eyebrow === 'mono' ? '.eb::before{content:"";width:8px;height:8px;background:var(--fill-accent,var(--color-accent))}' : p.eyebrow === 'caps' ? '.eb::before{content:"";width:28px;height:1px;background:currentColor}' : ''}
.on-band .eb{color:inherit;${p.eyebrow === 'pill' || p.eyebrow === 'tag' ? 'background:color-mix(in oklch,currentColor 14%,transparent)' : ''}}
/* buttons */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.55em;padding:.9em 1.45em;border-radius:var(--btn-r);font-weight:600;font-size:var(--text-sm);line-height:1;border:1px solid transparent;transition:transform var(--duration-fast) var(--ease-standard),background var(--duration-fast) var(--ease-standard),box-shadow var(--duration-fast) var(--ease-standard);cursor:pointer;white-space:nowrap}
.btn .ic{width:18px;height:18px;transition:transform var(--duration-fast) var(--ease-standard)}
.btn:hover .ic{transform:translateX(3px)}
.btn-p{background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent)}
.btn-p:hover{background:var(--fill-accent-hover,var(--color-accent-hover));transform:translateY(-1px)}
.btn-s{border-color:var(--color-border-strong);color:var(--color-text)}
.btn-s:hover{background:var(--color-surface-sunken)}
${p.card === 'hard' ? '.btn{border:2px solid var(--color-text);box-shadow:4px 4px 0 var(--color-text)}.btn:hover{transform:translate(-2px,-2px);box-shadow:6px 6px 0 var(--color-text)}.btn-s{background:var(--color-surface)}' : ''}
.on-band .btn-p{background:var(--band-fg);color:var(--band-bg)}
.on-band .btn-p:hover{background:color-mix(in oklch,var(--band-fg) 88%,var(--band-bg))}
.actions{display:flex;flex-wrap:wrap;gap:var(--space-3)}
/* header */
.top{position:sticky;top:0;z-index:20;background:color-mix(in oklch,var(--color-canvas) 94%,transparent);backdrop-filter:saturate(1.4) blur(10px);${p.divider === 'none' ? '' : `border-bottom:${p.divider === 'thick' ? '2px solid var(--color-text)' : '1px solid var(--color-border-subtle)'}`}}
.top .wrap{display:flex;align-items:center;justify-content:space-between;gap:var(--space-6);height:72px}
.logo{display:flex;align-items:center;gap:.6em;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-lg);letter-spacing:-.01em}
.mark{width:32px;height:32px;display:grid;place-items:center;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent);border-radius:${p.eyebrow === 'pill' ? '50%' : p.card === 'hard' ? '0' : 'var(--radius-sm)'};font-size:16px;font-weight:700}
.nav{display:flex;gap:var(--space-6);font-size:var(--text-sm);color:var(--color-text-secondary)}
.nav a{display:inline-block;padding:.6em 0;position:relative}
.nav a:hover{color:var(--color-text)}
.nav a::after{content:"";position:absolute;left:0;right:100%;bottom:0;height:1px;background:currentColor;transition:right var(--duration-base) var(--ease-standard)}
.nav a:hover::after{right:0}
/* hero */
.hero{padding-block:clamp(48px,7vw,104px) var(--section-y);position:relative;overflow:hidden}
${p.texture === 'grid' ? '.hero::before{content:"";position:absolute;inset:0;background-image:linear-gradient(var(--color-border-subtle) 1px,transparent 1px),linear-gradient(90deg,var(--color-border-subtle) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(ellipse 80% 70% at 30% 20%,#000 20%,transparent 75%);opacity:.55;pointer-events:none}' : p.texture === 'dots' ? '.hero::before{content:"";position:absolute;inset:0;background-image:radial-gradient(color-mix(in oklch,var(--color-accent) 40%,transparent) 1.5px,transparent 1.5px);background-size:22px 22px;mask-image:linear-gradient(180deg,#000,transparent 70%);opacity:.5;pointer-events:none}' : ''}
.hero .wrap{position:relative;z-index:2}
.hero.has-sky::before{z-index:1;opacity:.22}
.hero.has-sky .lead,.hero.has-sky .stats span${p.eyebrow === 'tag' || p.eyebrow === 'pill' ? '' : ',.hero.has-sky .eb'}{color:var(--color-text)}
.hero.has-sky .stats,.hero.has-sky .stats>div+div{border-color:color-mix(in srgb,var(--color-text) 22%,transparent)}
/* stage: a product hero over the light field, the app as a glass window with a glow beneath */
.stage .visual::before{content:"";position:absolute;inset:12% 6% -4%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--color-accent) 55%,transparent),transparent);filter:blur(48px);z-index:-1;pointer-events:none}
.stage .app{background:color-mix(in srgb,var(--color-surface) 76%,transparent);backdrop-filter:blur(20px) saturate(1.4);-webkit-backdrop-filter:blur(20px) saturate(1.4);border-color:color-mix(in srgb,var(--color-text) 14%,transparent)}
.stage .app-bar{background:color-mix(in srgb,var(--color-surface-sunken) 60%,transparent)}
.di-still .stage .app,.di-capturing .stage .app{background:var(--color-surface);backdrop-filter:none}
/* glass stack: the showcase as layered cards instead of a second app window */
.stack{position:relative;aspect-ratio:5/4;isolation:isolate}
.stack::before{content:"";position:absolute;inset:6%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--color-accent) 42%,transparent),transparent);filter:blur(36px);z-index:-1}
.glass{position:absolute;border-radius:var(--card-r);padding:var(--space-5);${p.card === 'hard' ? 'background:var(--color-surface);border:2px solid var(--color-text);box-shadow:6px 6px 0 var(--color-text)' : 'background:color-mix(in srgb,var(--color-surface) 80%,transparent);backdrop-filter:blur(18px) saturate(1.3);-webkit-backdrop-filter:blur(18px) saturate(1.3);border:1px solid color-mix(in srgb,var(--color-text) 12%,transparent);box-shadow:var(--shadow-lg)'}}
.di-still .glass,.di-capturing .glass{backdrop-filter:none;background:var(--color-surface)}
.glass small{display:block;font-size:var(--text-xs);color:var(--color-text-muted);margin-bottom:6px}
.glass .kpi{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.glass .kpi b{font-family:var(--font-display);font-size:var(--text-3xl);line-height:1;font-variant-numeric:tabular-nums}
.glass .spark{height:96px;margin-top:var(--space-3)}
.s1{left:0;top:4%;width:62%;z-index:1}
.s2{right:0;top:40%;width:58%;z-index:2;display:grid;gap:10px}
.s2 .r{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:10px;align-items:center;font-size:var(--text-sm)}
.s2 .r span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.s2 .r em{font-style:normal;font-weight:600;font-variant-numeric:tabular-nums}
.s2 .dot{width:8px;height:8px;border-radius:50%;background:var(--fill-accent,var(--color-accent))}
.s2 .r:nth-child(2) .dot{background:var(--color-warning,#d9a400)}.s2 .r:nth-child(3) .dot{background:var(--color-success,#1f9d55)}
.s3{left:6%;bottom:0;width:54%;z-index:3;display:flex;gap:12px;align-items:center}
.s3 .ic{flex:none;width:36px;height:36px;padding:8px;border-radius:50%;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent)}
.s3 b{display:block;font-size:var(--text-sm);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.s3 span{font-size:var(--text-xs);color:var(--color-text-secondary)}
.s3>div{min-width:0}
.hero-grid{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);gap:clamp(32px,5vw,88px);align-items:center}
.hero-copy .h1{margin-bottom:var(--space-6)}
.hero-copy .lead{margin-bottom:var(--space-8)}
.hero.centered .hero-grid,.hero.product-shot .hero-grid{grid-template-columns:1fr;text-align:center;justify-items:center}
.hero.centered .lead,.hero.product-shot .lead{margin-inline:auto}
.hero.centered .actions,.hero.product-shot .actions,.hero.centered .stats,.hero.product-shot .stats{justify-content:center}
.hero.centered .h1,.hero.product-shot .h1{max-width:18ch}
.hero.centered .visual,.hero.product-shot .visual{width:100%;max-width:1080px;margin-top:var(--space-6)}
.hero.editorial .hero-grid,.hero.bold-type .hero-grid{grid-template-columns:minmax(0,1.3fr) minmax(0,.7fr);align-items:end}
.hero.editorial .h1,.hero.bold-type .h1{font-size:calc(var(--text-6xl) * var(--scale) * 1.06)}
.hero.bold-type .h1{text-transform:uppercase;letter-spacing:-.02em;line-height:.95}
/* The headline fits its column: the longest word never clips and long headlines stay within a few lines. */
.hero-copy{container-type:inline-size;width:100%}
.hero .hero-copy .h1{--h1-base:calc(var(--text-6xl) * var(--scale));font-size:max(1.5rem,min(var(--h1-base),calc(100cqi / (var(--fit,12) * var(--gw,.56)))));overflow-wrap:break-word}
.hero.editorial .hero-copy .h1,.hero.bold-type .hero-copy .h1{--h1-base:calc(var(--text-6xl) * var(--scale) * 1.06)}
.hero.split .hero-copy .h1,.hero.editorial .hero-copy .h1{max-width:18ch}
.stats{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));margin-top:var(--space-10);border-top:1px solid var(--color-border-subtle);width:100%;max-width:560px}
.hero.centered .stats,.hero.product-shot .stats{margin-inline:auto}
.stats>div{padding:var(--space-5) var(--space-5) 0 0}
.stats>div+div{padding-left:var(--space-5);border-left:1px solid var(--color-border-subtle)}
.stats b{--fs:var(--text-2xl);display:block;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-2xl);line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap;margin-bottom:var(--space-1)}
.stats span{display:block;font-size:var(--text-sm);line-height:1.35;color:var(--color-text-secondary)}
/* visuals */
.visual{position:relative}
.ph{margin:0;position:relative;overflow:hidden;border-radius:${p.card === 'hard' ? '0' : 'var(--radius-xl)'};aspect-ratio:4/5;background:var(--color-surface-sunken);${p.card === 'hard' ? 'border:2px solid var(--color-text);box-shadow:8px 8px 0 var(--color-text)' : ''}}
.ph.wide{aspect-ratio:16/10}
.ph-art{position:absolute;inset:0;background:linear-gradient(155deg,color-mix(in oklch,var(--color-accent) 12%,var(--color-surface-sunken)),var(--color-surface-sunken) 55%,color-mix(in oklch,var(--color-text) 6%,var(--color-surface-sunken)))}
.ph img{position:absolute;inset:0 0 auto 0;width:100%;height:112%;object-fit:cover;opacity:0;transition:opacity .8s var(--ease-standard)}
.ph img.in{opacity:1}
.float{position:absolute;left:clamp(-28px,-2vw,-12px);bottom:clamp(20px,4vw,40px);background:var(--color-surface);color:var(--color-text);padding:var(--space-4) var(--space-5);border-radius:var(--card-r);box-shadow:var(--shadow-lg);display:flex;align-items:center;gap:var(--space-3);max-width:min(340px,92%);${p.card === 'hard' ? 'border:2px solid var(--color-text);box-shadow:4px 4px 0 var(--color-text)' : ''}}
.float b{font-family:var(--font-display);font-size:var(--text-2xl);line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;flex:none}
.float span{font-size:var(--text-xs);color:var(--color-text-secondary);line-height:1.3}
.app{background:var(--color-surface);border:1px solid var(--color-border-subtle);border-radius:var(--radius-xl);box-shadow:var(--shadow-lg);overflow:hidden;text-align:left;font-size:var(--text-sm);${p.card === 'hard' ? 'border:2px solid var(--color-text);box-shadow:8px 8px 0 var(--color-text);border-radius:var(--radius-md)' : p.card === 'glow' ? 'box-shadow:0 0 0 1px color-mix(in oklch,var(--color-accent) 30%,transparent),0 30px 80px -20px color-mix(in oklch,var(--color-accent) 35%,transparent)' : ''}}
.app-bar{display:flex;align-items:center;gap:6px;padding:12px 16px;border-bottom:1px solid var(--color-border-subtle);background:var(--color-surface-sunken)}
.app-bar i{width:10px;height:10px;border-radius:50%;background:var(--color-border-strong);opacity:.5}
.app-bar span{margin-left:10px;font-size:var(--text-xs);color:var(--color-text-muted);font-family:var(--font-mono)}
.app-body{display:grid;grid-template-columns:168px 1fr}
.app-side{padding:16px 12px;border-right:1px solid var(--color-border-subtle);display:grid;gap:4px;align-content:start}
.app-side a{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:var(--radius-sm);color:var(--color-text-secondary)}
.app-side a .ic{width:16px;height:16px}
.app-side a.on{background:var(--color-accent-subtle);color:var(--color-accent-text);font-weight:600}
.app-main{padding:20px 22px;display:grid;gap:16px;min-width:0}
.app-kpi{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.app-kpi small{display:block;color:var(--color-text-muted);font-size:var(--text-xs);margin-bottom:4px}
.app-kpi b{font-family:var(--font-display);font-size:var(--text-3xl);line-height:1;font-variant-numeric:tabular-nums}
.delta{font-size:var(--text-xs);font-weight:600;padding:4px 8px;border-radius:var(--radius-pill);background:var(--color-success-subtle);color:var(--color-success)}
.spark{width:100%;height:150px}
.app-table{display:grid;border-top:1px solid var(--color-border-subtle)}
.app-table div{display:grid;grid-template-columns:1fr auto 88px;gap:12px;align-items:center;padding:10px 0;border-bottom:1px solid var(--color-border-subtle)}
.app-table div:last-child{border-bottom:0}
.app-table em{font-style:normal;font-variant-numeric:tabular-nums;font-weight:600}
.pill{justify-self:end;font-size:11px;padding:3px 8px;border-radius:var(--radius-pill);background:var(--color-surface-sunken);color:var(--color-text-secondary)}
.typeart{position:relative;aspect-ratio:4/5;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent);border-radius:${p.card === 'hard' ? '0' : 'var(--radius-xl)'};overflow:hidden;display:grid;align-content:space-between;padding:var(--space-8);${p.card === 'hard' ? 'border:2px solid var(--color-text);box-shadow:8px 8px 0 var(--color-text)' : ''}}
.typeart::before{content:"";position:absolute;inset:0;background-image:radial-gradient(circle at 78% 22%,transparent 0 23%,color-mix(in oklch,currentColor 22%,transparent) 23% 23.4%,transparent 23.4% 33%,color-mix(in oklch,currentColor 16%,transparent) 33% 33.3%,transparent 33.3%),linear-gradient(color-mix(in oklch,currentColor 10%,transparent) 1px,transparent 1px);background-size:100% 100%,100% 48px}
.typeart .big{--fs:clamp(9rem,22vw,20rem);position:relative;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:clamp(9rem,22vw,20rem);line-height:.8;letter-spacing:-.04em}
.typeart .cap{position:relative;display:flex;justify-content:space-between;gap:12px;font-size:var(--text-sm);border-top:1px solid color-mix(in oklch,currentColor 40%,transparent);padding-top:var(--space-4)}
/* immersive hero: the photo fills the screen and the headline sits on it */
.hero.immersive{min-height:min(92vh,900px);display:flex;align-items:flex-end;color:#fff;padding-block:clamp(140px,20vh,220px) clamp(56px,8vw,104px);isolation:isolate;overflow:hidden}
.hero.immersive::before{display:none}
.hero.immersive .bleed{position:absolute;inset:0 0 calc(var(--m-par,0px) * -1);z-index:-2;margin:0}
.hero.immersive .bleed .ph{position:absolute;inset:0;aspect-ratio:auto;border-radius:0;border:0;box-shadow:none}
.hero.immersive .bleed .ph-art{background:linear-gradient(160deg,color-mix(in oklch,var(--color-accent) 45%,#15120f),#0d0c0b)}
.hero.immersive .scrim{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,rgb(0 0 0/.28) 0,rgb(0 0 0/0) 28%,rgb(0 0 0/.18) 52%,rgb(0 0 0/.72) 100%)}
.hero.immersive .hero-grid{grid-template-columns:minmax(0,1fr)}
.hero.immersive .hero-copy{max-width:920px}
.hero.immersive .hero-copy .h1{max-width:16ch;text-shadow:0 2px 30px rgb(0 0 0/.25)}
.hero.immersive .lead{color:rgb(255 255 255/.88)}
.hero.immersive .eb{color:#fff;${p.eyebrow === 'pill' || p.eyebrow === 'tag' ? 'background:rgb(255 255 255/.16);backdrop-filter:blur(8px)' : ''}}
.hero.immersive .hl{${p.card === 'hard' || p.eyebrow === 'tag' ? '' : 'color:inherit'}}
.hero.immersive .btn-s{color:#fff;border-color:rgb(255 255 255/.55);background:rgb(255 255 255/.06);backdrop-filter:blur(8px)}
.hero.immersive .btn-s:hover{background:rgb(255 255 255/.16)}
.hero.immersive .stats{border-color:rgb(255 255 255/.32)}
.hero.immersive .stats>div+div{border-color:rgb(255 255 255/.32)}
.hero.immersive .stats span{color:rgb(255 255 255/.78)}
/* light worlds: the highlight words carry a gradient of the accent into the text colour (live view only) */
html:not(.di-still):not(.di-capturing) .fx .hero .hl .w{background:linear-gradient(100deg,var(--color-accent-text),color-mix(in srgb,var(--color-accent-text) 45%,var(--color-text)));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
/* gallery: an editorial grid of photos with captions */
.gal{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:clamp(200px,24vw,360px);gap:var(--space-5)}
.gi{position:relative;margin:0;grid-column:span 5}
.gi .ph{position:absolute;inset:0;aspect-ratio:auto;height:100%}
.gi:nth-child(1){grid-column:span 7;grid-row:span 2}
.gal.n4 .gi:nth-child(4),.gal.n6 .gi:nth-child(n+4){grid-column:span 12}
.gal.n6 .gi:nth-child(n+4){grid-column:span 4}
.gal.n5 .gi:nth-child(n+4){grid-column:span 6}
.gi figcaption{position:absolute;left:var(--space-4);bottom:var(--space-4);z-index:1;background:color-mix(in oklch,var(--color-canvas) 92%,transparent);backdrop-filter:blur(6px);color:var(--color-text);font-size:var(--text-sm);font-weight:600;padding:.5em .9em;border-radius:${p.card === 'hard' ? '0' : 'var(--radius-pill)'};max-width:calc(100% - 2*var(--space-4))}
/* footer wordmark */
.wordmark{margin-top:var(--space-12);overflow:hidden;line-height:.78;user-select:none}
.wordmark span{--fs:22rem;display:block;font-family:var(--font-display);font-weight:var(--heading-weight);text-transform:var(--heading-case);letter-spacing:-.045em;white-space:nowrap;color:color-mix(in srgb,var(--color-text) 9%,var(--color-canvas));padding-bottom:.04em;-webkit-mask-image:linear-gradient(180deg,#000 30%,transparent);mask-image:linear-gradient(180deg,#000 30%,transparent)}
/* proof */
.proof{padding-block:var(--space-10);${p.divider === 'none' ? '' : `border-block:${p.divider === 'thick' ? '2px solid var(--color-text)' : '1px solid var(--color-border-subtle)'}`}}
.proof .wrap{display:grid;grid-template-columns:minmax(120px,180px) minmax(0,1fr);align-items:center;gap:var(--space-10)}
.proof small{font-size:var(--text-xs);text-transform:uppercase;letter-spacing:.14em;line-height:1.5;color:var(--color-text-muted)}
.proof ul{display:grid;grid-template-columns:repeat(var(--n,5),minmax(0,1fr));gap:var(--space-4) var(--space-8);align-items:center}
.proof li{font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-base);line-height:1.25;text-align:center;text-wrap:balance;color:var(--color-text-muted);letter-spacing:-.01em;opacity:.9}
/* section heads */
.head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.8fr);gap:var(--space-8) clamp(32px,6vw,96px);align-items:end;margin-bottom:clamp(40px,5vw,72px)}
.head .lead{justify-self:end}
/* cards */
.card{padding:var(--space-8);border-radius:var(--card-r);${
  p.card === 'flat'
    ? 'background:var(--color-surface);border:1px solid var(--color-border-subtle)'
    : p.card === 'soft'
      ? 'background:var(--color-surface);box-shadow:var(--shadow-md)'
      : p.card === 'hard'
        ? 'background:var(--color-surface);border:2px solid var(--color-text);box-shadow:6px 6px 0 var(--color-text)'
        : p.card === 'glow'
          ? 'background:linear-gradient(180deg,color-mix(in oklch,var(--color-accent) 7%,var(--color-surface)),var(--color-surface) 40%);border:1px solid color-mix(in oklch,var(--color-accent) 22%,var(--color-border-subtle))'
          : 'padding:var(--space-6) 0 0;border-top:1px solid var(--color-border-strong);border-radius:0'
}}
.card{transition:transform var(--duration-base) var(--ease-standard),box-shadow var(--duration-base) var(--ease-standard)}
${p.card === 'bare' ? '' : '.card:hover{transform:translateY(-3px)}'}
.fi{width:48px;height:48px;display:grid;place-items:center;border-radius:var(--radius-md);background:var(--color-accent-subtle);color:var(--color-accent-text);margin-bottom:var(--space-6)}
.card h3{margin-bottom:var(--space-3)}
.card p{color:var(--color-text-secondary)}
.grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-6)}
.grid3>.card,.grid2>.card{display:grid;grid-row:span 3;grid-template-rows:subgrid;row-gap:0;align-content:start}
.grid3,.grid2{grid-auto-rows:auto}
.grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-6)}
.bento{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:var(--space-5)}
.bento .card{grid-column:span 2}
.bento .card:first-child{grid-column:span 4;grid-row:span 2;display:flex;flex-direction:column;justify-content:space-between;background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent);border-color:transparent}
.bento .card:first-child p{color:color-mix(in oklch,var(--color-on-accent) 82%,transparent)}
.bento .card:first-child .fi{background:color-mix(in oklch,var(--color-on-accent) 16%,transparent);color:var(--color-on-accent)}
.bento-art{flex:1;display:flex;flex-direction:column;justify-content:center;padding-block:var(--space-6);min-height:140px}
.bento-art .spark{width:100%;height:150px}
.bento-art b{--fs:clamp(3.5rem,7vw,var(--text-6xl));font-family:var(--font-display);font-weight:var(--heading-weight);font-size:clamp(3.5rem,7vw,var(--text-6xl));line-height:.9;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.bento-art span{margin-top:var(--space-2);opacity:.8}
.bento .card:first-child h3{font-size:var(--text-4xl);line-height:var(--leading-4xl);max-width:14ch}
.bento.n5 .card:nth-child(n+4){grid-column:span 3}
.bento.n4 .card:nth-child(4){grid-column:span 6}
.rows{border-top:1px solid var(--color-border-strong)}
.rows>li{display:grid;grid-template-columns:72px minmax(0,1fr) minmax(0,1.1fr);gap:var(--space-8);padding-block:var(--space-8);border-bottom:1px solid var(--color-border-subtle);align-items:baseline}
.rows .n{font-family:var(--font-mono);font-size:var(--text-sm);color:var(--color-accent-text)}
.rows h3{font-size:var(--text-2xl);line-height:var(--leading-2xl)}
.rows p{color:var(--color-text-secondary)}
.fsplit{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(40px,7vw,112px);align-items:start}
.fsplit .head-side{position:sticky;top:110px}
.fsplit .head-side .lead{margin-top:var(--space-5)}
.fsplit .grid2>div{padding-top:var(--space-6);border-top:1px solid var(--color-border-subtle)}
.fsplit .grid2 .ic{color:var(--color-accent-text);margin-bottom:var(--space-4)}
.fsplit .grid2 h3{margin-bottom:var(--space-2)}
.fsplit .grid2 p{color:var(--color-text-secondary)}
/* showcase */
.show{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(40px,7vw,112px);align-items:center}
.show.flip .show-copy{order:-1}
.show-copy .h2{margin-bottom:var(--space-5)}
.show-copy .lead{margin-bottom:var(--space-8)}
.ticks{display:grid;gap:var(--space-4)}
.ticks li{display:flex;gap:var(--space-3);align-items:flex-start}
.ticks .ic{flex:none;width:22px;height:22px;color:var(--color-accent-text);margin-top:2px}
.alt{background:var(--color-surface-sunken)}
/* steps */
.steps{display:grid;grid-template-columns:repeat(var(--n,3),minmax(0,1fr));grid-template-rows:auto auto auto;column-gap:var(--space-8);row-gap:0;counter-reset:s}
.steps li{position:relative;display:grid;grid-row:span 3;grid-template-rows:subgrid;align-content:start;padding-top:var(--space-8);border-top:${p.divider === 'thick' ? '2px solid var(--color-text)' : '1px solid var(--color-border-strong)'}}
.steps li::before{counter-increment:s;content:counter(s,decimal-leading-zero);display:block;font-family:var(--font-display);font-size:var(--text-5xl);line-height:1;color:var(--color-accent-text);margin-bottom:var(--space-6);font-variant-numeric:tabular-nums}
.steps h3{margin-bottom:var(--space-3);align-self:end}
.steps p{color:var(--color-text-secondary)}
/* bands */
.band{--band-bg:var(--color-text);--band-fg:var(--color-text-inverse);background:var(--band-bg);color:var(--band-fg)}
.band.accent{--band-bg:var(--color-accent);--band-fg:var(--color-on-accent)}
.band.sunken{--band-bg:var(--color-surface-sunken);--band-fg:var(--color-text)}
.band .muted,.band .lead{color:color-mix(in oklch,var(--band-fg) 76%,var(--band-bg))}
.bigstats{display:grid;grid-template-columns:minmax(0,1fr);gap:clamp(40px,5vw,72px)}
.bigstats>.cell .h2{max-width:20ch}
.bigstats ul{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:var(--space-6)}
.bigstats li{border-top:1px solid color-mix(in oklch,var(--band-fg) 30%,transparent);padding-top:var(--space-5)}
.bigstats b{--fs:clamp(2.5rem,5.2vw,var(--text-6xl));display:block;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:clamp(2.5rem,5.2vw,var(--text-6xl));white-space:nowrap;line-height:1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;margin-bottom:var(--space-3)}
.bigstats span{font-size:var(--text-sm);color:color-mix(in oklch,var(--band-fg) 76%,var(--band-bg))}
/* testimonials */
.quotes{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:var(--space-6);align-items:stretch}
.q{margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:var(--space-8)}
.q blockquote{margin:0;font-size:var(--text-lg);line-height:var(--leading-lg)}
.q.main blockquote{font-family:var(--font-display);font-size:var(--text-3xl);line-height:var(--leading-3xl);letter-spacing:var(--tracking-3xl)}
.q.main.long blockquote{font-size:var(--text-2xl);line-height:var(--leading-2xl)}
.q.main blockquote::before{content:"\\201C";display:block;font-size:2.4em;line-height:.6;color:var(--color-accent-text);margin-bottom:.15em}
.q figcaption{display:flex;align-items:center;gap:var(--space-3);font-size:var(--text-sm)}
.q figcaption b{display:block}
.q figcaption span{color:var(--color-text-secondary)}
.av{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--color-accent-subtle);color:var(--color-accent-text);font-weight:700;flex:none}
.qcol{display:grid;gap:var(--space-6)}
/* pricing */
.plans{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:var(--space-6);align-items:stretch}
.plan{display:flex;flex-direction:column;gap:var(--space-5)}
.plan .price b{--fs:var(--text-5xl);display:block;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-5xl);line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap;letter-spacing:-.02em}
.plan .price b.pw{font-size:var(--text-3xl);line-height:1.6}
.plan .price small{display:block;margin-top:var(--space-2);font-size:var(--text-sm);color:var(--color-text-secondary)}
.plan ul{display:grid;gap:var(--space-3);flex:1}
.plan li{display:flex;gap:var(--space-2);font-size:var(--text-sm)}
.plan li .ic{width:18px;height:18px;color:var(--color-accent-text);flex:none;margin-top:2px}
.plan .btn{width:100%}
.plan.feat{position:relative;${p.card === 'bare' ? 'padding:var(--space-8);background:var(--color-surface);border-top:3px solid var(--color-accent)' : 'background:var(--color-text);color:var(--color-text-inverse);border-color:var(--color-text)'}}
.plan.feat p,.plan.feat .price small{color:color-mix(in oklch,currentColor 75%,transparent)}
.plan.feat li .ic{color:inherit}
.plan.feat .btn-p{${p.card === 'bare' ? '' : 'background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent)'}}
.badge{position:absolute;top:calc(-1 * var(--space-3));right:var(--space-5);box-shadow:var(--shadow-sm);font-size:var(--text-xs);font-weight:600;padding:4px 10px;border-radius:var(--radius-pill);background:var(--fill-accent,var(--color-accent));color:var(--color-on-accent)}
/* faq */
.faq{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(40px,7vw,112px)}
.faq .lead{margin-top:var(--space-5)}
details{border-bottom:1px solid var(--color-border-subtle)}
details:first-child{border-top:1px solid var(--color-border-subtle)}
summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:var(--space-6);padding:var(--space-6) 0;font-family:var(--font-display);font-weight:var(--heading-weight);font-size:var(--text-xl);line-height:1.3}
summary::-webkit-details-marker{display:none}
summary .ic{flex:none;transition:transform var(--duration-base) var(--ease-standard);color:var(--color-accent-text)}
details[open] summary .ic{transform:rotate(45deg)}
details p{padding:0 0 var(--space-6);color:var(--color-text-secondary);max-width:var(--measure)}
/* cta */
.band.has-sky{position:relative;overflow:hidden;isolation:isolate}.band.has-sky .wrap{position:relative;z-index:1}
.cta .wrap{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:var(--space-10);align-items:end}
.cta .h2{--fs:calc(var(--text-5xl) * var(--scale));font-size:calc(var(--text-5xl) * var(--scale))}
.cta-side{display:grid;gap:var(--space-5);justify-items:start}
.cta-side small{font-size:var(--text-sm);opacity:.8}
/* footer */
.foot{padding-block:var(--space-15) var(--space-8);${p.divider === 'none' ? '' : 'border-top:1px solid var(--color-border-subtle)'}}
.foot-grid{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr));gap:var(--space-8)}
.foot-grid p{color:var(--color-text-secondary);margin-top:var(--space-4);max-width:32ch}
.foot h4{font-family:var(--font-body);font-size:var(--text-xs);text-transform:uppercase;letter-spacing:.14em;color:var(--color-text-muted);margin-bottom:var(--space-4);font-weight:600}
.foot li+li{margin-top:var(--space-2)}
.foot li a{display:inline-block;padding-block:3px;color:var(--color-text-secondary);font-size:var(--text-sm)}
.foot li a:hover{color:var(--color-text)}
.legal{margin-top:var(--space-12);padding-top:var(--space-6);border-top:1px solid var(--color-border-subtle);display:flex;justify-content:space-between;gap:var(--space-4);font-size:var(--text-xs);color:var(--color-text-muted)}
.statement{padding-block:clamp(4.5rem,9vw,8.5rem)}
.statement .wrap{display:grid;grid-template-columns:minmax(120px,180px) minmax(0,1fr);gap:var(--space-10);align-items:start}
.statement .eb{margin:0;justify-self:start;margin-top:.9em}
.say{font-family:var(--font-display);font-weight:var(--heading-weight);font-size:clamp(1.6rem,.9rem + 3vw,${p.scale >= 1.1 ? '4.4rem' : '3.9rem'});line-height:1.14;letter-spacing:-.022em;max-width:26ch;text-wrap:pretty;overflow-wrap:break-word;text-transform:var(--heading-case,none)}
${p.italic ? '.say>span:nth-last-child(-n+3){font-style:italic;color:var(--color-accent-text)}' : '.say>span:nth-last-child(-n+3){color:var(--color-accent-text)}'}
.marq .tick{display:flex;overflow:hidden;min-width:0;-webkit-mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent);mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent)}
.proof.marq ul{display:flex;flex:none;gap:var(--space-16,4rem);padding-right:var(--space-16,4rem);align-items:center}
.marq li{white-space:nowrap;font-size:var(--text-xl);flex:none}
.marq li::after{content:"";display:inline-block;width:.32em;height:.32em;margin-left:calc(var(--space-16,4rem) / 2 + .2em);vertical-align:middle;border-radius:${p.card === 'hard' ? '0' : '50%'};background:var(--fill-accent,var(--color-accent));translate:0 -.1em}
@keyframes ticker{to{translate:-100% 0}}
.di-still .marq .dup,.di-capturing .marq .dup{display:none}
.di-still .marq ul,.di-capturing .marq ul{flex:1 1 auto;min-width:0;flex-wrap:wrap;justify-content:space-between;gap:var(--space-4) var(--space-10,2.5rem);padding-right:0}
.di-still .marq li,.di-capturing .marq li{white-space:normal;flex:0 0 auto;max-width:100%}
.di-still .marq li::after,.di-capturing .marq li::after{display:none}
.di-still .marq .tick,.di-capturing .marq .tick{-webkit-mask-image:none;mask-image:none}
/* motion: load-in for the hero, scroll-driven reveals for the rest (CSS only, no script). Exports and captures add
   .di-still, which freezes everything in its finished state; reduced-motion visitors get no movement at all. */
:root{${MOTION_VARS[p.motion]}}
@keyframes rise{from{opacity:0;translate:0 var(--m-y)}}
@keyframes reveal{from{opacity:0;translate:0 var(--m-y);scale:var(--m-scale);filter:blur(var(--m-blur))}}
@keyframes settle{from{scale:1.16}}
@keyframes drift{to{translate:0 calc(var(--m-par) * -1)}}
@keyframes progress{to{scale:1 1}}
@keyframes ink{from{opacity:.16}}
@keyframes tilt{from{transform:perspective(1800px) rotateX(14deg) scale(.95)}}
@keyframes lift{to{box-shadow:0 10px 30px -18px color-mix(in oklch,var(--color-text) 35%,transparent)}}
.top::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--fill-accent,var(--color-accent));transform-origin:0 50%;scale:0 1;pointer-events:none}
.gi .ph img{transition:opacity .8s var(--ease-standard),transform 1.2s var(--ease-standard)}
.gi:hover .ph img{transform:scale(1.045)}
${p.card === 'soft' || p.card === 'glow' ? '.card:hover{box-shadow:0 22px 44px -26px color-mix(in oklch,var(--color-text) 40%,transparent)}' : ''}
.plan{transition:transform var(--duration-base) var(--ease-standard)}
.plan:hover{transform:translateY(-4px)}
@media (prefers-reduced-motion:no-preference){
.hero-copy>*,.hero .visual{animation:rise var(--m-load) var(--ease-enter) both}
.hero-copy>.kin{animation:none}.kin .w{display:inline-block;animation:rise var(--m-load) var(--ease-enter) both;animation-delay:calc(.04s + var(--i) * var(--m-word))}
.marq ul{animation:ticker 38s linear infinite}.marq .tick:hover ul{animation-play-state:paused}
.hero-copy>*:nth-child(2){animation-delay:.07s}.hero-copy>*:nth-child(3){animation-delay:.14s}.hero-copy>*:nth-child(4){animation-delay:.21s}.hero-copy>*:nth-child(5){animation-delay:.28s}.hero .visual{animation-delay:.18s}
@supports (animation-timeline:view()){
.head,.show-copy,.fsplit .head-side,.bigstats>:first-child,.faq>:first-child,.cta .wrap>*{animation:reveal linear both;animation-timeline:view();animation-range:entry 0% entry var(--m-end)}
.grid3>*,.grid2>*,.bento>*,.steps>li,.rows>li,.plans>*,.quotes>*,.gal>*,.bigstats li,.faq details,.proof li{animation:reveal linear both;animation-timeline:view();animation-range:entry 0% entry var(--m-end)}
:is(.grid3,.grid2,.bento,.steps,.plans,.quotes,.gal,.proof ul,.bigstats ul)>:nth-child(2){animation-range:entry 8% entry calc(var(--m-end) + 8%)}
:is(.grid3,.grid2,.bento,.steps,.plans,.quotes,.gal,.proof ul,.bigstats ul)>:nth-child(3){animation-range:entry 16% entry calc(var(--m-end) + 16%)}
:is(.grid3,.grid2,.bento,.steps,.plans,.quotes,.gal,.proof ul,.bigstats ul)>:nth-child(n+4){animation-range:entry 24% entry calc(var(--m-end) + 24%)}
.ph img,.ph-art{animation:settle linear both;animation-timeline:view();animation-range:entry 0% cover 55%}
.hero .visual>.ph,.hero.immersive .bleed{animation:drift linear both;animation-timeline:scroll(root);animation-range:0 100vh}
.say{view-timeline-name:--say}
.say>span{animation:ink linear both;animation-timeline:--say;animation-range:cover calc(12% + var(--p) * .38%) cover calc(20% + var(--p) * .38%)}
.top::after{animation:progress linear both;animation-timeline:scroll(root)}
.stage .visual .app{transform-origin:50% 0;animation:tilt linear both;animation-timeline:scroll(root);animation-range:0 65vh}
.top{animation:lift linear both;animation-timeline:scroll(root);animation-range:0 120px}
}}
.di-still *,.di-still *::before,.di-still *::after,.di-capturing *,.di-capturing *::before,.di-capturing *::after{animation:none!important;transition:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
@media (prefers-reduced-motion:reduce){.marq .dup,.marq li::after{display:none}.marq ul{flex:1 1 auto;min-width:0;flex-wrap:wrap;gap:var(--space-4) var(--space-8);padding-right:0}.marq li{white-space:normal;flex:0 1 auto;min-width:0}.marq .tick{-webkit-mask-image:none;mask-image:none}}
@media print{*,*::before,*::after{animation:none!important}}
/* responsive */
@media (max-width:1024px){.rows>li{grid-template-columns:56px minmax(0,1fr);row-gap:var(--space-2)}.rows>li p{grid-column:2}.proof .wrap,.statement .wrap{grid-template-columns:1fr;gap:var(--space-5)}.proof ul{grid-template-columns:repeat(3,minmax(0,1fr))}.nav{display:none}.hero-grid,.hero.editorial .hero-grid,.hero.bold-type .hero-grid,.show,.fsplit,.faq,.cta .wrap,.bigstats,.quotes,.head{grid-template-columns:1fr}.head .lead{justify-self:start}.fsplit .head-side{position:static}.show.flip .show-copy{order:0}.bigstats ul{grid-template-columns:repeat(2,minmax(0,1fr))}.foot-grid{grid-template-columns:1fr 1fr}.grid3,.plans{grid-template-columns:1fr 1fr}}
@media (max-width:640px){.stack{aspect-ratio:auto;display:grid;gap:var(--space-4)}.glass{position:relative;inset:auto;width:auto}.gal{grid-template-columns:1fr;grid-auto-rows:260px}.gal .gi{grid-column:auto!important;grid-row:auto!important}.hero.immersive{min-height:auto}.proof ul{grid-template-columns:repeat(2,minmax(0,1fr))}.steps li{grid-row:auto;grid-template-rows:none;padding-bottom:var(--space-6)}.grid3>.card,.grid2>.card{grid-row:auto;grid-template-rows:none}.grid3,.grid2,.plans,.steps,.bento,.bigstats ul{grid-template-columns:1fr}.bento .card,.bento .card:first-child,.bento.n4 .card:nth-child(4),.bento.n5 .card:nth-child(n+4){grid-column:auto;grid-row:auto}.rows>li{grid-template-columns:1fr;gap:var(--space-3)}.rows>li p{grid-column:auto}.stats{flex-wrap:wrap}.stats>div+div{border-left:0;padding-left:0}.app-body{grid-template-columns:1fr}.app-side{display:none}.foot-grid{grid-template-columns:1fr}.legal{flex-direction:column}.float{left:12px}.top .btn{padding:.7em 1em}}
`;

/** Motion personalities: travel, scale, blur, how much of the entry the reveal takes, hero load time, parallax. */



/**
 * Size hints for .fit: how many characters must fit across the cell. Words wrap, so a heading only needs its
 * longest word to fit; a figure ("Rs 420,000") stays on one line, so all of it must.
 */
function fitAttr(text: string, whole = false, gw = 0.6): string {
  const t = text.trim();
  const ch = whole ? [...t].length : Math.max(4, ...t.split(/\s+/).map((w) => [...w].length));
  return ` style="--ch:${Math.max(whole ? 2 : 4, ch * 1.04).toFixed(1)};--gw:${gw}"`;
}

const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function visual(c: LandingContent, concept: StudioConcept, which: 'hero' | 'show', p: Profile, wide = false): string {
  if (c.visual === 'ui' && c.ui) {
    const u = c.ui;
    const side = ['Overview', 'Reports', 'Customers', 'Automations', 'Settings'];
    const icons = ['chart', 'layers', 'users', 'bolt', 'compass'];
    if (which === 'show') return stack(c);
    return `<div class="app"><div class="app-bar"><i></i><i></i><i></i><span>${esc(c.brand.toLowerCase())}.app / ${esc(u.title.toLowerCase())}</span></div><div class="app-body"><nav class="app-side" aria-label="App">${side
      .map((s, i) => `<a class="${i === 0 ? 'on' : ''}">${icon(icons[i], i, 16)}${esc(i === 0 ? u.title : s)}</a>`)
      .join('')}</nav><div class="app-main"><div class="app-kpi"><div><small>${esc(u.metric.label)}</small><b>${esc(u.metric.value)}</b></div><span class="delta">${esc(u.metric.delta)}</span></div>${sparkArea(u.series)}<div class="app-table">${u.rows
      .map((r) => `<div><span>${esc(r.name)}</span><em>${esc(r.value)}</em><span class="pill">${esc(r.status)}</span></div>`)
      .join('')}</div></div></div></div>`;
  }
  if (c.visual === 'photo') {
    const prompt = which === 'hero' ? c.hero.imagePrompt : c.showcase.imagePrompt;
    const [w, h] = wide ? [1280, 800] : [880, 1100];
    const s = freshStat(c, 1);
    const float = which === 'hero' && s && !wide ? `<div class="float"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>` : '';
    return photo(prompt, w, h, concept, which === 'hero' ? c.hero.headline : c.showcase.title, wide ? 'wide' : '', which === 'hero') + float;
  }
  const mark = initials(c.brand) || c.brand[0];
  return `<div class="typeart cell" aria-hidden="true"${wide ? ' style="aspect-ratio:16/9"' : ''}><span class="cap"><span>${esc(which === 'hero' ? c.hero.eyebrow : c.showcase.eyebrow)}</span><span>${esc(c.brand)}</span></span><span class="big fit"${fitAttr(which === 'hero' ? mark : (c.stats.items[0]?.value ?? mark), true, 0.66)}>${esc(which === 'hero' ? mark : (c.stats.items[0]?.value ?? mark))}</span><span class="cap"><span>${esc(c.hero.stats[0]?.label ?? '')}</span><span>${esc(c.hero.stats[0]?.value ?? '')}</span></span></div>`;
}

/** The showcase for software: three layered glass cards (a metric, a live list, a notification). */
function stack(c: LandingContent): string {
  const u = c.ui!;
  const r = u.rows.slice(0, 3);
  return `<div class="stack"><div class="glass s1"><small>${esc(u.metric.label)}</small><div class="kpi"><b>${esc(u.metric.value)}</b><span class="delta">${esc(u.metric.delta)}</span></div>${sparkArea(u.series, 420, 96).replace(/id="sg"/, 'id="sg3"').replace(/url\(#sg\)/, 'url(#sg3)')}</div><div class="glass s2">${r
    .map((x) => `<div class="r"><i class="dot"></i><span>${esc(x.name)}</span><em>${esc(x.value)}</em></div>`)
    .join('')}</div>${r[0] ? `<div class="glass s3">${icon('bolt', 0, 20)}<div><b>${esc(r[0].name)}</b><span>${esc(r[0].status)} · just now</span></div></div>` : ''}</div>`;
}

/**
 * A figure for a decorative slot (the photo badge, the big bento card) that the hero's stats row does not already
 * show, so the same number never appears three times on one screen. `n` picks the first, second... unused one.
 */
function freshStat(c: LandingContent, n: number) {
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9%]/g, '');
  const shown = new Set(c.hero.stats.map((s) => norm(s.value)));
  // A zero ("0 incidents") is a fine fact in a row of figures but a strange headline number for a big card.
  const zero = (v: string) => /^[^1-9]*0[^1-9]*$/.test(v);
  const fresh = c.stats.items.filter((s) => !shown.has(norm(s.value))).sort((a, b) => +zero(a.value) - +zero(b.value));
  return fresh[n - 1] ?? fresh[0] ?? (n === 1 ? undefined : c.stats.items[c.stats.items.length - 1]);
}

/** How wide the headline is, in characters, for the CSS that fits it to its column (see .hero-copy .h1). */
function fitStyle(headline: string, hero: string): string {
  const words = headline.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => [...w].length), 4);
  const lines = hero === 'centered' || hero === 'product-shot' ? 2.6 : 3;
  const fit = Math.max(longest * 1.05, ([...headline].length * 1.2) / lines);
  // Average glyph width in em: wide uppercase for bold type, serif display faces for editorial.
  return `--fit:${fit.toFixed(1)};--gw:${hero === 'bold-type' ? 0.72 : hero === 'editorial' ? 0.6 : 0.56}`;
}

/** Fills the big bento card: a live-looking chart for software, otherwise the headline figure. */
function bentoArt(c: LandingContent): string {
  if (c.visual === 'ui' && c.ui?.series?.length)
    return `<div class="bento-art">${sparkArea(c.ui.series, 640, 150).replace(/var\(--color-accent\)/g, 'currentColor').replace(/var\(--color-border-subtle\)/g, 'color-mix(in oklch,currentColor 18%,transparent)').replace(/id="sg"/, 'id="sg2"').replace(/url\(#sg\)/, 'url(#sg2)')}</div>`;
  const s = freshStat(c, 2);
  return s ? `<div class="bento-art cell"><b class="fit"${fitAttr(s.value, true, 0.62)}>${esc(s.value)}</b><span>${esc(s.label)}</span></div>` : '';
}

function features(c: LandingContent, p: Profile, H2: (t: string) => string): string {
  const f = c.features;
  const items = f.items;
  if (p.features === 'list')
    return `<div class="head"><div class="cell"><span class="eb">${esc(f.eyebrow)}</span>${H2(f.title)}</div><p class="lead">${esc(f.intro)}</p></div><ol class="rows">${items.map((it, i) => `<li><span class="n">${String(i + 1).padStart(2, '0')}</span><h3>${esc(it.title)}</h3><p>${esc(it.body)}</p></li>`).join('')}</ol>`;
  if (p.features === 'split')
    return `<div class="fsplit"><div class="head-side cell"><span class="eb">${esc(f.eyebrow)}</span>${H2(f.title)}<p class="lead">${esc(f.intro)}</p></div><div class="grid2">${items.map((it, i) => `<div>${icon(it.icon, i, 28)}<h3 class="h3">${esc(it.title)}</h3><p>${esc(it.body)}</p></div>`).join('')}</div></div>`;
  if (p.features === 'bento' && items.length >= 3)
    return `<div class="head"><div class="cell"><span class="eb">${esc(f.eyebrow)}</span>${H2(f.title)}</div><p class="lead">${esc(f.intro)}</p></div><div class="bento n${Math.min(items.length, 6)}">${items.map((it, i) => `<article class="card"><div><div class="fi">${icon(it.icon, i)}</div><h3 class="h3">${esc(it.title)}</h3></div>${i === 0 ? bentoArt(c) : ''}<p>${esc(it.body)}</p></article>`).join('')}</div>`;
  return `<div class="head"><div class="cell"><span class="eb">${esc(f.eyebrow)}</span>${H2(f.title)}</div><p class="lead">${esc(f.intro)}</p></div><div class="${items.length === 4 ? 'grid2' : 'grid3'}">${items.map((it, i) => `<article class="card"><div class="fi">${icon(it.icon, i)}</div><h3 class="h3">${esc(it.title)}</h3><p>${esc(it.body)}</p></article>`).join('')}</div>`;
}

function gallery(c: LandingContent, concept: StudioConcept, H2: (t: string) => string): string {
  const g = c.gallery;
  if (c.visual !== 'photo' || !g || g.items.length < 3) return '';
  const n = Math.min(g.items.length, 6);
  const size = (i: number): [number, number] => (i === 0 ? [1100, 1000] : n === 4 && i === 3 ? [1800, 700] : [900, 700]);
  return `<section data-di-section="gallery"><div class="wrap"><div class="head"><div class="cell"><span class="eb">${esc(g.eyebrow)}</span>${H2(g.title)}</div></div><div class="gal n${n}">${g.items
    .slice(0, n)
    .map((it, i) => `<div class="gi">${photo(it.imagePrompt, ...size(i), concept, it.caption || g.title)}${it.caption ? `<figcaption>${esc(it.caption)}</figcaption>` : ''}</div>`)
    .join('')}</div></div></section>`;
}

/** The logo row. Directions with bold or smooth motion run it as a ticker (a second, hidden copy makes the loop). */
function proof(c: LandingContent, p: Profile): string {
  const lis = c.proof.names.map((n) => `<li>${esc(n)}</li>`).join('');
  if (p.motion === 'bold' || p.motion === 'smooth')
    return `<section class="proof marq" aria-label="${esc(c.proof.label)}" data-di-section="logos"><div class="wrap"><small>${esc(c.proof.label)}</small><div class="tick"><ul>${lis}</ul><ul class="dup" aria-hidden="true">${lis}</ul></div></div></section>`;
  return `<section class="proof" aria-label="${esc(c.proof.label)}" data-di-section="logos"><div class="wrap"><small>${esc(c.proof.label)}</small><ul style="--n:${c.proof.names.length}">${lis}</ul></div></section>`;
}

/** One large sentence of belief. On scroll its words ink in one after another; still, it reads as a set piece. */
function statement(c: LandingContent): string {
  const words = (c.statement ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length < 6) return '';
  const last = words.length - 1;
  return `<section class="statement" data-di-section="statement"><div class="wrap"><span class="eb">${esc(c.brand)}</span><p class="say">${words.map((w, i) => `<span style="--p:${Math.round((i / last) * 100)}">${esc(w)}</span>`).join(' ')}</p></div></section>`;
}

/**
 * Section order per direction, so an editorial hotel and a data product don't share one SaaS skeleton. Editorial
 * directions lead with the story and pictures, data directions with what the product does and its numbers, loud
 * ones with a statement and big figures. Bands (stats, cta) never touch and tinted sections never sit together.
 */
type Part = 'proof' | 'statement' | 'features' | 'showcase' | 'steps' | 'gallery' | 'stats' | 'testimonials' | 'pricing' | 'faq' | 'cta';
const ORDERS: Record<string, Part[]> = {
  story: ['statement', 'showcase', 'gallery', 'proof', 'features', 'testimonials', 'steps', 'stats', 'pricing', 'faq', 'cta'],
  data: ['proof', 'features', 'stats', 'showcase', 'gallery', 'steps', 'statement', 'testimonials', 'pricing', 'faq', 'cta'],
  loud: ['proof', 'statement', 'stats', 'features', 'gallery', 'showcase', 'testimonials', 'steps', 'pricing', 'faq', 'cta'],
  base: ['proof', 'statement', 'features', 'showcase', 'steps', 'gallery', 'stats', 'testimonials', 'pricing', 'faq', 'cta'],
};
const RHYTHM: Record<string, keyof typeof ORDERS> = {
  'editorial-warmth': 'story', 'quiet-luxury': 'story', 'gallery-avant': 'story', 'nordic-calm': 'story',
  'swiss-precision': 'data', 'data-dense-pro': 'data', 'dark-tech-luxe': 'data', 'civic-accessible': 'data',
  'neo-brutalist': 'loud', 'playful-pop': 'loud', 'bold-sport': 'loud', 'retro-modern': 'loud',
};
export const partsFor = (archetypeId: string): Part[] => ORDERS[RHYTHM[archetypeId] ?? 'base'];

/** Businesses people visit or experience: a full-bleed photo hero sells them better than a boxed image. */
const EXPERIENTIAL = /^(food|hospitality|travel|events|beauty|fashion|wellness|real-estate|architecture|sport|craft)$/;

export function renderLanding(c: LandingContent, plan: StudioPlan, concept: StudioConcept): string {
  // The art direction (written with the copy) may re-pick the feature layout and the hero for this brief.
  const p0 = profileOf(concept);
  const p = c.art?.features ? { ...p0, features: c.art.features as typeof p0.features } : p0;
  const caps = /--heading-case:\s*uppercase/.test(concept.css);
  const gw = caps ? 0.74 : 0.6;
  const H2 = (t: string, extra = '') => `<h2 class="h2 fit${extra}"${fitAttr(t, false, gw)}>${esc(t)}</h2>`;
  // Figures in one row share a size: the longest one decides, so "8 weeks" and "12" sit at the same height.
  const NUM = (v: string, row: string[] = [v]) => `<b class="fit"${fitAttr(row.reduce((a, x) => ([...x].length > [...a].length ? x : a), v), true, 0.62)}>${esc(v)}</b>`;
  const asked = c.art?.hero ?? concept.hero;
  const hero = ['split', 'editorial', 'centered', 'bold-type', 'product-shot'].includes(asked) ? asked : 'split';
  // A UI mockup reads best wide; a photo reads best tall beside the copy.
  const base = c.visual === 'ui' && hero === 'split' ? 'product-shot' : c.visual !== 'ui' && hero === 'product-shot' ? 'split' : hero;
  const index = plan.concepts.findIndex((x) => x.id === concept.id);
  const heroKind = c.visual === 'photo' && EXPERIENTIAL.test(plan.industry) && index === 1 ? 'immersive' : base;
  const stacked = heroKind === 'centered' || heroKind === 'product-shot';
  // The direction's living background, and the product hero that sits on it.
  const world: World = heroKind === 'immersive' ? 'none' : worldOf(concept, plan, c.world as World | undefined);
  const seed = seedOf(c.brand);
  const hs = heroSky(world, concept, seed);
  const stage = hs.html && c.visual === 'ui' && stacked;
  const fx = hs.html && /^(aurora|flow|mesh)$/.test(world) && p.card !== 'hard' && p.eyebrow !== 'tag';
  const statsBand = p.band === 'accent' ? 'sunken' : p.band;
  const ctaBand = hs.html || p.band !== 'sunken' ? 'accent' : 'inverse';
  const cs = ctaBand === 'accent' && /^(aurora|flow|mesh|waves)$/.test(world) ? bandSky(world, concept, seed) : { html: '' };
  const ids = c.nav.map((n, i) => ['features', 'showcase', 'pricing', 'faq'][i] ?? 'top');
  const arrow = icon('arrow', 0, 18);

  const S: Record<Part, string> = {
    proof: c.proof.names.length ? `${proof(c, p)}` : '',
    statement: `${statement(c)}`,
    features: `<section id="features" data-di-section="features"><div class="wrap">${features(c, p, H2)}</div></section>`,
    showcase: `<section id="showcase" class="alt" data-di-section="showcase"><div class="wrap show${c.visual === 'ui' ? ' flip' : ''}"><div class="visual">${visual(c, concept, 'show', p, c.visual === 'ui')}</div><div class="show-copy cell"><span class="eb">${esc(c.showcase.eyebrow)}</span>${H2(c.showcase.title)}<p class="lead">${esc(c.showcase.body)}</p><ul class="ticks">${c.showcase.bullets.map((b) => `<li>${icon('check', 0, 22)}<span>${esc(b)}</span></li>`).join('')}</ul></div></div></section>`,
    steps: `<section data-di-section="steps"><div class="wrap"><div class="head"><div class="cell"><span class="eb">${esc(c.steps.eyebrow)}</span>${H2(c.steps.title)}</div></div><ol class="steps" style="--n:${Math.min(4, c.steps.items.length)}">${c.steps.items.map((s) => `<li><h3 class="h3">${esc(s.title)}</h3><p>${esc(s.body)}</p></li>`).join('')}</ol></div></section>`,
    gallery: `${gallery(c, concept, H2)}`,
    stats: !c.stats.items.length ? '' : `<section class="band ${statsBand} on-band" data-di-section="stats"><div class="wrap bigstats"><div class="cell">${H2(c.stats.title)}</div><ul style="--n:${c.stats.items.length}">${c.stats.items.map((s) => `<li class="cell">${NUM(s.value, c.stats.items.map((x) => x.value))}<span>${esc(s.label)}</span></li>`).join('')}</ul></div></section>`,
    testimonials: !c.testimonials.items.length ? '' : `<section data-di-section="testimonials"><div class="wrap"><div class="head"><div><span class="eb">${esc(c.testimonials.title)}</span></div></div><div class="quotes">${c.testimonials.items
    .map((q, i) => {
      const fig = `<figure class="card q${i === 0 ? ' main' : ''}${i === 0 && q.quote.length > 150 ? ' long' : ''}"><blockquote>${esc(q.quote)}</blockquote><figcaption><span class="av" aria-hidden="true">${esc(initials(q.name))}</span><span><b>${esc(q.name)}</b><span>${esc(q.role)}</span></span></figcaption></figure>`;
      return i === 1 ? `<div class="qcol">${fig}` : i === c.testimonials.items.length - 1 && i > 0 ? `${fig}</div>` : fig;
    })
    .join('')}${c.testimonials.items.length === 2 ? '</div>' : ''}</div></div></section>`,
    pricing: `${c.pricing ? `<section id="pricing" class="alt" data-di-section="pricing"><div class="wrap"><div class="head"><div class="cell"><span class="eb">${esc(c.pricing.eyebrow)}</span>${H2(c.pricing.title)}</div><p class="lead">${esc(c.pricing.intro)}</p></div><div class="plans" style="--n:${c.pricing.plans.length}">${c.pricing.plans
    .map((pl) => `<article class="card plan${pl.featured ? ' feat' : ''}">${pl.featured ? '<span class="badge">Most popular</span>' : ''}<div><h3 class="h3">${esc(pl.name)}</h3><p class="muted" style="margin-top:6px">${esc(pl.desc)}</p></div><div class="price cell">${/\d/.test(pl.price) ? NUM(pl.price, c.pricing!.plans.map((x) => x.price).filter((x) => /\d/.test(x))) : `<b class="pw">${esc(pl.price)}</b>`}${pl.period ? `<small>${esc(pl.period.replace(/^\/\s*/, 'per '))}</small>` : ''}</div><ul>${pl.features.map((f) => `<li>${icon('check', 0, 18)}<span>${esc(f)}</span></li>`).join('')}</ul><a class="btn ${pl.featured ? 'btn-p' : 'btn-s'}" href="#cta">${esc(pl.cta)}</a></article>`)
    .join('')}</div></div></section>` : ''}`,
    faq: `<section id="faq" data-di-section="faq"><div class="wrap faq"><div class="cell">${H2(c.faq.title)}<p class="lead">Still unsure? <a href="#cta" style="color:var(--color-accent-text);text-decoration:underline;text-underline-offset:3px">Talk to us</a>.</p></div><div>${c.faq.items.map((q) => `<details><summary>${esc(q.q)}${icon('plus', 0, 22)}</summary><p>${esc(q.a)}</p></details>`).join('')}</div></div></section>`,
    cta: `<section id="cta" class="band ${ctaBand} on-band cta${cs.html ? ' has-sky' : ''}" data-di-section="cta">${cs.html}<div class="wrap"><div class="cell">${H2(c.cta.title)}</div><div class="cta-side"><p class="lead">${esc(c.cta.body)}</p><a class="btn btn-p" href="#top">${esc(c.cta.cta)}${arrow}</a>${c.cta.note ? `<small>${esc(c.cta.note)}</small>` : ''}</div></div></section>`,
  };
  const body = `<a class="skip" href="#main">Skip to content</a>
<header class="top" data-di-section="header"><div class="wrap"><a class="logo" href="#top" aria-label="${esc(c.brand)} home"><span class="mark" aria-hidden="true">${esc(c.brand[0] ?? 'D')}</span>${esc(c.brand)}</a><nav class="nav" aria-label="Main">${c.nav.map((n, i) => `<a href="#${ids[i]}">${esc(n)}</a>`).join('')}</nav><a class="btn btn-p" href="#cta">${esc(c.navCta)}</a></div></header>
<main id="main">
<section class="hero ${heroKind}${stage ? ' stage' : ''}${hs.html ? ' has-sky' : ''}" id="top" data-di-section="hero">${hs.html}${heroKind === 'immersive' ? `<div class="bleed" aria-hidden="true">${photo(c.hero.imagePrompt, 1600, 1000, concept, '', '', true)}</div><div class="scrim"></div>` : ''}<div class="wrap hero-grid"><div class="hero-copy cell"${hs.hl ? ` style="--color-accent-text:${hs.hl}"` : ''}><span class="eb">${esc(c.hero.eyebrow)}</span><h1 class="h1 kin" style="${fitStyle(c.hero.headline, heroKind)}">${kinetic(c.hero.headline, c.hero.highlight)}</h1><p class="lead">${esc(c.hero.sub)}</p><div class="actions"><a class="btn btn-p" href="#cta">${esc(c.hero.cta)}${arrow}</a>${c.hero.cta2 ? `<a class="btn btn-s" href="#showcase">${esc(c.hero.cta2)}</a>` : ''}</div>${c.hero.stats.length ? `<div class="stats" style="--n:${c.hero.stats.length}">${c.hero.stats.map((s) => `<div class="cell">${NUM(s.value, c.hero.stats.map((x) => x.value))}<span>${esc(s.label)}</span></div>`).join('')}</div>` : ''}</div>${heroKind === 'immersive' ? '' : `<div class="visual">${visual(c, concept, 'hero', p, stacked)}</div>`}</div></section>
${partsFor(concept.archetypeId).map((k) => S[k]).filter(Boolean).join('\n')}
</main>
<footer class="foot" data-di-section="footer"><div class="wrap"><div class="foot-grid"><div><a class="logo" href="#top"><span class="mark" aria-hidden="true">${esc(c.brand[0] ?? 'D')}</span>${esc(c.brand)}</a><p>${esc(c.footer.tagline)}</p></div>${c.footer.columns
    .slice(0, 3)
    .map((col) => `<div><h4>${esc(col.title)}</h4><ul>${col.links.map((l) => `<li><a href="#top">${esc(l)}</a></li>`).join('')}</ul></div>`)
    .join('')}</div><div class="legal"><span>${esc(c.footer.legal)}</span><span>Designed with DI</span></div><div class="wordmark cell" aria-hidden="true"><span class="fit"${fitAttr(c.brand, true, caps ? 0.7 : 0.56)}>${esc(c.brand)}</span></div></div></footer>`;
  return doc(`${c.brand} | ${c.hero.headline}`, CSS(p), `<div class="${fx ? 'fx' : ''}" style="display:contents">${body}</div>${skyScript(!!(hs.html || cs.html))}`, { dir: plan.direction });
}
