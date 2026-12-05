/**
 * The preview runs generated HTML in a sandboxed iframe WITHOUT same-origin access, so nothing a model writes
 * can read the user's keys. The parent talks to it only through this bridge (postMessage):
 *   audit   → DI's in-browser quality checks (contrast, slop tells, structure, overflow)
 *   capture → PNG/JPEG data URL of the page or of one slide (html-to-image, loaded from our origin)
 *   layers  → a layer tree (frames, text, vectors) for Figma and SVG export
 *   edit    → toggles inline text editing; edits are posted back as the updated document
 */
export function bridgeScript(origin: string): string {
  return `<script data-di-bridge>(function(){
var ORIGIN=${JSON.stringify(origin)};
function post(m){parent.postMessage(Object.assign({__di:1},m),'*')}
function rgb(s){var m=s&&s.match(/rgba?\\(([^)]+)\\)/);if(!m){return null}var p=m[1].split(/[ ,\\/]+/).filter(Boolean).map(Number);return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
function cssColor(s){var c=document.createElement('canvas').getContext('2d');c.fillStyle='#000';c.fillStyle=s;var v=c.fillStyle;if(v[0]==='#'){return{r:parseInt(v.slice(1,3),16),g:parseInt(v.slice(3,5),16),b:parseInt(v.slice(5,7),16),a:1}}return rgb(v)}
function lum(c){function f(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)}return 0.2126*f(c.r)+0.7152*f(c.g)+0.0722*f(c.b)}
function ratio(a,b){var x=lum(a),y=lum(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05)}
function mix(top,bot){var a=top.a;return{r:top.r*a+bot.r*(1-a),g:top.g*a+bot.g*(1-a),b:top.b*a+bot.b*(1-a),a:1}}
function bgOf(el){var stack=[];var hasImage=false;for(var n=el;n&&n.nodeType===1;n=n.parentElement){var cs=getComputedStyle(n);if(cs.backgroundImage&&cs.backgroundImage!=='none'){hasImage=true}var c=cssColor(cs.backgroundColor);if(c&&c.a>0){stack.push(c);if(c.a>=1){break}}}var base={r:255,g:255,b:255,a:1};for(var i=stack.length-1;i>=0;i--){base=mix(stack[i],base)}return{c:base,img:hasImage&&stack.length===0}}
function visible(el){var r=el.getBoundingClientRect();var cs=getComputedStyle(el);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&Number(cs.opacity)>0.05}
function audit(){
 var issues=[];var add=function(sev,rule,msg){issues.push({sev:sev,rule:rule,msg:msg})};
 var texts=[].slice.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,a,button,li,span,label,td,th,small,strong,em,figcaption,blockquote,dt,dd'));
 var low=0,checked=0,worst=21,worstText='';
 texts.forEach(function(el){if(!visible(el))return;var own=[].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim().length>1});if(!own)return;var cs=getComputedStyle(el);var fg=cssColor(cs.color);if(!fg)return;var bg=bgOf(el);if(bg.img)return;checked++;var r=ratio(mix(fg,bg.c),bg.c);var size=parseFloat(cs.fontSize);var large=size>=24||(size>=18.66&&Number(cs.fontWeight)>=700);var need=large?3:4.5;if(r<need){low++;if(r<worst){worst=r;worstText=el.textContent.trim().slice(0,40)}}});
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
 var imgs=[].slice.call(document.querySelectorAll('img'));var noAlt=imgs.filter(function(i){return !i.hasAttribute('alt')}).length;if(noAlt)add('moderate','img-alt',noAlt+' image(s) without alt text.');
 var broken=imgs.filter(function(i){return i.complete&&i.naturalWidth===0&&i.getAttribute('src')}).length;if(broken)add('serious','broken-images',broken+' image(s) failed to load. Build visuals with HTML/CSS/SVG instead of external images.');
 var btns=[].slice.call(document.querySelectorAll('button,a[href],[role=button]'));var unnamed=btns.filter(function(b){return !(b.textContent.trim()||b.getAttribute('aria-label')||b.getAttribute('title'))}).length;if(unnamed)add('moderate','unnamed-controls',unnamed+' button(s)/link(s) without an accessible name. Add text or aria-label.');
 var small=btns.filter(function(b){if(!visible(b))return false;var r=b.getBoundingClientRect();return r.height<24||r.width<24}).length;if(small>2)add('minor','target-size',small+' controls smaller than 24px. Make targets at least 24px (44px on touch).');
 var w=document.documentElement.clientWidth;if(document.documentElement.scrollWidth>w+2)add('serious','overflow','Horizontal overflow at '+w+'px wide. Fix elements wider than the viewport.');
 var sections=[].slice.call(document.querySelectorAll('[data-di-section],section'));if(sections.length>=6){var sigs=sections.map(function(s){var c=s.firstElementChild;var g=c?getComputedStyle(c):null;return g?(g.display+g.gridTemplateColumns.split(' ').length+getComputedStyle(s).textAlign):''});var uniq=sigs.filter(function(v,i,a){return a.indexOf(v)===i}).length;if(uniq<=2)add('moderate','monotonous-rhythm','Sections repeat the same layout pattern. Vary macrostructure (bento, split, full-bleed band, list).')}
 var anims=document.getAnimations?document.getAnimations().filter(function(a){var t=a.effect&&a.effect.getTiming&&a.effect.getTiming();return t&&t.iterations===Infinity}).length:0;if(anims>0&&!document.querySelector('[aria-label*=ause i],[aria-label*=Pause],[data-di-pause]'))add('minor','pause-control','Looping animation without a pause control (WCAG 2.2.2).');
 var w2={serious:14,moderate:7,minor:3};var score=Math.max(0,100-issues.reduce(function(s,i){return s+w2[i.sev]},0));
 post({type:'audit',score:score,issues:issues,checked:checked,height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth});
}
function capture(m){
 function go(){var H=window.htmlToImage;var target=m.selector?document.querySelectorAll(m.selector)[m.index||0]:document.documentElement;if(!target){post({type:'capture',id:m.id,error:'Nothing to capture'});return}
  var r=target.getBoundingClientRect();var opts={pixelRatio:m.scale||2,cacheBust:true,width:Math.ceil(target===document.documentElement?document.documentElement.scrollWidth:r.width),height:Math.ceil(target===document.documentElement?document.documentElement.scrollHeight:r.height),backgroundColor:getComputedStyle(document.body).backgroundColor,filter:function(n){return !(n.tagName==='SCRIPT'||(n.hasAttribute&&n.hasAttribute('data-di-ui')))}};
  if(target===document.documentElement){opts.style={transform:'none'}}
  if(m.maxHeight&&opts.height>m.maxHeight){opts.height=m.maxHeight}
  var f=m.format==='jpeg'?H.toJpeg:H.toPng;if(m.format==='jpeg')opts.quality=m.quality||0.92;
  document.documentElement.classList.add('di-capturing');
  f(target===document.documentElement?document.body:target,target===document.documentElement?Object.assign(opts,{width:opts.width,height:opts.height}):opts).then(function(url){document.documentElement.classList.remove('di-capturing');post({type:'capture',id:m.id,url:url,width:opts.width,height:opts.height})}).catch(function(e){document.documentElement.classList.remove('di-capturing');post({type:'capture',id:m.id,error:String(e&&e.message||e)})})}
 if(window.htmlToImage){go()}else{var s=document.createElement('script');s.src=ORIGIN+'/vendor/html-to-image.js';s.onload=go;s.onerror=function(){post({type:'capture',id:m.id,error:'Could not load the capture library'})};document.head.appendChild(s)}
}
function layers(m){
 var root=m.selector?document.querySelectorAll(m.selector)[m.index||0]:document.body;var origin=root.getBoundingClientRect();var sx=window.scrollX,sy=window.scrollY;
 function px(v){return Math.round(v*100)/100}
 function walk(el,depth){if(depth>40||!visible(el))return null;var cs=getComputedStyle(el);var r=el.getBoundingClientRect();
  var node={type:'frame',name:(el.getAttribute('data-di-section')||el.getAttribute('aria-label')||el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.split(' ')[0]:'')).slice(0,60),x:px(r.left-origin.left),y:px(r.top-origin.top),w:px(r.width),h:px(r.height),fill:cs.backgroundColor,bgImage:cs.backgroundImage!=='none'?cs.backgroundImage:null,radius:cs.borderTopLeftRadius,stroke:parseFloat(cs.borderTopWidth)>0&&cs.borderTopStyle!=='none'?{w:parseFloat(cs.borderTopWidth),c:cs.borderTopColor}:null,opacity:Number(cs.opacity),shadow:cs.boxShadow!=='none'?cs.boxShadow:null,clip:cs.overflow!=='visible',children:[]};
  if(el.tagName==='svg'){node.type='svg';node.svg=el.outerHTML.replace(/currentColor/g,cs.color);return node}
  if(el.tagName==='IMG'){node.type='image';node.src=el.currentSrc||el.src;return node}
  [].forEach.call(el.childNodes,function(c){
   if(c.nodeType===3){var t=c.textContent.replace(/\\s+/g,' ');if(!t.trim())return;var range=document.createRange();range.selectNodeContents(c);var rects=range.getClientRects();if(!rects.length)return;var b=range.getBoundingClientRect();
    node.children.push({type:'text',text:t.trim(),x:px(b.left-origin.left),y:px(b.top-origin.top),w:px(b.width),h:px(b.height),lines:rects.length,font:cs.fontFamily.split(',')[0].replace(/["']/g,'').trim(),size:parseFloat(cs.fontSize),weight:Number(cs.fontWeight)||400,italic:cs.fontStyle==='italic',lh:cs.lineHeight==='normal'?parseFloat(cs.fontSize)*1.2:parseFloat(cs.lineHeight),ls:cs.letterSpacing==='normal'?0:parseFloat(cs.letterSpacing),color:cs.color,align:cs.textAlign,transform:cs.textTransform})}
   else if(c.nodeType===1&&c.tagName!=='SCRIPT'&&c.tagName!=='STYLE'&&!c.hasAttribute('data-di-ui')){var k=walk(c,depth+1);if(k)node.children.push(k)}});
  return node}
 var tree=walk(root,0);post({type:'layers',id:m.id,tree:tree,width:Math.ceil(root===document.body?document.documentElement.scrollWidth:origin.width),height:Math.ceil(root===document.body?document.documentElement.scrollHeight:origin.height),title:document.title})
}
var editing=false,timer=0;
function serialize(){var clone=document.documentElement.cloneNode(true);[].forEach.call(clone.querySelectorAll('[data-di-bridge],[data-di-ui]'),function(n){n.remove()});[].forEach.call(clone.querySelectorAll('[contenteditable]'),function(n){n.removeAttribute('contenteditable')});clone.classList.remove('di-editing');return '<!DOCTYPE html>\\n'+clone.outerHTML}
function edit(on){editing=on;document.documentElement.classList.toggle('di-editing',on);[].forEach.call(document.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,a,button,span,small,strong,em,td,th,label,blockquote,figcaption,dt,dd'),function(el){if(on){if([].some.call(el.childNodes,function(n){return n.nodeType===3&&n.textContent.trim()}))el.setAttribute('contenteditable','true')}else el.removeAttribute('contenteditable')})}
document.addEventListener('input',function(){if(!editing)return;clearTimeout(timer);timer=setTimeout(function(){post({type:'edited',html:serialize()})},500)},true);
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a&&!editing){var h=a.getAttribute('href')||'';if(h[0]==='#'){return}e.preventDefault()}if(editing&&a){e.preventDefault()}},true);
var st=document.createElement('style');st.setAttribute('data-di-ui','');st.textContent='.di-editing [contenteditable]:hover{outline:1px dashed rgba(127,127,127,.6);outline-offset:2px}.di-editing [contenteditable]:focus{outline:2px solid #ff5a1f;outline-offset:2px}';document.head.appendChild(st);
addEventListener('message',function(e){var m=e.data;if(!m||!m.__di)return;if(m.type==='audit')audit();if(m.type==='capture')capture(m);if(m.type==='layers')layers(m);if(m.type==='edit')edit(!!m.on)});
function ready(){post({type:'ready',height:document.documentElement.scrollHeight,width:document.documentElement.scrollWidth})}
if(document.readyState==='complete'){setTimeout(ready,50)}else{addEventListener('load',function(){(document.fonts&&document.fonts.ready||Promise.resolve()).then(function(){setTimeout(ready,250)})})}
})();</script>`;
}

/** The document the preview iframe shows: the design plus the bridge, just before </body>. */
export function withBridge(html: string, origin: string): string {
  const b = bridgeScript(origin);
  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${b}</body>`) : html + b;
}
