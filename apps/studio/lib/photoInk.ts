/**
 * Text on photos, made readable. DI's contrast fix measures text against solid backgrounds; text that sits on a photo
 * was never checked, so a model could set dark copy on a dark photo and every score still passed.
 *
 * This script runs inside the design itself (the Studio preview, exports and any page the HTML is pasted into). After
 * the photos load it finds each line of text that sits on an image, reads the actual pixels under it (photos DI
 * generates are served with CORS; a photo that can't be read is left alone), blends in any overlays between the photo
 * and the text, and when the text falls below WCAG AA it switches the ink to white or near-black, whichever reads
 * better, with a soft shadow for busy photos. Text that already reads well is never touched.
 */
export const PHOTO_INK = `<script data-di-ink>(function(){
function rgb(s){var m=String(s).match(/rgba?\\(([^)]+)\\)/);if(!m)return null;var p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(parseFloat);return{r:p[0],g:p[1],b:p[2],a:p.length>3?(String(m[1]).indexOf('%')>0&&p[3]>1?p[3]/100:p[3]):1}}
function ch(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}
function lum(c){return 0.2126*ch(c.r)+0.7152*ch(c.g)+0.0722*ch(c.b)}
function ratio(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function over(top,base){return{r:top.r*top.a+base.r*(1-top.a),g:top.g*top.a+base.g*(1-top.a),b:top.b*top.a+base.b*(1-top.a),a:1}}
var cache={};
function load(src){if(cache[src])return cache[src];cache[src]=new Promise(function(ok){var i=new Image();i.crossOrigin='anonymous';i.onload=function(){ok(i)};i.onerror=function(){ok(null)};i.src=src});return cache[src]}
function bgUrl(el){var b=getComputedStyle(el).backgroundImage||'';var m=b.match(/url\\(["']?([^"')]+)["']?\\)/);return m&&!/^data:image\\/(gif|svg)/.test(m[1])?m[1]:null}
function sample(img,box,host){try{var nw=img.naturalWidth,nh=img.naturalHeight;if(!nw||!nh)return null;var s=Math.max(box.width/nw,box.height/nh);var dw=nw*s,dh=nh*s,ox=box.left+(box.width-dw)/2,oy=box.top+(box.height-dh)/2;
 var sx=Math.max(0,(host.left-ox)/s),sy=Math.max(0,(host.top-oy)/s),sw=Math.min(nw-sx,host.width/s),sh=Math.min(nh-sy,host.height/s);if(sw<1||sh<1)return null;
 var c=document.createElement('canvas');c.width=24;c.height=12;var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,sx,sy,sw,sh,0,0,24,12);var d=x.getImageData(0,0,24,12).data,px=[];
 for(var k=0;k<d.length;k+=4){var q={r:d[k],g:d[k+1],b:d[k+2],a:1};q.l=lum(q);px.push(q)}px.sort(function(p,q){return p.l-q.l});var avg=function(a){var o={r:0,g:0,b:0,a:1};a.forEach(function(q){o.r+=q.r/a.length;o.g+=q.g/a.length;o.b+=q.b/a.length});return o};
 var n=px.length,t=Math.max(1,Math.floor(n*0.15));return{c:avg(px),lo:avg(px.slice(0,t)),hi:avg(px.slice(n-t))}}catch(e){return null}}
function own(el){return [].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1})}
function run(){unhold();var st=document.createElement('style');st.textContent='*{pointer-events:auto!important}';document.head.appendChild(st);var jobs=[],wait=[];
 [].slice.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,span,li,strong,em,small,blockquote,figcaption,button,label,dt,dd,div')).forEach(function(el){
  if(el.hasAttribute('data-di-ink')||!own(el)||el.closest('svg,[aria-hidden="true"],[data-di-ui]'))return;var cs=getComputedStyle(el);if(cs.visibility==='hidden'||cs.display==='none')return;
  var fg=rgb(cs.color);if(!fg||fg.a<0.2||/text/.test(cs.webkitBackgroundClip||cs.backgroundClip||''))return;var r=el.getBoundingClientRect();if(r.width<4||r.height<4)return;
  var cx=r.left+r.width/2,cy=r.top+r.height/2;if(cx<0||cy<0||cx>innerWidth||cy>innerHeight)return;var stack=document.elementsFromPoint(cx,cy),i=stack.indexOf(el);if(i<0)return;
  var veils=[],hit=null;for(var j=i;j<stack.length;j++){var e=stack[j];if(e!==el&&e.contains(el)===false&&el.contains(e))continue;if(e.tagName==='IMG'&&e.complete&&e.naturalWidth){hit={img:e.currentSrc||e.src,box:e.getBoundingClientRect()};break}
   if(e.tagName==='IMG'&&e.hasAttribute('data-di-src')){wait.push({el:el,img:e,fg:fg,big:parseFloat(cs.fontSize)>=24,large:parseFloat(cs.fontSize)>=24||(parseFloat(cs.fontSize)>=18.66&&+cs.fontWeight>=700)});return}
   var u=bgUrl(e);if(u){hit={img:u,box:e.getBoundingClientRect(),veil:rgb(getComputedStyle(e).backgroundColor)};break}var bc=rgb(getComputedStyle(e).backgroundColor);if(bc&&bc.a>0.02){if(bc.a>0.97)return;veils.push(bc)}}
  if(!hit)return;jobs.push(load(hit.img).then(function(img){if(!img)return;var s=sample(img,hit.box,r);if(!s)return;var base=s.c;
   var veil=function(c){for(var v=veils.length-1;v>=0;v--)c=over(veils[v],c);return c};var lo=veil(s.lo),hi=veil(s.hi),base=veil(s.c);
   var ink=fg.a<1?over(fg,base):fg;var size=parseFloat(cs.fontSize);var large=size>=24||(size>=18.66&&+cs.fontWeight>=700);var need=large?3:4.5;
   var worst=function(c){return Math.min(ratio(c,lo),ratio(c,hi))};if(worst(ink)>=need)return;
   var w={r:255,g:255,b:255,a:1},k={r:17,g:17,b:17,a:1},light=worst(w)>=worst(k);
   el.setAttribute('data-di-ink',light?'light':'dark');el.style.setProperty('color',light?'#fff':'#111','important');el.style.setProperty('text-shadow',light?'0 1px 2px rgba(0,0,0,.35), 0 2px 18px rgba(0,0,0,.45)':'0 1px 2px rgba(255,255,255,.4), 0 2px 18px rgba(255,255,255,.55)','important')}))});
 st.remove();holders(wait);return Promise.all(jobs)}
// A photo still on its way shows a placeholder. Light text over it would vanish, so the placeholder goes dark when the
// headline is light, and any text that still fails against the placeholder flips ink.
function ink(el,light){if(!el.__diPrev)el.__diPrev=[el.style.getPropertyValue('color'),el.style.getPropertyPriority('color')];el.setAttribute('data-di-inkp','');el.style.setProperty('color',light?'#fff':'#111','important')}
function unhold(){[].forEach.call(document.querySelectorAll('[data-di-inkp]'),function(el){el.removeAttribute('data-di-inkp');var p=el.__diPrev||['',''];el.__diPrev=null;if(p[0])el.style.setProperty('color',p[0],p[1]);else el.style.removeProperty('color')})}
function holders(list){var by=[];list.forEach(function(x){var g=by.filter(function(b){return b.img===x.img})[0];if(!g){g={img:x.img,t:[]};by.push(g)}g.t.push(x)});
 by.forEach(function(g){var light=g.t.filter(function(x){return lum(x.fg)>0.4}),big=light.filter(function(x){return x.big});var dim=g.img.hasAttribute('data-di-dim')||big.length>0||light.length*2>g.t.length;
  if(dim&&!g.img.hasAttribute('data-di-dim')){g.img.setAttribute('data-di-dim','');g.img.style.setProperty('background','linear-gradient(160deg,#4a423c,#1c1917)','important')}
  var bg=dim?{r:43,g:38,b:34}:{r:232,g:226,b:220};g.t.forEach(function(x){var c=x.fg.a<1?over(x.fg,bg):x.fg;if(ratio(c,bg)<(x.large?3:4.5))ink(x.el,dim)})})}
function go(){(document.fonts&&document.fonts.ready||Promise.resolve()).then(function(){setTimeout(run,300)})}
if(document.readyState==='complete')go();else addEventListener('load',go);
var again=0;document.addEventListener('load',function(e){var t=e.target;if(!t||t.tagName!=='IMG'||!t.hasAttribute('data-di-src'))return;clearTimeout(again);again=setTimeout(run,400)},true);
addEventListener('message',function(e){var d=e.data;if(d&&d.__di&&(d.type==='capture'||d.type==='layers'||d.type==='audit'))run()},true);
window.__diInk=run})();</script>`;

/** Adds the text-on-photo fix to a page once. */
export function withPhotoInk(html: string): string {
  if (/<script data-di-ink(="")?>/.test(html) || !/<img\b|background(?:-image)?\s*:[^;]*url\(/i.test(html)) return html;
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${PHOTO_INK}</body>`) : html + PHOTO_INK;
}
