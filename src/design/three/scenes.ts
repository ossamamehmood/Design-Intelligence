/**
 * Three.js 3D scenes for the web — art-directed presets driven by the brand palette.
 *
 * Delivery model (fast + robust):
 *  - three.js is tree-shaken and minified with esbuild into ONE classic script (`window.DI3`),
 *    cached per three version and copied into the deliverable — works offline and from file://.
 *  - The scene script lazy-loads it only when the scene nears the viewport, caps DPR, pauses
 *    off-screen/in background tabs, renders one still frame for prefers-reduced-motion, and
 *    falls back to a CSS gradient if WebGL is unavailable.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

export type SceneId = 'orb' | 'knot' | 'particles' | 'globe' | 'device' | 'shapes';

export const SCENE_PRESETS: Array<{ id: SceneId; name: string; description: string; tags: string[] }> = [
  { id: 'orb', name: 'Iridescent orb', description: 'A softly morphing iridescent sphere with orbiting satellites — luxury, AI, wellness.', tags: ['luxury', 'ai', 'premium', 'calm'] },
  { id: 'knot', name: 'Glass knot', description: 'A refractive glass torus knot over colour light pools — premium tech and product launches.', tags: ['tech', 'premium', 'product', 'creative'] },
  { id: 'particles', name: 'Particle field', description: 'Thousands of GPU particles breathing on a sphere — data, AI, developer tools.', tags: ['data', 'ai', 'developer', 'dark'] },
  { id: 'globe', name: 'Network globe', description: 'Dotted globe with animated travel arcs — logistics, travel, global networks, fintech.', tags: ['logistics', 'travel', 'global', 'fintech'] },
  { id: 'device', name: 'Device mockup', description: 'A floating phone with a brand-styled live UI screen — apps and SaaS.', tags: ['app', 'saas', 'product', 'fintech'] },
  { id: 'shapes', name: 'Clay shapes', description: 'Playful floating primitives in brand colours — consumer, kids, creative, retro.', tags: ['playful', 'consumer', 'creative', 'bold'] },
];

export const THREE_VERSION = '0.187.0';

const ENTRY = `export { Scene, PerspectiveCamera, WebGLRenderer, Mesh, Group, Color, Vector2, Vector3, MathUtils, IcosahedronGeometry, TorusKnotGeometry, SphereGeometry, PlaneGeometry, TorusGeometry, CylinderGeometry, BufferGeometry, Float32BufferAttribute, MeshPhysicalMaterial, MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, PointsMaterial, LineBasicMaterial, Points, Line, QuadraticBezierCurve3, PMREMGenerator, DirectionalLight, AmbientLight, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping, AdditiveBlending, NormalBlending } from 'three';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
`;

/** Builds (once) and returns the path of the minified three.js bundle exposing `window.DI3`. */
export async function ensureThreeBundle(rootDir: string): Promise<string> {
  const cacheDir = path.join(rootDir, '.cache', 'vendor');
  const out = path.join(cacheDir, `three-di-${THREE_VERSION}.min.js`);
  if (fs.existsSync(out)) return out;
  fs.mkdirSync(cacheDir, { recursive: true });
  // Resolve three from DI's own install (not the caller's data root), so any runtime/data folder works.
  const require = createRequire(import.meta.url);
  // three's "exports" map hides package.json, so walk up from the resolved entry point.
  let threeDir = path.dirname(require.resolve('three'));
  while (!fs.existsSync(path.join(threeDir, 'package.json')) && path.dirname(threeDir) !== threeDir) threeDir = path.dirname(threeDir);
  const pkgVersion = (JSON.parse(fs.readFileSync(path.join(threeDir, 'package.json'), 'utf8')) as { version: string }).version;
  const entry = path.join(cacheDir, 'three-entry.js');
  fs.writeFileSync(entry, ENTRY);
  const esbuild = await import('esbuild');
  await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'DI3',
    target: 'es2020',
    outfile: out,
    nodePaths: [path.dirname(threeDir)],
    legalComments: 'none',
    banner: { js: `/* three.js ${pkgVersion} (tree-shaken for DESIGN INTELLIGENCE) — MIT License — Copyright © 2010-2026 three.js authors — https://github.com/mrdoob/three.js/blob/dev/LICENSE */` },
    logLevel: 'silent',
  });
  fs.rmSync(entry, { force: true });
  return out;
}

export interface ScenePalette {
  accent: string;
  secondary: string;
  light: string; // brand-200-ish
  deep: string; // brand-700/800-ish
  ink: string; // text colour on the scene background
  base: string; // scene background (also CSS fallback)
  dark: boolean;
}

export interface SceneUi {
  brand: string;
  kpiLabel: string;
  kpiValue: string;
  rows: string[];
}

/** CSS for scene hosts: gradient fallback, fade-in on first frame. */
export const SCENE_CSS = `.scene3d{position:relative;overflow:hidden;isolation:isolate}
.scene3d .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.scene3d canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 900ms cubic-bezier(.16,1,.3,1)}
.scene3d.scene-ready canvas{opacity:1}
.scene3d.scene-failed canvas{display:none}
@media (prefers-reduced-motion:reduce){.scene3d canvas{transition:none}}`;

export function sceneMarkup(opts: { vendorSrc: string; label: string; className?: string; style?: string }): string {
  return `<div class="scene3d ${opts.className ?? ''}" data-scene3d data-vendor="${opts.vendorSrc}" aria-hidden="true"${opts.style ? ` style="${opts.style}"` : ''}><canvas></canvas><span class="sr-only">${opts.label}</span></div>`;
}

/** Classic script that builds one scene into every [data-scene3d] host on the page. */
export function sceneScriptJs(preset: SceneId, pal: ScenePalette, ui?: SceneUi): string {
  const cfg = JSON.stringify({ preset, pal, ui: ui ?? null });
  return `/* DESIGN INTELLIGENCE 3D scene: ${preset} */
(function(){
  var CFG=${cfg};
  var hosts=document.querySelectorAll('[data-scene3d]');if(!hosts.length)return;
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia&&matchMedia('(pointer: fine)').matches;
  var P=window.__diPending=window.__diPending||new Set();
  function fail(h){h.classList.add('scene-failed');P.delete(h)}
  function loadVendor(src,cb){if(window.DI3)return cb();var ex=document.querySelector('script[data-di3]');if(ex){ex.addEventListener('load',cb);return}var s=document.createElement('script');s.src=src;s.async=true;s.setAttribute('data-di3','');s.onload=cb;s.onerror=function(){Array.prototype.forEach.call(hosts,fail)};document.head.appendChild(s)}
  function srgb(h){h=h.replace('#','');return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]}
  function fib(n,r){var out=new Float32Array(n*3),g=Math.PI*(3-Math.sqrt(5));for(var i=0;i<n;i++){var y=1-(i/(n-1))*2,rad=Math.sqrt(1-y*y),th=g*i;out[i*3]=Math.cos(th)*rad*r;out[i*3+1]=y*r;out[i*3+2]=Math.sin(th)*rad*r}return out}
  var PRESETS={
    orb:function(T,scene,cam,p){var g=new T.Group();scene.add(g);var seg=innerWidth<700?72:128;var geo=new T.SphereGeometry(1.2,seg,Math.round(seg*.66));var base=geo.attributes.position.array.slice();
      var mat=new T.MeshPhysicalMaterial({color:p.accent,roughness:.12,metalness:.3,clearcoat:1,clearcoatRoughness:.06,iridescence:1,iridescenceIOR:1.5,iridescenceThicknessRange:[120,640],sheen:.6,sheenColor:new T.Color(p.secondary)});
      var orb=new T.Mesh(geo,mat);g.add(orb);var sats=[];for(var i=0;i<5;i++){var s=new T.Mesh(new T.SphereGeometry(.09+i*.025,32,32),new T.MeshPhysicalMaterial({color:i%2?p.secondary:p.light,roughness:.25,clearcoat:.7}));g.add(s);sats.push(s)}
      var k=new T.DirectionalLight(0xffffff,2.2);k.position.set(3,4,5);scene.add(k);var rim=new T.DirectionalLight(p.secondary,2.4);rim.position.set(-4,-2,-3);scene.add(rim);scene.add(new T.AmbientLight(0xffffff,.25));
      var pos=geo.attributes.position;return{update:function(t,ptr){g.rotation.y=t*.12+ptr.x*.35;g.rotation.x=ptr.y*.2;orb.position.y=Math.sin(t*.7)*.05;
        if(!reduce){for(var j=0;j<pos.count;j++){var x=base[j*3],y=base[j*3+1],z=base[j*3+2];var d=1+.07*Math.sin(x*2.6+t*.9)*Math.sin(y*2.9+t*.7)*Math.sin(z*2.3+t*1.1);pos.setXYZ(j,x*d,y*d,z*d)}pos.needsUpdate=true;geo.computeVertexNormals()}
        for(var i2=0;i2<sats.length;i2++){var a=t*.35+i2*1.257,r=1.75+i2*.14;sats[i2].position.set(Math.cos(a)*r,Math.sin(a*1.3)*.45,Math.sin(a)*r)}}}},
    knot:function(T,scene,cam,p){var knot=new T.Mesh(new T.TorusKnotGeometry(.85,.3,240,36),new T.MeshPhysicalMaterial({color:p.light,transmission:1,thickness:1.1,roughness:.1,ior:1.45,clearcoat:1,attenuationColor:new T.Color(p.accent),attenuationDistance:1.4}));scene.add(knot);
      var blobs=[];[[p.accent,-1.4,.6,-2.2,1.1],[p.secondary,1.5,-.5,-2.6,1.2],[p.deep,.2,1.2,-3.2,.9]].forEach(function(b){var m=new T.Mesh(new T.SphereGeometry(b[4],48,48),new T.MeshStandardMaterial({color:b[0],roughness:.5,emissive:b[0],emissiveIntensity:.35}));m.position.set(b[1],b[2],b[3]);scene.add(m);blobs.push(m)});
      var k=new T.DirectionalLight(0xffffff,2);k.position.set(2,3,4);scene.add(k);scene.add(new T.AmbientLight(0xffffff,.4));
      return{update:function(t,ptr){knot.rotation.x=t*.18+ptr.y*.3;knot.rotation.y=t*.24+ptr.x*.4;blobs.forEach(function(b,i){b.position.y+=Math.sin(t*.6+i*2)*.0015})}}},
    particles:function(T,scene,cam,p){var n=innerWidth<700?3500:7000;var g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(fib(n,1.6),3));var rnd=new Float32Array(n);for(var i=0;i<n;i++)rnd[i]=Math.random();g.setAttribute('aRand',new T.Float32BufferAttribute(rnd,1));
      var mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:p.dark?T.AdditiveBlending:T.NormalBlending,uniforms:{uTime:{value:0},uSize:{value:p.dark?3.2:3.8},uA:{value:new T.Vector3().fromArray(srgb(p.accent))},uB:{value:new T.Vector3().fromArray(srgb(p.secondary))},uPtr:{value:new T.Vector2()}},
        vertexShader:'uniform float uTime;uniform float uSize;uniform vec2 uPtr;attribute float aRand;varying float vMix;void main(){vec3 q=position;float w=sin(q.y*3.+uTime*.8+aRand*6.2831)*.09+sin(q.x*2.+uTime*.6)*.05;q+=normalize(q)*w;float c=cos(uTime*.08+uPtr.x*.6),s=sin(uTime*.08+uPtr.x*.6);q.xz=mat2(c,-s,s,c)*q.xz;vec4 mv=modelViewMatrix*vec4(q,1.);gl_PointSize=uSize*(.6+aRand)*(6./-mv.z);gl_Position=projectionMatrix*mv;vMix=aRand;}',
        fragmentShader:'uniform vec3 uA;uniform vec3 uB;varying float vMix;void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;gl_FragColor=vec4(mix(uA,uB,vMix),smoothstep(.5,.0,d));}'});
      var pts=new T.Points(g,mat);scene.add(pts);return{update:function(t,ptr){mat.uniforms.uTime.value=t;mat.uniforms.uPtr.value.set(ptr.x,ptr.y);pts.rotation.x=ptr.y*.2}}},
    globe:function(T,scene,cam,p){var grp=new T.Group();scene.add(grp);var R=1.3;
      // Flat brand colours skip tone mapping (ACES would desaturate them). The opaque body is a brand tone, not the
      // page colour, so the globe separates from the background; it also occludes the far side of the arcs and dots.
      grp.add(new T.Mesh(new T.SphereGeometry(R*.985,64,48),new T.MeshBasicMaterial({color:p.dark?p.deep:p.light,toneMapped:false})));
      // Fresnel atmosphere in the accent (additive back faces → a soft rim that never covers the globe).
      // Falloff is 0 at the outer silhouette (view-space normal ⟂ eye) and peaks at the globe's edge: a soft halo, no ring.
      // Colour in RGB, falloff in alpha (normal blending): composites correctly over light AND dark pages on a transparent canvas.
      var ac=srgb(p.dark?p.accent:p.light);scene.add(new T.Mesh(new T.SphereGeometry(R*1.22,64,48),new T.ShaderMaterial({uniforms:{c:{value:new T.Vector3(ac[0],ac[1],ac[2])}},vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;varying vec3 vN;void main(){float i=pow(clamp(-vN.z,0.,1.),1.8);gl_FragColor=vec4(c,clamp(i*'+(p.dark?'1.25':'1.1')+',0.,1.));}',side:1,transparent:true,depthWrite:false,toneMapped:false})));
      var dg=new T.BufferGeometry();dg.setAttribute('position',new T.Float32BufferAttribute(fib(innerWidth<700?1400:2400,R),3));
      grp.add(new T.Points(dg,new T.PointsMaterial({color:p.dark?p.light:p.deep,size:.028,transparent:true,opacity:.85,sizeAttenuation:true,toneMapped:false})));
      var arcCol=p.dark?[p.light,p.accent]:[p.accent,p.secondary],comet=p.dark?p.light:p.accent;
      var pts=dg.attributes.position.array;var arcs=[];for(var i=0;i<10;i++){var a=Math.floor(Math.random()*pts.length/3),b=Math.floor(Math.random()*pts.length/3);var va=new T.Vector3(pts[a*3],pts[a*3+1],pts[a*3+2]),vb=new T.Vector3(pts[b*3],pts[b*3+1],pts[b*3+2]);if(va.distanceTo(vb)<.9){i--;continue}
        var mid=va.clone().add(vb).multiplyScalar(.5);mid.setLength(R+va.distanceTo(vb)*.42);var curve=new T.QuadraticBezierCurve3(va,mid,vb);var lg=new T.BufferGeometry().setFromPoints(curve.getPoints(64));
        grp.add(new T.Line(lg,new T.LineBasicMaterial({color:arcCol[i%2],transparent:true,opacity:.92,toneMapped:false})));var dot=new T.Mesh(new T.SphereGeometry(.036,16,16),new T.MeshBasicMaterial({color:comet,toneMapped:false}));grp.add(dot);arcs.push({c:curve,d:dot,o:Math.random()})}
      grp.rotation.z=.32;return{update:function(t,ptr){grp.rotation.y=t*.09+ptr.x*.3;grp.rotation.x=ptr.y*.15;arcs.forEach(function(a){a.d.position.copy(a.c.getPoint((t*.18+a.o)%1))})}}},
    device:function(T,scene,cam,p,ui){var grp=new T.Group();scene.add(grp);
      var body=new T.Mesh(new T.RoundedBoxGeometry(1.5,3.05,.16,8,.2),new T.MeshPhysicalMaterial({color:p.dark?'#1b1d24':'#22252c',metalness:.55,roughness:.28,clearcoat:1}));grp.add(body);
      var cv=document.createElement('canvas');cv.width=720;cv.height=1460;var x=cv.getContext('2d');var W=720,H=1460;
      x.fillStyle=p.dark?'#0f1117':'#f7f8fb';x.fillRect(0,0,W,H);x.fillStyle=p.dark?'#f1f3f8':'#141720';x.font='600 34px system-ui, sans-serif';x.fillText((ui&&ui.brand)||'',56,120);x.font='400 26px system-ui, sans-serif';x.fillStyle=p.dark?'#9aa1b2':'#5b6272';x.fillText('Today',56,166);
      x.fillStyle=p.accent;var rr=function(X,Y,w,h,r){x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();x.fill()};rr(48,210,624,300,40);
      x.fillStyle='#ffffff';x.font='500 26px system-ui, sans-serif';x.fillText((ui&&ui.kpiLabel)||'',88,280);x.font='700 86px system-ui, sans-serif';x.fillText((ui&&ui.kpiValue)||'',88,390);
      x.strokeStyle='rgba(255,255,255,.85)';x.lineWidth=6;x.beginPath();for(var i=0;i<12;i++){var px=96+i*48,py=470-Math.sin(i*.7)*18-i*4;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
      (ui&&ui.rows||[]).slice(0,4).forEach(function(r,i){var y=570+i*150;x.fillStyle=p.dark?'#181b23':'#ffffff';rr(48,y,624,120,28);x.fillStyle=i%2?p.secondary:p.accent;rr(80,y+32,56,56,16);x.fillStyle=p.dark?'#e8ebf2':'#1a1d25';x.font='600 26px system-ui, sans-serif';x.fillText(String(r).slice(0,28),162,y+70)});
      var tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;var screen=new T.Mesh(new T.PlaneGeometry(1.36,2.9),new T.MeshBasicMaterial({map:tex,toneMapped:false}));screen.position.z=.0815;grp.add(screen);
      var chip=function(c,X,Y,Z,s){var m=new T.Mesh(new T.RoundedBoxGeometry(.7*s,.42*s,.08,6,.1),new T.MeshPhysicalMaterial({color:c,roughness:.3,clearcoat:.8}));m.position.set(X,Y,Z);grp.add(m);return m};var c1=chip(p.accent,1.25,.85,.35,1),c2=chip(p.secondary,-1.2,-.95,.25,.85);
      var k=new T.DirectionalLight(0xffffff,2.4);k.position.set(3,3,5);scene.add(k);scene.add(new T.AmbientLight(0xffffff,.35));grp.rotation.set(-.08,-.42,.06);
      return{update:function(t,ptr){grp.rotation.y=-.42+Math.sin(t*.4)*.12+ptr.x*.3;grp.rotation.x=-.08+ptr.y*.15;grp.position.y=Math.sin(t*.8)*.05;c1.position.y=.85+Math.sin(t*1.1)*.06;c2.position.y=-.95+Math.sin(t*.9+1)*.06}}},
    shapes:function(T,scene,cam,p){var grp=new T.Group();scene.add(grp);var cols=[p.accent,p.secondary,p.light,p.secondary,p.accent];
      var geos=[new T.RoundedBoxGeometry(.9,.9,.9,6,.18),new T.SphereGeometry(.55,64,64),new T.TorusGeometry(.45,.18,32,96),new T.CylinderGeometry(0,.55,1,64),new T.SphereGeometry(.3,48,48)];
      var spots=[[-1.3,.5,0],[1.2,.7,-.4],[.1,-.9,.3],[-.4,1.15,-.8],[1.5,-.7,.4]];var rots=[[.45,.6,.1],[0,0,0],[.55,.35,0],[.15,0,.35],[0,0,0]];
      var ms=geos.map(function(g,i){var m=new T.Mesh(g,new T.MeshStandardMaterial({color:cols[i],roughness:.42,metalness:.04}));m.position.set(spots[i][0],spots[i][1],spots[i][2]);m.rotation.set(rots[i][0],rots[i][1],rots[i][2]);grp.add(m);return m});
      var k=new T.DirectionalLight(0xffffff,2.6);k.position.set(2,4,5);scene.add(k);scene.add(new T.AmbientLight(0xffffff,.5));
      return{update:function(t,ptr){grp.rotation.y=ptr.x*.35;grp.rotation.x=ptr.y*.2;ms.forEach(function(m,i){m.position.y=spots[i][1]+Math.sin(t*.9+i*1.3)*.08;m.rotation.x=rots[i][0]+Math.sin(t*.3+i)*.25;m.rotation.y=rots[i][1]+t*.25*(i%2?1:-1)})}}}
  };
  function build(host){
    var T=window.DI3;var cv=host.querySelector('canvas');if(!T||!cv)return fail(host);
    var r;try{r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){return fail(host)}
    r.setPixelRatio(Math.min(window.devicePixelRatio||1,1.75));r.toneMapping=T.ACESFilmicToneMapping;r.outputColorSpace=T.SRGBColorSpace;
    var scene=new T.Scene();var cam=new T.PerspectiveCamera(34,1,.1,100);cam.position.set(0,0,CFG.preset==='globe'?5.6:6.2);
    var pm=new T.PMREMGenerator(r);scene.environment=pm.fromScene(new T.RoomEnvironment(),.04).texture;pm.dispose();
    var api=PRESETS[CFG.preset](T,scene,cam,CFG.pal,CFG.ui);
    var ptr={x:0,y:0},tgt={x:0,y:0},running=false,visible=true,raf=0,t0=performance.now(),first=true;
    function size(){var w=host.clientWidth||1,h=host.clientHeight||1;r.setSize(w,h,false);cam.aspect=w/h;cam.position.z=(CFG.preset==='globe'?5.6:6.2)*Math.max(1,(h/w)*.9);cam.updateProjectionMatrix()}
    function frame(t){ptr.x+=(tgt.x-ptr.x)*.06;ptr.y+=(tgt.y-ptr.y)*.06;api.update(t,ptr);r.render(scene,cam);if(first){first=false;host.classList.add('scene-ready');P.delete(host)}}
    function loop(now){if(!running)return;raf=requestAnimationFrame(loop);frame((now-t0)/1000)}
    function held(){return document.documentElement.classList.contains('di-motion-paused')}
    function play(){if(running||reduce||document.hidden||!visible||held())return;running=true;raf=requestAnimationFrame(loop)}
    function pause(){running=false;cancelAnimationFrame(raf)}
    window.addEventListener('di:motion',function(e){e.detail&&e.detail.paused?pause():play()});
    size();if('ResizeObserver' in window)new ResizeObserver(function(){size();if(!running)frame((performance.now()-t0)/1000)}).observe(host);
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();pause();fail(host)});
    (window.__diRenderers=window.__diRenderers||[]).push(function(t){pause();frame(t)});
    window.__diRenderAt=function(t){(window.__diRenderers||[]).forEach(function(f){f(t)})};
    if(fine&&!reduce)window.addEventListener('pointermove',function(e){var b=host.getBoundingClientRect();tgt.x=((e.clientX-b.left)/b.width-.5)*2;tgt.y=((e.clientY-b.top)/b.height-.5)*2},{passive:true});
    if(reduce){frame(4);return}
    if('IntersectionObserver' in window)new IntersectionObserver(function(es){visible=es[0].isIntersecting;visible?play():pause()}).observe(host);
    document.addEventListener('visibilitychange',function(){document.hidden?pause():play()});
    frame(0);play();
  }
  function start(){Array.prototype.forEach.call(hosts,function(h){try{build(h)}catch(e){console.error(e);fail(h)}})}
  var src=hosts[0].getAttribute('data-vendor');
  function go(){Array.prototype.forEach.call(hosts,function(h){P.add(h)});loadVendor(src,start)}
  if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();go()}},{rootMargin:'300px'});Array.prototype.forEach.call(hosts,function(h){io.observe(h)})}else go();
})();
`;
}

export function scenePaletteFrom(opts: { accent: string; secondary: string; light: string; deep: string; ink: string; base: string; dark: boolean }): ScenePalette {
  return { ...opts };
}
