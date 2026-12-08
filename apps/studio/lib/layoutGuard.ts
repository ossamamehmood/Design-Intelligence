/**
 * A layout guard that ships inside every agent design. Free models often write a page that is right on a phone and
 * broken on a laptop, or icons that blow up to full width. The guard measures the rendered page and marks only what
 * it can prove is broken; the fixes are CSS keyed to those marks, gated to desktop widths where that is where the
 * fault is, so a phone view, a saved copy and an export all stay consistent.
 *
 * - Header nav hidden on desktop (the links sit in display:none with a hamburger showing): show the links, hide the
 *   hamburger, from 900 px up.
 * - Inline SVG icons with no size (a 24-unit viewBox drawn hundreds of pixels wide): size them like icons.
 * - A mobile-first page with no desktop styles at all: single-column grids become 2 to 4 columns and stacked button
 *   rows go side by side, from 900 px up. Pages that have their own desktop breakpoints are left alone.
 * - A short absolutely-placed label (a step number) sitting on top of its heading: put it back in the flow.
 * - A page shell squeezed into a short grid row (a dashboard drawn into the 64 px header track): let it fill.
 * - A card left alone on the last row of a grid (three cards in two columns): pick a column count that fills the rows.
 * - A display heading squeezed by a box sized for body text (a few words a line): widen that box to fit the heading.
 * - Buttons left with the browser's own styling: drop the grey box and outset border, take the page font; a FAQ toggle
 *   spans its item, and a collapsed answer shows nothing through its padding.
 */

/** The two rules nearly every hand-written reset has and free models often forget: border-box sizing (or every
 *  width:100% box with padding runs wider than the screen) and media that never outgrows its column. Placed first in
 *  <head> so any rule the page writes wins. */
export const BASE_CSS = `<style data-di-guard="base">*,*::before,*::after{box-sizing:border-box}img,video{max-width:100%}</style>`;

export const GUARD_CSS = `<style data-di-guard>
body{overflow-wrap:break-word}
/* Stacked frames (deck, carousel, ad set): each keeps its own size, and the page grows to hold them all. */
.di-slide{flex-shrink:0!important}
html:has(.di-slide~.di-slide),html:has(.di-slide~.di-slide)>body{height:auto!important;max-height:none!important;overflow-y:visible!important}
svg[data-di-fix~="icon"]{width:1.5em!important;height:1.5em!important;max-width:48px!important;max-height:48px!important;flex:none}
@media (max-width:699px){
[data-di-fix~="stack"]{grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr))!important}
[data-di-fix~="stack1"]{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:none!important;grid-template-areas:none!important;height:auto!important}
[data-di-fix~="stack1"]>*{grid-area:auto!important}
[data-di-fix~="wrap"]{flex-wrap:wrap!important}
[data-di-fix~="fitw"]{max-width:100%!important;min-width:0!important}
html[data-di-fix~="clipx"],html[data-di-fix~="clipx"] body{overflow-x:clip!important}
}
[data-di-fix~="untrack"]{transform:none!important;display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))!important;gap:1.5rem!important;width:auto!important;translate:none!important}
[data-di-fix~="untrack"]>*{width:auto!important;min-width:0!important;transform:none!important;opacity:1!important}
[data-di-fix~="under"]{z-index:-1!important}
[data-di-fix~="iso"]{isolation:isolate}
[data-di-fix~="unabs"]{position:static!important;display:block!important;transform:none!important;margin:0 0 .4em!important}
[data-di-fix~="onerow"]{grid-template-rows:minmax(0,1fr)!important}
[data-di-fix~="widen"]{max-width:var(--di-w,none)!important}
button[data-di-fix~="unua"]{border:0!important}
button[data-di-fix~="unbg"]{background:transparent!important;color:inherit!important}
button[data-di-fix~="unfont"]{font-family:inherit!important;font-size:inherit!important}
button[data-di-fix~="unfam"]{font-family:inherit!important}
[data-di-fix~="shut"]{padding-top:0!important;padding-bottom:0!important}
[data-di-fix~="scale"]{font-size:var(--di-fs)!important}
[data-di-fix~="zoom"]{zoom:var(--di-z)!important;width:var(--di-zw)!important;height:var(--di-zh)!important;min-height:0!important;max-height:none!important}
[data-di-fix~="unclip"]{height:auto!important;max-height:none!important;min-height:var(--di-h,0)!important}
[data-di-fix~="fullw"]{width:100%!important;text-align:left}
@media (min-width:900px){
[data-di-fix~="navshow"]{display:flex!important;align-items:center;gap:clamp(1rem,2vw,2rem);list-style:none;margin:0;padding:0;position:static!important;transform:none!important;opacity:1!important;visibility:visible!important;width:auto!important;height:auto!important;background:none!important;box-shadow:none!important}
[data-di-fix~="navhide"]{display:none!important}
[data-di-fix~="navrow"]{display:flex!important;align-items:center;gap:clamp(1rem,2.5vw,2.5rem)}
[data-di-cols="2"]{grid-template-columns:repeat(2,minmax(0,1fr))!important}
[data-di-cols="split"]{grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr)!important;align-items:center}
[data-di-cols="3"]{grid-template-columns:repeat(3,minmax(0,1fr))!important}
[data-di-cols="4"]{grid-template-columns:repeat(4,minmax(0,1fr))!important}
[data-di-span="2"]{grid-column:span 2!important}
[data-di-span="3"]{grid-column:span 3!important}
[data-di-span="4"]{grid-column:span 4!important}
[data-di-fix~="row"]{flex-direction:row!important;flex-wrap:wrap;align-items:center}
[data-di-fix~="row"]>*{width:auto!important;flex:0 0 auto!important}
}
</style>`;

export const GUARD_SCRIPT = `<script data-di-guard>(function(){
var FIXED=!!(document.currentScript&&document.currentScript.hasAttribute('data-di-fixed'));
function vis(el){var r=el.getBoundingClientRect(),cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.display!=='none'&&cs.visibility!=='hidden'}
function mark(el,f){var v=(el.getAttribute('data-di-fix')||'').split(' ').filter(Boolean);if(v.indexOf(f)<0){v.push(f);el.setAttribute('data-di-fix',v.join(' '))}}
function own(sheet){var n=sheet.ownerNode;return n&&n.hasAttribute&&(n.hasAttribute('data-di-guard')||/^di-/.test(n.id||''))}
function rules(){var base=[],wide=[];function walk(list,media){[].forEach.call(list||[],function(r){if(r.cssRules&&!r.selectorText){var t=r.conditionText||(r.media&&r.media.mediaText)||'';var m=/min-width\\s*:\\s*(\\d+(?:\\.\\d+)?)(px|em|rem)/.exec(t);var px=m?parseFloat(m[1])*(m[2]==='px'?1:16):0;walk(r.cssRules,media||(px>=600?'wide':/container/i.test(r.cssText||'')?'wide':'other'));return}if(!r.selectorText||!r.style)return;var g=r.style.gridTemplateColumns,f=r.style.flexDirection;var one=g&&!/repeat\\(\\s*(auto-fit|auto-fill|[2-9])/.test(g)&&!/\\s/.test(g.trim().replace(/\\([^()]*\\)/g,'x').replace(/\\([^()]*\\)/g,'x'));if(!media){if(one)base.push({s:r.selectorText,k:'grid'});if(f==='column')base.push({s:r.selectorText,k:'col'})}else if(media==='wide'){if(g)wide.push({s:r.selectorText,k:'grid'});if(f||r.style.display)wide.push({s:r.selectorText,k:'col'})}})}[].forEach.call(document.styleSheets,function(sh){if(own(sh))return;try{walk(sh.cssRules,null)}catch(e){}});return{base:base,wide:wide}}
function hits(el,list,k){return list.some(function(x){if(x.k!==k)return false;try{return el.matches(x.s)}catch(e){return false}})}
function icons(){[].forEach.call(document.querySelectorAll('svg'),function(s){if(s.parentElement&&s.parentElement.closest('svg'))return;var vb=s.viewBox&&s.viewBox.baseVal;if(!vb||!vb.width||vb.width>64||vb.height>64)return;var w=parseFloat(s.getAttribute('width')||'0');if(w>64)return;var r=s.getBoundingClientRect();if(r.width>96||r.height>96)mark(s,'icon')})}
function menuBtn(root){return [].filter.call(root.querySelectorAll('button,[role=button],a'),function(b){if(!vis(b))return false;var t=(b.textContent||'').trim();var k=(b.getAttribute('aria-label')||'')+' '+(b.className&&b.className.baseVal!==undefined?b.className.baseVal:b.className||'')+' '+(b.id||'');return /menu|burger|hamburger|toggle|nav-?btn|drawer/i.test(k)&&t.length<12})}
function nav(){if(innerWidth<900)return;var hdr=document.querySelector('header,[role=banner]')||document.querySelector('nav');if(!hdr)return;var shown=[].filter.call(hdr.querySelectorAll('a[href]'),vis).length;var btns=menuBtn(hdr);if(!btns.length||shown>=4)return;var cands=[].filter.call(hdr.querySelectorAll('ul,ol,nav,div'),function(el){var n=el.querySelectorAll('a[href]').length;if(n<3||n>10)return false;var cs=getComputedStyle(el);return cs.display==='none'&&cs.position!=='fixed'&&cs.position!=='absolute'});var top=cands.filter(function(el){return !cands.some(function(o){return o!==el&&o.contains(el)})});if(!top.length)return;top.forEach(function(el){mark(el,'navshow');var p=el.parentElement;if(p&&p!==hdr&&getComputedStyle(p).display==='block')mark(p,'navrow')});btns.forEach(function(b){mark(b,'navhide')})}
function cols(){if(innerWidth<900)return;var R=rules();if(!R.base.length)return;[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(el);var kids=[].filter.call(el.children,function(c){var k=getComputedStyle(c);return vis(c)&&k.position!=='absolute'&&k.position!=='fixed'});var n=kids.length;var w=el.getBoundingClientRect().width;if(kids.some(function(c){var k=getComputedStyle(c);return k.gridColumnStart!=='auto'||k.gridRowStart!=='auto'}))return;if(/faq|accordion|question/i.test(typeof el.className==='string'?el.className:'')||kids.some(function(c){return c.matches('details,[aria-expanded]')||!!c.querySelector('details,summary,[aria-expanded]')||/faq|accordion|question/i.test(typeof c.className==='string'?c.className:'')}))return;if(cs.display==='grid'&&cs.gridTemplateColumns.split(' ').length===1&&n>=2&&n<=8&&w>=640&&hits(el,R.base,'grid')&&!hits(el,R.wide,'grid')){var media=kids.some(function(c){return c.matches('img,picture,figure,svg,video')||c.querySelector('img,picture,svg,video,canvas')&&!c.querySelector('h1,h2,h3,h4,p,li,blockquote')});el.setAttribute('data-di-cols',n===2?(media?'split':'2'):n===3||n===5||n===6?'3':n===4?(w>=1000?'4':'2'):'4')}else if(/flex/.test(cs.display)&&cs.flexDirection==='column'&&n>=2&&n<=4&&hits(el,R.base,'col')&&!hits(el,R.wide,'col')&&kids.every(function(c){return c.matches('a,button,[class*=btn],[class*=button]')}))mark(el,'row')})}
function stacked(){[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[aria-hidden="true"],[data-di-ui]'))return;var cs=getComputedStyle(el);if(cs.position!=='absolute')return;var t=(el.textContent||'').trim();if(!t||t.length>4||el.children.length>1||!vis(el))return;var r=el.getBoundingClientRect();var par=el.parentElement;if(!par)return;var hit=[].some.call(par.querySelectorAll('h1,h2,h3,h4,h5,h6,p,strong,span'),function(o){if(o===el||el.contains(o)||o.contains(el)||!vis(o)||!(o.textContent||'').trim())return false;var q=o.getBoundingClientRect();var x=Math.min(r.right,q.right)-Math.max(r.left,q.left),y=Math.min(r.bottom,q.bottom)-Math.max(r.top,q.top);return x>3&&y>3});if(hit){mark(el,'unabs');var c=typeof el.className==='string'&&el.className.trim().split(/\\s+/)[0];if(c)[].forEach.call(document.getElementsByClassName(c),function(o){if(getComputedStyle(o).position==='absolute'&&(o.textContent||'').trim().length<=4)mark(o,'unabs')})}})}
function narrow(){if(innerWidth>=700)return;var W=document.documentElement.clientWidth;if(document.documentElement.getBoundingClientRect().width>W+1||document.body.getBoundingClientRect().width>W+1)return;function over(){return document.documentElement.scrollWidth>W+1}if(!over())return;[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(el);if(cs.position==='fixed'||cs.position==='absolute')return;var r=el.getBoundingClientRect();if(r.right<=W+1||r.width===0)return;var par=el.parentElement;if(!par)return;var pc=getComputedStyle(par);if(pc.overflowX==='hidden'||pc.overflowX==='clip'||pc.overflowX==='auto'||pc.overflowX==='scroll')return;if(pc.display==='grid'&&pc.gridTemplateColumns.split(' ').length>1)mark(par,[].some.call(par.children,function(c){var k=getComputedStyle(c);return k.gridColumnStart!=='auto'||k.gridRowStart!=='auto'})||pc.gridTemplateAreas!=='none'?'stack1':'stack');else if(/flex/.test(pc.display)&&pc.flexDirection.indexOf('row')===0&&pc.flexWrap==='nowrap')mark(par,'wrap');else if(r.width>W)mark(el,'fitw')});if(over())mark(document.documentElement,'clipx')}
function tracks(){[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.children.length<2||el.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(el);if(cs.transform==='none'&&(!cs.translate||cs.translate==='none'))return;var frame=el.parentElement;if(!frame)return;var f=frame.getBoundingClientRect();if(f.width<200)return;var kids=[].filter.call(el.children,function(c){return (c.textContent||'').trim().length>20});if(kids.length<2)return;var seen=kids.some(function(c){var r=c.getBoundingClientRect();return r.right>f.left+8&&r.left<f.right-8&&r.width>0});if(!seen)mark(el,'untrack')})}
function alpha(c){var m=c&&c.match(/rgba?\(([^)]+)\)/);if(!m)return 0;var p=m[1].split(/[ ,\/]+/).filter(Boolean);return p.length>3?parseFloat(p[3]):1}
function covers(){var texts=[].filter.call(document.querySelectorAll('h1,h2,h3,h4,h5,p,li,a,button,span,blockquote'),function(t){return vis(t)&&[].some.call(t.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1})});[].forEach.call(document.body.querySelectorAll('*'),function(d){if(d.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(d);if(cs.position!=='absolute'||(d.textContent||'').trim()||d.querySelector('a,button,input,select,textarea'))return;var z=cs.zIndex;if(z!=='auto'&&parseInt(z,10)<0)return;var opaque=alpha(cs.backgroundColor)>0.5||cs.backgroundImage!=='none'||d.tagName==='IMG'||!!d.querySelector('img,video,canvas');if(!opaque||Number(cs.opacity)<0.5)return;var r=d.getBoundingClientRect();if(r.width<40||r.height<20)return;var par=d.parentElement;if(!par)return;var hit=texts.some(function(t){if(!par.contains(t)||d.contains(t))return false;var q=t.getBoundingClientRect();if(!(q.left<r.right-2&&q.right>r.left+2&&q.top<r.bottom-2&&q.bottom>r.top+2))return false;for(var n=t;n&&n!==par;n=n.parentElement){if(getComputedStyle(n).position!=='static')return false}return true});if(hit){mark(d,'under');mark(par,'iso')}})}
function spans(){if(innerWidth<900)return;[].forEach.call(document.body.querySelectorAll('*'),function(g){var cs=getComputedStyle(g);if(cs.display!=='grid')return;var tracks=cs.gridTemplateColumns.split(' ').length;if(tracks<6)return;var per=Math.max(2,Math.floor(tracks/3));if(per>4)per=4;[].forEach.call(g.children,function(c){if(!vis(c)||(c.textContent||'').trim().length<40)return;if(c.getBoundingClientRect().width<Math.min(180,g.getBoundingClientRect().width/5))c.setAttribute('data-di-span',String(per))})})}
function heads(){[].forEach.call(document.querySelectorAll('h1,h2'),function(h){if(!vis(h)||h.closest('svg,[data-di-ui]'))return;var t=(h.textContent||'').trim();if(!t)return;var words=t.split(/\\s+/).length;if(words>6)return;var cs=getComputedStyle(h);var fs=parseFloat(cs.fontSize);var lh=parseFloat(cs.lineHeight)||fs*1.2;var lines=Math.round(h.getBoundingClientRect().height/lh);if(lines<2||words/lines>2)return;var ow=h.style.width,om=h.style.maxWidth;h.style.width='max-content';h.style.maxWidth='none';var nat=h.getBoundingClientRect().width;h.style.width=ow;h.style.maxWidth=om;var hit=[];for(var n=h.parentElement,i=0;n&&n!==document.body&&i<4;n=n.parentElement,i++){var c=getComputedStyle(n),p=n.parentElement;if(!p)break;if(c.maxWidth!=='none'&&parseFloat(c.fontSize)<fs*0.6&&n.getBoundingClientRect().width<nat){var pd=getComputedStyle(p).display;if(pd!=='block'&&pd!=='flow-root')return;hit.push(n)}if(n.clientWidth>=nat+2&&c.maxWidth==='none')break}if(!hit.length)return;var room=hit[hit.length-1].parentElement;if(room.clientWidth<nat)return;hit.forEach(function(n){n.style.setProperty('--di-w',Math.ceil(nat+8)+'px');mark(n,'widen')})})}
// The page-wide overflow-wrap keeps long words from spilling out, but on display type it splits a word that is
// wider than its box ("THEMSELV / ES"). A big heading with a word broken across two lines first loses a percentage
// max-width (inside a column sized by the heading itself, 90% is always 10% short of its own longest word), then is
// shrunk in steps until every word sits whole on a line; if neither works, it is left as it was.
function split(el){var hit=false;[].forEach.call(el.childNodes,function(n){if(hit||n.nodeType!==3)return;var re=/[^\\s\\-\\u00ad\\u2010-\\u2014\\/]{4,}/g,m;while((m=re.exec(n.textContent))&&!hit){var r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);var top=null;[].forEach.call(r.getClientRects(),function(q){if(q.width<1)return;if(top===null)top=q.top;else if(Math.abs(q.top-top)>2)hit=true})}});return hit}
function unbreak(){[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui],[aria-hidden="true"]'))return;var cs=getComputedStyle(el);var fs=parseFloat(cs.fontSize);if(fs<28||!vis(el)||!split(el))return;if(/%$/.test(cs.maxWidth)&&el.parentElement){var om=el.style.maxWidth;el.style.maxWidth='none';if(!split(el)&&el.getBoundingClientRect().right<=el.parentElement.getBoundingClientRect().right+2&&el.getBoundingClientRect().right<=document.documentElement.clientWidth+1)return;el.style.maxWidth=om}var had=el.style.getPropertyValue('--di-fs'),was=el.getAttribute('data-di-fix');for(var k=1;k<=5;k++){el.style.setProperty('--di-fs',Math.max(20,Math.round(fs*Math.pow(0.88,k)))+'px');mark(el,'scale');if(!split(el))return}if(had)el.style.setProperty('--di-fs',had);else el.style.removeProperty('--di-fs');if(was===null)el.removeAttribute('data-di-fix');else el.setAttribute('data-di-fix',was)})}
function buttons(){[].forEach.call(document.querySelectorAll('button'),function(b){if(!vis(b)||b.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(b);var ua=cs.borderTopStyle==='outset',bg=cs.backgroundColor==='rgb(239, 239, 239)',small=cs.fontSize==='13.3333px'&&parseFloat(getComputedStyle(b.parentElement).fontSize)>14;if(ua)mark(b,'unua');if(ua&&bg)mark(b,'unbg');if(small)mark(b,'unfont');if(ua&&cs.fontFamily!==getComputedStyle(b.parentElement).fontFamily)mark(b,'unfam');if((b.hasAttribute('aria-expanded')||b.hasAttribute('aria-controls'))&&/flex|grid/.test(cs.display)&&cs.justifyContent==='space-between'){var p=b.parentElement;if(p&&p.clientWidth>b.getBoundingClientRect().width*1.3)mark(b,'fullw')}})}
function shut(){[].forEach.call(document.body.querySelectorAll('*'),function(el){var cs=getComputedStyle(el);if(cs.maxHeight!=='0px'||cs.overflowY==='visible'||!(el.textContent||'').trim())return;if(parseFloat(cs.paddingTop)+parseFloat(cs.paddingBottom)>0)mark(el,'shut')})}
function orphans(){if(innerWidth<900)return;[].forEach.call(document.body.querySelectorAll('*'),function(g){if(g.closest('svg,[data-di-ui]')||g.hasAttribute('data-di-cols'))return;var cs=getComputedStyle(g);if(cs.display!=='grid')return;var t=cs.gridTemplateColumns.split(' ').length;if(t<2)return;var kids=[].filter.call(g.children,function(c){var k=getComputedStyle(c);return vis(c)&&k.position!=='absolute'&&k.position!=='fixed'});var n=kids.length;if(n<=t||n>8||n%t!==1)return;var tag=kids[0].tagName,cl=(typeof kids[0].className==='string'?kids[0].className:'').split(' ')[0];if(!kids.every(function(c){var k=getComputedStyle(c);return c.tagName===tag&&(typeof c.className==='string'?c.className:'').split(' ')[0]===cl&&k.gridColumnStart==='auto'&&!/span/.test(k.gridColumnEnd)}))return;var w=g.getBoundingClientRect().width;var pick=0;[4,3,2].forEach(function(c){if(pick||c===t||c>n||w/c<240)return;if(n%c===0)pick=c});if(!pick)[4,3,2].forEach(function(c){if(pick||c===t||c>n||w/c<240)return;if(n%c!==1)pick=c});if(pick)g.setAttribute('data-di-cols',String(pick))})}
function shells(){[].forEach.call(document.querySelectorAll('body,body *'),function(g){if(g.closest('svg,[data-di-ui]'))return;var cs=getComputedStyle(g);if(cs.display!=='grid'||cs.gridTemplateRows.split(' ').length<2)return;var kids=[].filter.call(g.children,function(c){var k=getComputedStyle(c);return k.display!=='none'&&k.position!=='absolute'&&k.position!=='fixed'&&!/^(SCRIPT|STYLE|TEMPLATE)$/.test(c.tagName)});if(kids.length!==1)return;var c=kids[0],gr=g.getBoundingClientRect(),r=c.getBoundingClientRect();if(gr.height<200||r.height>gr.height*0.5)return;var b=r.bottom;[].forEach.call(c.querySelectorAll('*'),function(d){var q=d.getBoundingClientRect();if(q.height)b=Math.max(b,q.bottom)});if(b<r.bottom+40)return;mark(g,'onerow')})}
// A small card with a fixed height that cuts off its own copy (a price line, the last line of a blurb) grows to fit it.
function unclip(){var vw=innerWidth*innerHeight;[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui],[aria-hidden="true"]')||el.hasAttribute('data-di-fix'))return;var cs=getComputedStyle(el);if(!/hidden|clip/.test(cs.overflowY)||cs.maxHeight==='0px'||cs.webkitLineClamp&&cs.webkitLineClamp!=='none'||cs.textOverflow==='ellipsis'||cs.position==='absolute'||cs.position==='fixed')return;var h=el.clientHeight;if(h<40||el.scrollHeight<=h+4)return;var r=el.getBoundingClientRect();if(r.width*r.height>vw*0.25)return;var cut=[].some.call(el.querySelectorAll('*'),function(d){if(![].some.call(d.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()}))return false;var q=d.getBoundingClientRect();return q.height>0&&q.bottom>r.bottom+2&&q.top<r.bottom+200});if(!cut)return;el.style.setProperty('--di-h',Math.round(r.height)+'px');mark(el,'unclip')})}
// A fixed canvas with five or six display sizes has no clear focal point. Keep three levels (the biggest, one
// supporting size, the smallest display size) and move every other display size DOWN to the next level, so the
// hierarchy reads at a glance and nothing grows out of its box.
function scale(){if(!FIXED)return;var items=[];[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui],[aria-hidden="true"]'))return;var t='';[].forEach.call(el.childNodes,function(n){if(n.nodeType===3)t+=n.textContent});t=t.trim();if(!t)return;var cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return;var r=el.getBoundingClientRect();if(!r.width||!r.height)return;items.push({el:el,fs:Math.round(parseFloat(cs.fontSize)),n:t.length})});if(items.length<3)return;
 var w={};items.forEach(function(x){w[x.fs]=(w[x.fs]||0)+x.n});var body=+Object.keys(w).filter(function(k){return +k<40}).sort(function(a,b){return w[b]-w[a]})[0]||16;var floor=Math.max(body*1.45,22);
 var ds=Object.keys(w).map(Number).filter(function(f){return f>=floor}).sort(function(a,b){return b-a});if(ds.length<=3)return;var L1=ds[0],L3=ds[ds.length-1],mid=ds.filter(function(f){return f<=L1/1.3&&f>L3});var L2=mid.length?mid.sort(function(a,b){return w[b]-w[a]})[0]:null;var lv=[L1].concat(L2?[L2]:[]).concat([L3]);
 items.forEach(function(x){if(x.fs<floor||lv.indexOf(x.fs)>=0)return;var to=lv.filter(function(l){return l<x.fs})[0];if(!to)return;x.el.style.setProperty('--di-fs',to+'px');mark(x.el,'scale')})}
// Display type that runs off the bottom of a fixed canvas (the headline cut in half) is scaled down in steps, all
// display sizes together so the hierarchy holds, until every line of text sits inside the canvas.
function fit(){if(!FIXED||document.querySelectorAll('.di-slide').length>1)return;var H=0;[document.body,document.documentElement].forEach(function(e){if(!H&&/hidden|clip/.test(getComputedStyle(e).overflowY))H=e.getBoundingClientRect().height});if(H<200)return;function low(){var b=0;[].forEach.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui],[aria-hidden="true"]'))return;if(![].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()}))return;var cs=getComputedStyle(el);if(cs.position==='fixed'||cs.display==='none'||cs.visibility==='hidden'||+cs.opacity===0)return;var r=el.getBoundingClientRect();if(r.width&&r.height&&r.top<H*1.6)b=Math.max(b,r.bottom+scrollY)});return b}
 if(low()<=H+2)return;var big=[].filter.call(document.body.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui]'))return false;return [].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()})&&parseFloat(getComputedStyle(el).fontSize)>=28});if(!big.length)return;var base=big.map(function(el){return parseFloat(getComputedStyle(el).fontSize)});
 for(var k=1;k<=7&&low()>H+2;k++){var f=Math.pow(0.9,k);big.forEach(function(el,i){el.style.setProperty('--di-fs',Math.round(base[i]*f)+'px');mark(el,'scale')})}}
// A deck, carousel or ad set slide whose copy runs past its own bottom edge gets cut off by the slide (and its hidden
// text lands on the next one). Shrink that slide's display type in steps, as fit() does for a single canvas; if the
// copy still doesn't fit, scale the whole slide down (never below 75%) inside its own size, so nothing is cut.
function slides(){var S=document.querySelectorAll('.di-slide');if(S.length<2)return;[].forEach.call(S,function(s){if(s.hasAttribute('data-di-fix')&&/zoom/.test(s.getAttribute('data-di-fix')))return;var R=s.getBoundingClientRect(),H=R.height,W=R.width;if(H<200||W<200)return;function low(){var top=s.getBoundingClientRect().top,b=0;[].forEach.call(s.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui],[aria-hidden="true"]'))return;if(![].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()}))return;var c=getComputedStyle(el);if(c.position==='fixed'||c.display==='none'||c.visibility==='hidden'||+c.opacity===0)return;var r=el.getBoundingClientRect();if(r.width&&r.height)b=Math.max(b,r.bottom-top)});return b}
 if(low()<=H+2)return;var big=[].filter.call(s.querySelectorAll('*'),function(el){if(el.closest('svg,[data-di-ui]'))return false;return [].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()})&&parseFloat(getComputedStyle(el).fontSize)>=28});var base=big.map(function(el){return parseFloat(getComputedStyle(el).fontSize)});
 for(var k=1;k<=4&&low()>H+2;k++){var f=Math.pow(0.9,k);big.forEach(function(el,i){el.style.setProperty('--di-fs',Math.max(20,Math.round(base[i]*f))+'px');mark(el,'scale')})}
 var l=low();if(l<=H+2)return;var z=Math.max(0.75,Math.floor(H/l*100)/100);s.style.setProperty('--di-z',String(z));s.style.setProperty('--di-zw',(W/z).toFixed(1)+'px');s.style.setProperty('--di-zh',(H/z).toFixed(1)+'px');mark(s,'zoom')})}
function run(){var steps=[shells,icons,stacked,tracks,covers,spans].concat(FIXED?[]:[nav,cols,orphans,narrow]).concat([scale,fit,slides,heads,unbreak,buttons,shut,unclip]);steps.forEach(function(f){try{f()}catch(e){(window.__diGuardErrors=window.__diGuardErrors||[]).push(String(e&&e.message||e))}})}
window.__diGuard=run;
function go(){run();setTimeout(run,1200)}
if(document.readyState==='complete')go();else addEventListener('load',function(){(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(go)});
var t=0;addEventListener('resize',function(){clearTimeout(t);t=setTimeout(run,250)});
})();</script>`;

/** Adds the guard to a full page once: its CSS at the end of <head>, its script before </body>. */
/** `responsive` false (a poster, deck or post on a fixed canvas): only icons, stacked labels and carousels are
 *  mended; its columns and navigation are the design's own. */
export function withLayoutGuard(html: string, responsive = true): string {
  if (html.includes('data-di-guard')) return html;
  const script = responsive ? GUARD_SCRIPT : GUARD_SCRIPT.replace('<script data-di-guard>', '<script data-di-guard data-di-fixed>');
  const base = /box-sizing\s*:\s*border-box/i.test(html) ? '' : BASE_CSS;
  const headed = base && /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + base) : base + html;
  const withCss = /<\/head>/i.test(headed) ? headed.replace(/<\/head>/i, () => `${GUARD_CSS}</head>`) : GUARD_CSS + headed;
  return /<\/body>(?![\s\S]*<\/body>)/i.test(withCss) ? withCss.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `${script}</body>`) : withCss + script;
}

/** Takes the guard and its marks back out (before a page goes back to a model, so it edits the design alone). */
export function withoutLayoutGuard(html: string): string {
  return html
    .replace(/<style data-di-guard(?:="(?:base)?")?>[\s\S]*?<\/style>/g, '')
    .replace(/<style data-di-finish(?:="")?>[\s\S]*?<\/style>/g, '')
    .replace(/<script data-di-guard(?:="")?(?: data-di-fixed(?:="")?)?>[\s\S]*?<\/script>/g, '')
    .replace(/\sdata-di-fix="[^"]*"/g, '')
    .replace(/\sdata-di-cols="[^"]*"/g, '')
    .replace(/\sdata-di-span="[^"]*"/g, '')
    .replace(/\s*--di-(?:w|h|fs):\s*[\d.]+px;?/g, '')
    .replace(/\sstyle=""/g, '');
}
