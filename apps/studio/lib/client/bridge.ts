/**
 * The preview runs generated HTML in a sandboxed iframe WITHOUT same-origin access, so nothing a model writes
 * can read the user's keys. The parent talks to it only through this bridge (postMessage):
 *   audit   → DI's in-browser quality checks (contrast, slop tells, structure, overflow)
 *   capture → PNG/JPEG data URL of the page or of one slide (html-to-image, loaded from our origin)
 *   layers  → exact layers (frames, text rows, vectors, baked images) for Figma, SVG, Photoshop and Illustrator
 *   edit    → toggles inline text editing; edits are posted back as the updated document
 *   pick    → select mode: a click chooses one element (a heading, a card, a section, a photo) and its position,
 *             markup and the page around it are posted back for select-and-regenerate; pick-up widens the choice
 */
export function bridgeScript(origin: string): string {
  return `<script data-di-bridge>(function(){
var ORIGIN=${JSON.stringify(origin)};
function post(m){parent.postMessage(Object.assign({__di:1},m),'*')}
function rgb(s){var m=s&&s.match(/rgba?\\(([^)]+)\\)/);if(!m){return null}var p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
// Any CSS colour (rgb, hex, oklch, lab, color()) painted on one pixel and read back as sRGB.
var _cx=null;function cssColor(s){if(!s||s==='transparent')return{r:0,g:0,b:0,a:0};if(!_cx){var cn=document.createElement('canvas');cn.width=cn.height=1;_cx=cn.getContext('2d',{willReadFrequently:true})}_cx.clearRect(0,0,1,1);_cx.fillStyle='rgba(0,0,0,0)';_cx.fillStyle=s;_cx.fillRect(0,0,1,1);var d=_cx.getImageData(0,0,1,1).data;return{r:d[0],g:d[1],b:d[2],a:d[3]/255}}
function lum(c){function f(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)}
function ratio(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function mix(top,bot){var a=top.a;return{r:top.r*a+bot.r*(1-a),g:top.g*a+bot.g*(1-a),b:top.b*a+bot.b*(1-a),a:1}}
function bgOf(el){var stack=[];var hasImage=false;for(var n=el;n&&n.nodeType===1;n=n.parentElement){var cs=getComputedStyle(n);if(cs.backgroundImage&&cs.backgroundImage!=='none'){hasImage=true}var c=cssColor(cs.backgroundColor);if(c&&c.a>0){stack.push(c);if(c.a>=1){break}}}var base={r:255,g:255,b:255,a:1};for(var i=stack.length-1;i>=0;i--){base=mix(stack[i],base)}return{c:base,img:hasImage&&stack.length===0}}
// Inside a closed menu drawer: a fixed panel parked wholly off the side of the screen until it is opened.
function parked(el){var W=document.documentElement.clientWidth;for(var p=el;p&&p!==document.body;p=p.parentElement){if(getComputedStyle(p).position==='fixed'){var r=p.getBoundingClientRect();return r.width>0&&(r.left>=W-1||r.right<=1)}}return false}
function visible(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&Number(cs.opacity)>0.05&&!parked(el)}
function lines(el){var out=[];[].forEach.call(el.childNodes,function(n){if(n.nodeType!==3||n.textContent.trim().length<2)return;var r=document.createRange();r.selectNodeContents(n);[].forEach.call(r.getClientRects(),function(b){if(b.width>3&&b.height>3){var k=b.height*0.22;out.push({left:b.left,right:b.right,top:b.top+k,bottom:b.bottom-k,width:b.width,height:b.height-2*k})}})});return out}
function quote(el){var t=(el.textContent||'').trim().replace(/\\s+/g,' ');return '"'+(t.length>40?t.slice(0,38)+'…':t)+'"'}
function hierarchy(add,bodyEl){
 var vh=innerHeight;var bodySz=bodyEl?parseFloat(getComputedStyle(bodyEl).fontSize)||16:16;var runs=[];
 [].slice.call(document.body.querySelectorAll('h1,h2,h3,h4,h5,p,li,span,div,a,strong,em,b,blockquote,figcaption,dt,dd,small,button,label')).forEach(function(el){if(el.closest('svg,[aria-hidden="true"],[data-di-ui],[data-di-sample]')||!visible(el))return;var own=[].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1});if(!own)return;var r=el.getBoundingClientRect();if(r.top>vh-8||r.bottom<0)return;var fs=parseFloat(getComputedStyle(el).fontSize);if(fs>=bodySz*1.25)runs.push({fs:fs,el:el})});
 if(!runs.length)return;
 var levels=[];runs.map(function(r){return r.fs}).sort(function(a,b){return b-a}).forEach(function(v){if(!levels.length||levels[levels.length-1]/v>1.08)levels.push(v)});
 var big=levels[0];var groups=[];runs.filter(function(r){return r.fs>=big/1.08}).forEach(function(r){var g=r.el.closest('h1,h2,h3,h4,h5,p,li,blockquote,figcaption,a,button,dt,dd')||r.el;if(!groups.some(function(x){return x===g||x.contains(g)||g.contains(x)}))groups.push(g)});
 if(groups.length>2)add('moderate','competing-focus',groups.length+' separate pieces of text share the largest size in the first screen ('+groups.slice(0,3).map(quote).join(', ')+'). Give the screen one focal point: make one clearly bigger and step the others down.');
 else if(levels.length>1&&big/levels[1]<1.25)add('minor','flat-focus','The biggest text ('+Math.round(big)+' px) is barely bigger than the next level ('+Math.round(levels[1])+' px). Make the focal line at least 1.3x the next size so the eye knows where to start.');
 // The Inter budget: the focal line set in a default sans (Inter, Arial, system UI) when the direction chose a
 // display face is the most common tell of a generated page.
 var first=function(f){return (f||'').split(',')[0].replace(/["']/g,'').trim().toLowerCase()};
 var top=runs.slice().sort(function(a,b){return b.fs-a.fs})[0];var want=first(getComputedStyle(document.documentElement).getPropertyValue('--font-display'));var got=first(getComputedStyle(top.el).fontFamily);
 if(want&&got!==want&&/^(inter|arial|helvetica|helvetica neue|system-ui|-apple-system|blinkmacsystemfont|segoe ui|roboto|sans-serif)$/.test(got))add('minor','default-type','The main headline is set in '+got+', a default sans, while the direction chose '+want+'. Use var(--font-display) for display text.');
 if(levels.length>4)add('minor','type-levels',levels.length+' different display sizes in the first screen ('+levels.map(Math.round).join(', ')+' px). Keep it to about three levels above body text.');
}
function cssPath(el){var parts=[];for(var n=el;n&&n.nodeType===1&&n!==document.body;n=n.parentElement){var i=1,sib=n;while((sib=sib.previousElementSibling)){if(sib.tagName===n.tagName)i++}parts.unshift(n.tagName.toLowerCase()+':nth-of-type('+i+')')}return 'body > '+parts.join(' > ')}
function hexOf(c){var h=function(x){return ('0'+Math.round(x).toString(16)).slice(-2)};return '#'+h(c.r)+h(c.g)+h(c.b)}
// The accessibility fix: every text below WCAG AA gets the nearest colour (same hue, moved toward black or white)
// that passes on the background it actually sits on. Returned as CSS the Studio writes into the design.
function a11yfix(m){var rules=[];var seen={};
 [].slice.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,button,li,span,label,td,th,small,strong,em,figcaption,blockquote,dt,dd')).forEach(function(el){if(!visible(el)||el.closest('[data-di-ui]'))return;var own=[].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1});if(!own)return;var cs=getComputedStyle(el);var fg=cssColor(cs.color);if(!fg||fg.a<0.15||/text/.test(cs.webkitBackgroundClip||cs.backgroundClip||''))return;var bg=bgOf(el);if(bg.img)return;var size=parseFloat(cs.fontSize);var large=size>=24||(size>=18.66&&Number(cs.fontWeight)>=700);var need=(large?3:4.5)+0.15;var base=mix(fg,bg.c);if(ratio(base,bg.c)>=need)return;
  var dark=lum(bg.c)>0.18;var best=null;for(var t=0.05;t<=1.0001;t+=0.05){var tgt=dark?{r:0,g:0,b:0}:{r:255,g:255,b:255};var c={r:base.r+(tgt.r-base.r)*t,g:base.g+(tgt.g-base.g)*t,b:base.b+(tgt.b-base.b)*t,a:1};if(ratio(c,bg.c)>=need){best=c;break}}
  if(!best)return;var sel=cssPath(el);if(seen[sel])return;seen[sel]=1;rules.push(sel+'{color:'+hexOf(best)+' !important}')});
 post({type:'a11yfix',id:m.id,css:rules.join('\\n'),count:rules.length})}
function layout(add){
 var els=[].slice.call(document.body.querySelectorAll('*')).filter(function(el){if(/^(SCRIPT|STYLE|SVG|svg|NOSCRIPT)$/.test(el.tagName)||el.closest('svg,[aria-hidden="true"],[data-di-ui]'))return false;return visible(el)});
 var items=[];els.forEach(function(el){var ls=lines(el);if(ls.length)items.push({el:el,ls:ls})});
 var W=document.documentElement.clientWidth;var de=getComputedStyle(document.documentElement),bs=getComputedStyle(document.body);var fixed=de.overflowY==='hidden'||bs.overflowY==='hidden'||de.overflow==='hidden'||bs.overflow==='hidden';var H=fixed?Math.min(innerHeight,document.body.getBoundingClientRect().bottom||innerHeight):Infinity;
 // Text inside a panel that scrolls is reachable (an app's table or feed), so it is not cut.
 var scrolls=function(el){for(var p=el.parentElement;p&&p!==document.body;p=p.parentElement){var o=getComputedStyle(p).overflowY;if((o==='auto'||o==='scroll')&&p.scrollHeight>p.clientHeight+2)return true}return false};
 var cut=[];items.forEach(function(it){if(it.ls.some(function(b){return b.right>W+2||b.left<-2||b.bottom>H+2})&&!scrolls(it.el))cut.push(it.el)});
 if(fixed){els.forEach(function(el){if(cut.length>=3||el===document.body||!(el.innerText||'').trim())return;var cs=getComputedStyle(el);var boxed=(cssColor(cs.backgroundColor)||{a:0}).a>0.1||parseFloat(cs.borderTopWidth)>0||parseFloat(cs.borderBottomWidth)>0;if(!boxed)return;var r=el.getBoundingClientRect();if(r.top<H-20&&(r.bottom>H+4||r.right>W+4)&&r.height<H*0.95&&!scrolls(el)&&!cut.some(function(c){return c.contains(el)||el.contains(c)}))cut.push(el)})}
 if(cut.length)add('serious','clipped','Text runs off the canvas and gets cut: '+cut.slice(0,3).map(quote).join(', ')+'. Make it fit: smaller size, fewer words, wrap, or a wider column.');
 var hits=[];for(var i=0;i<items.length&&hits.length<4;i++){for(var j=i+1;j<items.length;j++){var a=items[i],b=items[j];if(a.el.contains(b.el)||b.el.contains(a.el))continue;var bad=a.ls.some(function(x){return b.ls.some(function(y){var w=Math.min(x.right,y.right)-Math.max(x.left,y.left),h=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);return w>4&&h>4&&w*h>0.2*Math.min(x.width*x.height,y.width*y.height)})});if(bad){hits.push(quote(a.el)+' and '+quote(b.el));break}}}
 var drawn=0,drawnEx='';els.forEach(function(el){['::before','::after'].forEach(function(p){var c=getComputedStyle(el,p).content;if(c&&c!=='none'&&c!=='normal'&&(/counter/.test(c)||/^["'].*[A-Za-z0-9]/.test(c))){drawn++;if(!drawnEx)drawnEx=c.slice(0,30)}})});
 if(drawn)add('moderate','css-text',drawn+' piece'+(drawn>1?'s':'')+' of text drawn with CSS content ('+drawnEx+'). Write every visible word and number in the HTML: CSS text can collide unseen and is lost in text editing and in Figma and Adobe exports.');
 if(hits.length)add('serious','overlap','Text collides with other text: '+hits.slice(0,3).join('; ')+'. Give each its own space (no text on top of text unless one is a faint decorative layer marked aria-hidden).');
}
function glance(add){
 // Thumbnails and link previews are judged at a glance in a feed: YouTube shows a 1280x720 thumbnail at 168x94 px,
 // chat apps show a 1200x630 card at about 400 px. Shrink the canvas to that size: the headline must still read and
 // the words must be few.
 var W=innerWidth,H=innerHeight;if(W>1300||W<1000||H<560||H>780||W/H<1.6||W/H>2)return;
 var biggest=0,words=0;[].slice.call(document.body.querySelectorAll('*')).forEach(function(el){if(!visible(el)||el.closest('[data-di-ui]'))return;var t=[].filter.call(el.childNodes,function(n){return n.nodeType===3}).map(function(n){return n.textContent}).join(' ').trim();if(t.length<2)return;var fs=parseFloat(getComputedStyle(el).fontSize)||0;if(fs>biggest)biggest=fs;words+=t.split(/\\s+/).length});
 var at=biggest*168/W;
 if(at<11)add('serious','glance','At feed size (168 px wide) the biggest text is only '+at.toFixed(1)+' px tall, so nobody can read it. Set the main words at least '+Math.ceil(11*W/168)+' px and cut everything else.');
 if(words>16)add('moderate','glance-words',words+' words on a card that is read in a second. Keep it to about 3 to 8 big words plus the brand.');
}
function audit(){
 var issues=[];var add=function(sev,rule,msg){issues.push({sev:sev,rule:rule,msg:msg})};
 var texts=[].slice.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,button,li,span,label,td,th,small,strong,em,figcaption,blockquote,dt,dd'));
 var low=0,checked=0,worst=21,worstText='';
 texts.forEach(function(el){if(!visible(el))return;var own=[].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1});if(!own)return;var cs=getComputedStyle(el);var fg=cssColor(cs.color);if(!fg||fg.a<0.15||parseFloat(cs.webkitTextStrokeWidth||'0')>0||/text/.test(cs.webkitBackgroundClip||cs.backgroundClip||''))return;var bg=bgOf(el);if(bg.img)return;checked++;var r=ratio(mix(fg,bg.c),bg.c);var size=parseFloat(cs.fontSize);var large=size>=24||(size>=18.66&&Number(cs.fontWeight)>=700);var need=large?3:4.5;if(r<need){low++;if(r<worst){worst=r;worstText=el.textContent.trim().slice(0,40)}}});
 if(low)add(low>3?'serious':'moderate','contrast',low+' text element'+(low>1?'s':'')+' below WCAG AA contrast (worst '+worst.toFixed(2)+':1 on "'+worstText+'"). Raise contrast using the token text colours.');
 var body=document.body.innerText||'';
 if(/lorem ipsum|dolor sit amet|\\[your [a-z ]+\\]|placeholder text/i.test(body))add('serious','placeholder','Placeholder copy found (lorem ipsum or [your ...]). Write specific copy.');
 if(/[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(body))add('moderate','emoji-icons','Emoji used as icons. Use one inline SVG icon family instead.');
 var cliche=(body.match(/\\b(unlock|empower|seamless(ly)?|revolutioni[sz]e|next-gen(eration)?|supercharge|elevate your|cutting-edge|game-?changer|leverage)\\b/gi)||[]);if(cliche.length>1)add('moderate','cliche-copy','Clichéd copy: '+cliche.slice(0,4).join(', ')+'. Replace with concrete claims.');
 var all=[].slice.call(document.body.querySelectorAll('*'));var grads=0,glass=0;all.forEach(function(el){var cs=getComputedStyle(el);if(/gradient/.test(cs.backgroundImage)&&el.getBoundingClientRect().width>40)grads++;if(cs.backdropFilter&&cs.backdropFilter!=='none')glass++});
 if(grads>6)add('moderate','gradient-overuse',grads+' gradient surfaces. Keep one focal gradient; make the rest flat brand surfaces.');
 if(glass>3)add('minor','glass-overuse',glass+' frosted-glass surfaces. Keep glass for one layer that needs separation.');
 var blocks=[].slice.call(document.querySelectorAll('p,h2,h3,li')).filter(visible);var centred=blocks.filter(function(el){return getComputedStyle(el).textAlign==='center'}).length;if(blocks.length>8&&centred/blocks.length>0.7)add('moderate','centred-everything',Math.round(centred/blocks.length*100)+'% of text is centred. Left-align reading content.');
 var h1=document.querySelector('h1');var bodyEl=document.querySelector('p');if(!h1&&document.documentElement.scrollHeight>1200)add('moderate','no-h1','No h1 heading. Give the page one clear h1.');
 if(h1&&bodyEl){var hr=parseFloat(getComputedStyle(h1).fontSize)/parseFloat(getComputedStyle(bodyEl).fontSize);if(hr<2)add('moderate','weak-hierarchy','h1 is only '+hr.toFixed(1)+'x body size. Make the main heading at least 2.5x body.')}
 hierarchy(add,bodyEl);
 var imgs=[].slice.call(document.querySelectorAll('img'));var noAlt=imgs.filter(function(i){return !i.hasAttribute('alt')}).length;if(noAlt)add('moderate','img-alt',noAlt+' image(s) without alt text.');
 var broken=imgs.filter(function(i){return i.complete&&i.naturalWidth===0&&i.getAttribute('src')}).length;if(broken)add('serious','broken-images',broken+' image(s) failed to load. Build visuals with HTML/CSS/SVG instead of external images.');
 var btns=[].slice.call(document.querySelectorAll('button,a[href],[role=button]'));var unnamed=btns.filter(function(b){return !(b.textContent.trim()||b.getAttribute('aria-label')||b.getAttribute('title'))}).length;if(unnamed)add('moderate','unnamed-controls',unnamed+' button(s)/link(s) without an accessible name. Add text or aria-label.');
 var small=btns.filter(function(b){if(!visible(b))return false;var r=b.getBoundingClientRect();return r.height<24||r.width<24}).length;if(small>2)add('minor','target-size',small+' controls smaller than 24px. Make targets at least 24px (44px on touch).');
 var w=document.documentElement.clientWidth;var sideways=function(){if(document.documentElement.scrollWidth<=w+2)return false;var x=scrollX,y=scrollY;scrollTo(x+w,y);var moved=scrollX>x;scrollTo(x,y);return moved};if(sideways())add('serious','overflow','Horizontal overflow at '+w+'px wide. Fix elements wider than the viewport.');
 var sections=[].slice.call(document.querySelectorAll('[data-di-section],section'));if(sections.length>=6){var sigs=sections.map(function(s){var c=s.firstElementChild;var g=c?getComputedStyle(c):null;return g?(g.display+g.gridTemplateColumns.split(' ').length+getComputedStyle(s).textAlign):''});var uniq=sigs.filter(function(v,i,a){return a.indexOf(v)===i}).length;if(uniq<=2)add('moderate','monotonous-rhythm','Sections repeat the same layout pattern. Vary macrostructure (bento, split, full-bleed band, list).')}
 var anims=document.getAnimations?document.getAnimations().filter(function(a){var t=a.effect&&a.effect.getTiming&&a.effect.getTiming();return t&&t.iterations===Infinity}).length:0;if(anims>0&&!document.querySelector('[aria-label*=ause i],[aria-label*=Pause],[data-di-pause]'))add('minor','pause-control','Looping animation without a pause control (WCAG 2.2.2).');
 var errs=window.__diErrors||[];if(errs.length)add('serious','js-error','The page script throws "'+String(errs[0]).slice(0,140)+'". Fix it so every interaction works (check each element exists before using it).');
 layout(add);
 space(add);
 sides(add);
 glance(add);
 var w2={serious:14,moderate:7,minor:3};var score=Math.max(0,100-issues.reduce(function(s,i){return s+w2[i.sev]},0));
 post({type:'audit',score:score,issues:issues,checked:checked,height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth});
}
// Portrait fixed canvases (a post, poster, story or carousel slide; not landscape decks or sheets): a tall band with nothing in it reads as unfinished. Content is
// text, images, SVG, video and pictures in backgrounds; full-bleed backgrounds don't count. Margins up to 6% are fine.
function space(add){
 var slides=[].slice.call(document.querySelectorAll('.di-slide'));
 var de=document.documentElement;
 var frames=slides.length?slides.map(function(el){return el.getBoundingClientRect()}):(de.scrollHeight<=innerHeight+4&&innerHeight>=600?[{left:0,top:0,width:innerWidth,height:innerHeight,right:innerWidth,bottom:innerHeight}]:[]);
 if(!frames.length)return;
 var items=[].slice.call(document.body.querySelectorAll('*')).filter(function(el){if(!visible(el)||el.closest('[data-di-ui]'))return false;var t=el.tagName;if(/^(IMG|SVG|svg|VIDEO|CANVAS|PICTURE)$/.test(t))return true;if([].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1}))return true;var bi=getComputedStyle(el).backgroundImage;return bi&&bi.indexOf('url(')>=0}).map(function(el){return el.getBoundingClientRect()});
 var worst=0,where='',n=0;
 frames.forEach(function(f,i){
  var H=f.height;if(H<300||H<f.width*1.1)return;
  var iv=items.filter(function(r){var ov=Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top);return ov>4&&r.right>f.left&&r.left<f.right&&!(r.width*r.height>f.width*H*0.6)}).map(function(r){return [Math.max(r.top,f.top)-f.top,Math.min(r.bottom,f.bottom)-f.top]}).sort(function(a,b){return a[0]-b[0]});
  if(!iv.length)return;
  var gap=0,at=0,end=0,from=0;
  iv.forEach(function(v){var g=v[0]-end-(end===0?H*0.06:0);if(g>gap){gap=g;at=end;from=v[0]}end=Math.max(end,v[1])});
  var tail=H-end-H*0.06;if(tail>gap){gap=tail;at=end;from=H}
  var share=gap/H;if(share>0.2){n++;if(share>worst){worst=share;where=(slides.length?'slide '+(i+1)+': ':'')+'from '+Math.round(at/H*100)+'% to '+Math.round(from/H*100)+'% of the height'}}
 });
 if(n)add(worst>0.22?'serious':'moderate','empty-space','A band of '+Math.round(worst*100)+'% of the canvas has nothing in it ('+where+(n>1?', and '+(n-1)+' more':'')+'). Recompose to use the whole canvas: scale the headline or the visual up, move the visual into the empty band, or spread the layout top to bottom. Do not add facts the brief does not give.');
}
// Wide frames (a slide, thumbnail, link preview, banner, or a page's first screen): a column of the frame with nothing
// in it reads as unfinished, the critic's most common complaint ("the right half is empty"). Content here also counts
// cards and drawn shapes (a box with a fill), since they hold the space. A full-bleed picture fills the frame, so a
// frame with one is skipped. Centred layouts with even side margins pass: only a one-sided gap over 32% counts.
function sides(add){
 var slides=[].slice.call(document.querySelectorAll('.di-slide'));
 var de=document.documentElement,W=innerWidth,H=innerHeight;
 var fixed=de.scrollHeight<=H+4;
 var frames=slides.length?slides.map(function(el){return el.getBoundingClientRect()}):(W>=900?[{left:0,top:0,width:W,height:fixed?H:Math.min(H,de.scrollHeight),right:W,bottom:fixed?H:Math.min(H,de.scrollHeight)}]:[]);
 if(!frames.length)return;
 var all=[].slice.call(document.body.querySelectorAll('*')).filter(function(el){return visible(el)&&!el.closest('[data-di-ui]')});
 var items=all.map(function(el){var t=el.tagName,cs=getComputedStyle(el),r=el.getBoundingClientRect(),k=0;
  if(/^(IMG|SVG|svg|VIDEO|CANVAS|PICTURE|IFRAME)$/.test(t))k=2;
  else if((cs.backgroundImage||'').indexOf('url(')>=0)k=2;
  else if([].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1}))k=1;
  else if(((cs.backgroundImage||'')!=='none'||!/rgba\\(0, 0, 0, 0\\)|transparent/.test(cs.backgroundColor))&&r.width>24&&r.height>24)k=3;
  return k?{r:r,k:k}:null}).filter(Boolean);
 var worst=0,where='',n=0;
 frames.forEach(function(f,i){
  if(f.width<600||f.width<f.height*1.1)return;
  var area=f.width*f.height;
  var inside=items.filter(function(x){var r=x.r;return Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top)>4&&Math.min(r.right,f.right)-Math.max(r.left,f.left)>4});
  // A picture or a filled box over most of the frame fills it.
  if(inside.some(function(x){var r=x.r;var ov=(Math.min(r.right,f.right)-Math.max(r.left,f.left))*(Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top));return x.k===2&&ov>area*0.45}))return;
  // Per 1% column, how much of the frame's height holds something. A logo, a nav row or a page number covers too
  // little height to fill a column, so they don't hide an empty half.
  var cols=[];for(var c=0;c<100;c++)cols.push([]);
  inside.forEach(function(x){var r=x.r;if(r.width*r.height>=area*0.6)return;var a=Math.max(0,Math.floor((r.left-f.left)/f.width*100)),b=Math.min(99,Math.floor((r.right-f.left-1)/f.width*100)),t=Math.max(r.top,f.top),u=Math.min(r.bottom,f.bottom);for(var j=a;j<=b;j++)cols[j].push([t,u])});
  var full=cols.map(function(s){s.sort(function(p,q){return p[0]-q[0]});var tot=0,e=-1e9;s.forEach(function(p){var a=Math.max(p[0],e);if(p[1]>a)tot+=p[1]-a;e=Math.max(e,p[1])});return tot/f.height>0.1});
  if(!full.some(Boolean))return;
  var gap=0,at=0,to=0,run=0;
  for(var j=6;j<=94;j++){if(!full[j]){run++;if(run>gap){gap=run;to=j+1;at=to-run}}else run=0}
  var share=gap/100;
  if(share>0.32){n++;if(share>worst){worst=share;where=(slides.length?'slide '+(i+1)+': ':fixed?'':'first screen: ')+'from '+(at===6?0:at)+'% to '+(to===95?100:to)+'% of the width'}}
 });
 if(n)add(worst>0.38?'serious':'moderate','empty-space','A column of '+Math.round(worst*100)+'% of the '+(slides.length?'slide':fixed?'canvas':'first screen')+' has nothing in it ('+where+(n>1?', and '+(n-1)+' more':'')+'). Fill it with the visual the design is about (a product screen, a photo, a drawn illustration or a large typographic element), or widen and rebalance the layout. Do not add facts the brief does not give.');
}
// Web fonts for screenshots: html-to-image can't read Google Fonts' cross-origin stylesheet, so without this every
// capture (and the critic that judges it) falls back to a default font. Fetch the CSS (CORS-open), keep the latin
// faces, inline each font file as a data URL once, and hand the result to html-to-image.
var fontCssP=null;
function fontCss(){
 if(fontCssP)return fontCssP;
 var hrefs=[].map.call(document.querySelectorAll('link[rel="stylesheet"][href*="fonts.googleapis.com"]'),function(l){return l.href});
 [].forEach.call(document.querySelectorAll('style'),function(st){var re=/@import\\s+url\\(["']?(https:\\/\\/fonts\\.googleapis\\.com[^"')]+)/g,mm;while((mm=re.exec(st.textContent||'')))hrefs.push(mm[1])});
 var toData=function(u){return fetch(u).then(function(r){return r.blob()}).then(function(b){return new Promise(function(res){var fr=new FileReader();fr.onload=function(){res(fr.result)};fr.onerror=function(){res(u)};fr.readAsDataURL(b)})}).catch(function(){return u})};
 fontCssP=Promise.all(hrefs.slice(0,4).map(function(h){return fetch(h).then(function(r){return r.ok?r.text():''}).catch(function(){return ''})})).then(function(css){
  var faces=[];css.forEach(function(c){var parts=c.split(/(?=\\/\\* [\\w-]+ \\*\\/)/);parts.forEach(function(p){var sub=/^\\/\\* ([\\w-]+) \\*\\//.exec(p);if(!sub||sub[1]==='latin')faces.push(p)})});
  var all=faces.join('\\n');var urls=[];var re=/url\\((https:\\/\\/fonts\\.gstatic\\.com[^)]+)\\)/g,mm;while((mm=re.exec(all)))if(urls.indexOf(mm[1])<0)urls.push(mm[1]);
  return Promise.all(urls.slice(0,24).map(toData)).then(function(d){urls.slice(0,24).forEach(function(u,i){all=all.split(u).join(d[i])});return all});
 }).catch(function(){return ''});
 return fontCssP;
}
function capture(m){
 // For the critic: wait (up to m.waitImages ms) until the photos in the captured area have arrived, so it never
 // judges an empty frame; report how many are still loading so it can be told to look past them.
 var waiting=0;
 function settle(cb){if(!m.waitImages)return cb();var t0=Date.now(),lim=m.maxHeight||1e9;(function poll(){waiting=[].slice.call(document.querySelectorAll('img[data-di-src]')).filter(function(im){var r=im.getBoundingClientRect();return r.top+scrollY<lim&&r.width>8&&r.height>8&&getComputedStyle(im).display!=='none'&&!(im.src&&im.complete&&im.naturalWidth>0)}).length;if(!waiting||Date.now()-t0>m.waitImages)cb();else setTimeout(poll,500)})()}
 function go(){settle(function(){fontCss().then(function(fc){shoot(fc||undefined)})})}
 function shoot(fc){var H=window.htmlToImage;var target=m.selector?document.querySelectorAll(m.selector)[m.index||0]:document.documentElement;if(!target){post({type:'capture',id:m.id,error:'Nothing to capture'});return}
  var r=target.getBoundingClientRect();var opts={pixelRatio:m.scale||2,cacheBust:true,fontEmbedCSS:fc,imagePlaceholder:'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',width:Math.ceil(target===document.documentElement?document.documentElement.scrollWidth:r.width),height:Math.ceil(target===document.documentElement?document.documentElement.scrollHeight:r.height),backgroundColor:getComputedStyle(document.body).backgroundColor,filter:function(n){return !(n.tagName==='SCRIPT'||(n.hasAttribute&&n.hasAttribute('data-di-ui')))}};
  if(target===document.documentElement){opts.style={transform:'none'}}
  if(m.maxHeight&&opts.height>m.maxHeight){opts.height=m.maxHeight}
  var f=m.format==='jpeg'?H.toJpeg:H.toPng;if(m.format==='jpeg')opts.quality=m.quality||0.92;
  document.documentElement.classList.add('di-capturing');
  f(target===document.documentElement?document.body:target,target===document.documentElement?Object.assign(opts,{width:opts.width,height:opts.height}):opts).then(function(url){document.documentElement.classList.remove('di-capturing');post({type:'capture',id:m.id,url:url,width:opts.width,height:opts.height,pendingImages:waiting})}).catch(function(e){document.documentElement.classList.remove('di-capturing');var t=e&&e.target;post({type:'capture',id:m.id,error:e&&e.message?String(e.message):e&&e.type?e.type+' on '+(t&&t.tagName||'page')+(t&&t.src?' '+String(t.src).slice(0,80):''):String(e)})})}
 if(window.htmlToImage){go()}else{var s=document.createElement('script');s.src=ORIGIN+'/vendor/html-to-image.js';s.onload=go;s.onerror=function(){post({type:'capture',id:m.id,error:'Could not load the capture library'})};document.head.appendChild(s)}
}
function layers(m){
 function go(){window.DILayers.extract({selector:m.selector,index:m.index,origin:ORIGIN}).then(function(d){post({type:'layers',id:m.id,title:d.title,pages:d.pages})}).catch(function(e){post({type:'layers',id:m.id,error:String(e&&e.message||e)})})}
 if(window.DILayers){go()}else{var s=document.createElement('script');s.src=ORIGIN+'/vendor/di-layers.js';s.onload=go;s.onerror=function(){post({type:'layers',id:m.id,error:'Could not load the layer reader'})};document.head.appendChild(s)}
}
// Motion: the critic, frames for a video, and letting go afterwards. di-motion.js holds the animations still.
function need(name,src,cb,fail){if(window[name])return cb();var s=document.createElement('script');s.src=ORIGIN+src;s.onload=cb;s.onerror=fail;document.head.appendChild(s)}
function withMotion(m,cb,type){need('DIMotion','/vendor/di-motion.js',function(){if(m.frame)window.__diFrame=m.frame;cb()},function(){post({type:type,id:m.id,error:'Could not load the motion reader'})})}
function motion(m){withMotion(m,function(){try{var r=window.DIMotion.scan();post(Object.assign({type:'motion',id:m.id},r))}catch(e){post({type:'motion',id:m.id,error:String(e&&e.message||e)})}},'motion')}
function motionFrame(m){withMotion(m,function(){need('htmlToImage','/vendor/html-to-image.js',function(){fontCss().then(function(fc){return window.DIMotion.canvas(m.t,{width:m.width,height:m.height,fontCss:fc||undefined})}).then(function(c){return createImageBitmap(c)}).then(function(b){parent.postMessage({__di:1,type:'motion-frame',id:m.id,bitmap:b},'*',[b])}).catch(function(e){post({type:'motion-frame',id:m.id,error:String(e&&e.message||e)})})},function(){post({type:'motion-frame',id:m.id,error:'Could not load the capture library'})})},'motion-frame')}
function motionInfo(m){withMotion(m,function(){var D=window.DIMotion;D.grab();post({type:'motion-info',id:m.id,span:D.span(),frame:D.frame(),count:D.grab().length})},'motion-info')}
var editing=false,timer=0;
var picking=false,picked=null,box=null,hoverEl=null;
var BLOCK=/^(SECTION|HEADER|FOOTER|NAV|ARTICLE|ASIDE|MAIN|FIGURE|UL|OL|LI|H1|H2|H3|H4|H5|H6|P|BLOCKQUOTE|IMG|SVG|PICTURE|VIDEO|BUTTON|A|FORM|TABLE|DIV|DL)$/;
function choose(el){while(el&&el!==document.body&&el.parentElement&&(el.closest('[data-di-ui]')||!BLOCK.test(el.tagName.toUpperCase())||(getComputedStyle(el).display==='inline'&&!/^(IMG|A|BUTTON|SVG)$/i.test(el.tagName)))){el=el.parentElement}if(el&&el.tagName.toLowerCase()==='svg'&&el.parentElement&&el.parentElement.closest('svg'))el=el.parentElement.closest('svg');return el}
function pathOf(el){var p=[];for(var n=el;n&&n!==document.body;n=n.parentElement){var par=n.parentElement;if(!par)return null;p.unshift([].indexOf.call(par.children,n))}return p}
function frame(el,cls){if(!box){box=document.createElement('div');box.setAttribute('data-di-ui','');box.style.cssText='position:absolute;pointer-events:none;z-index:2147483646;border-radius:4px;transition:all .12s ease';document.documentElement.appendChild(box)}if(!el){box.style.display='none';return}var r=el.getBoundingClientRect();box.style.display='block';box.style.left=(r.left+scrollX-3)+'px';box.style.top=(r.top+scrollY-3)+'px';box.style.width=(r.width+6)+'px';box.style.height=(r.height+6)+'px';box.style.outline=cls==='on'?'2px solid #5a5cff':'1.5px dashed rgba(90,92,255,.8)';box.style.background=cls==='on'?'rgba(90,92,255,.08)':'transparent'}
function outline(){var t=[];[].forEach.call(document.querySelectorAll('h1,h2,h3'),function(h){var s=(h.textContent||'').trim().replace(/\\s+/g,' ');if(s&&t.length<14)t.push(h.tagName.toLowerCase()+': '+s.slice(0,70))});return t.join(' | ')}
function cleanHtml(el){var c=el.cloneNode(true);[].forEach.call([c].concat([].slice.call(c.querySelectorAll('*'))),function(n){n.removeAttribute('contenteditable');n.removeAttribute('data-di-target')});return c.outerHTML}
function report(el){picked=el;frame(el,'on');var img=el.tagName==='IMG'?el:null;if(!img){var imgs=el.querySelectorAll('img');if(imgs.length===1&&el.getBoundingClientRect().height<imgs[0].getBoundingClientRect().height*1.6)img=imgs[0]}
 el.setAttribute('data-di-target','1');var doc=serialize();el.removeAttribute('data-di-target');
 var t=(el.innerText||el.getAttribute('alt')||'').trim().replace(/\\s+/g,' ');
 post({type:'picked',path:pathOf(el),tag:el.tagName.toLowerCase(),text:t.slice(0,120),html:cleanHtml(el),doc:doc,outline:outline(),size:cleanHtml(el).length,canWiden:!!(el.parentElement&&el.parentElement!==document.body&&el.parentElement!==document.documentElement),img:img?{photo:img.getAttribute('data-di-photo')||'',src:img.getAttribute('data-di-src')||'',path:pathOf(img),w:img.naturalWidth||img.width,h:img.naturalHeight||img.height}:null})}
function pick(on){picking=on;document.documentElement.classList.toggle('di-picking',on);if(!on){picked=null;hoverEl=null;frame(null)}}
document.addEventListener('mouseover',function(e){if(!picking||picked)return;var el=choose(e.target);if(el&&el!==hoverEl){hoverEl=el;frame(el,'hover')}},true);
document.addEventListener('click',function(e){if(!picking)return;e.preventDefault();e.stopPropagation();var el=choose(e.target);if(el&&el!==document.body)report(el)},true);
addEventListener('scroll',function(){if(picking)frame(picked||hoverEl,picked?'on':'hover')},{passive:true});
function serialize(){var clone=document.documentElement.cloneNode(true);[].forEach.call(clone.querySelectorAll('[data-di-bridge],[data-di-ui]'),function(n){n.remove()});[].forEach.call(clone.querySelectorAll('[contenteditable]'),function(n){n.removeAttribute('contenteditable')});clone.classList.remove('di-editing');return '<!DOCTYPE html>\\n'+clone.outerHTML}
function edit(on){editing=on;document.documentElement.classList.toggle('di-editing',on);[].forEach.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,a,button,span,small,strong,em,td,th,label,blockquote,figcaption,dt,dd'),function(el){if(on){if([].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()}))el.setAttribute('contenteditable','true')}else el.removeAttribute('contenteditable')})}
document.addEventListener('input',function(){if(!editing)return;clearTimeout(timer);timer=setTimeout(function(){post({type:'edited',html:serialize()})},500)},true);
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a&&!editing){var h=a.getAttribute('href')||'';if(h[0]==='#'){return}e.preventDefault()}if(editing&&a){e.preventDefault()}},true);
var st=document.createElement('style');st.setAttribute('data-di-ui','');st.textContent='.di-editing [contenteditable]:hover{outline:1px dashed rgba(127,127,127,.6);outline-offset:2px}.di-editing [contenteditable]:focus{outline:2px solid #5a5cff;outline-offset:2px}.di-picking,.di-picking *{cursor:crosshair!important}';document.head.appendChild(st);
addEventListener('message',function(e){var m=e.data;if(!m||!m.__di)return;if(m.type==='audit')audit();if(m.type==='a11yfix')a11yfix(m);if(m.type==='motion')motion(m);if(m.type==='motion-info')motionInfo(m);if(m.type==='motion-frame')motionFrame(m);if(m.type==='motion-end'&&window.DIMotion){window.DIMotion.release();post({type:'motion-end',id:m.id})}if(m.type==='capture')capture(m);if(m.type==='layers')layers(m);if(m.type==='edit')edit(!!m.on);if(m.type==='pick'){pick(!!m.on)}if(m.type==='pick-up'&&picked&&picked.parentElement&&picked.parentElement!==document.body){report(choose(picked.parentElement)||picked.parentElement)}if(m.type==='pick-clear'){picked=null;frame(null)}});
function ready(){post({type:'ready',height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth})}
if(document.readyState==='complete'){setTimeout(ready,50)}else{addEventListener('load',function(){(document.fonts&&document.fonts.ready||Promise.resolve()).then(function(){setTimeout(ready,250)})})}
})();</script>`;
}

/** The document the preview iframe shows: the design plus the bridge, just before </body>. */
export function withBridge(html: string, origin: string): string {
  const b = bridgeScript(origin);
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${b}</body>`) : html + b;
}
