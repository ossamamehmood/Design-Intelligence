/**
 * WebGL shader backgrounds — zero dependencies, ~6 KB runtime.
 *
 * Seven original fragment shaders driven by the brand palette (all colour mixing happens in linear
 * light as convex combinations, so the luminance of any pixel is bounded by the palette — which
 * lets DI *prove* text contrast over an animated background via a computed scrim).
 * Runtime: WebGL2 → WebGL1 fallback, DPR + resolution caps, 30 fps throttle, pauses off-screen and
 * in background tabs, single still frame for prefers-reduced-motion, CSS gradient fallback.
 */
import { parseColor, relativeLuminanceRgb, wcagContrast } from '../color/oklch.js';

export type ShaderId = 'mesh' | 'aurora' | 'flow' | 'dots' | 'topo' | 'grain' | 'waves';

export interface ShaderPreset {
  id: ShaderId;
  name: string;
  description: string;
  tags: string[];
  resScale: number;
  fps: number;
  grain: number;
  speed: number;
}

export const SHADER_PRESETS: ShaderPreset[] = [
  { id: 'mesh', name: 'Gradient mesh', description: 'Four brand colours drifting through a domain-warped mesh — premium product hero.', tags: ['saas', 'fintech', 'premium', 'clean'], resScale: 0.5, fps: 30, grain: 0.035, speed: 1 },
  { id: 'aurora', name: 'Aurora', description: 'Luminous curtains over a dark field — dark-mode tech and AI.', tags: ['ai', 'dark', 'futuristic', 'night'], resScale: 0.5, fps: 30, grain: 0.03, speed: 1 },
  { id: 'flow', name: 'Flow field', description: 'Slow liquid domain-warped noise in the brand ramp — immersive backgrounds.', tags: ['tech', 'creative', 'fluid', 'dark'], resScale: 0.5, fps: 30, grain: 0.03, speed: 1 },
  { id: 'dots', name: 'Halftone wave', description: 'A breathing halftone dot grid — editorial, print-inspired, retro.', tags: ['editorial', 'retro', 'print', 'data'], resScale: 1, fps: 30, grain: 0, speed: 1 },
  { id: 'topo', name: 'Topographic', description: 'Animated contour lines with major/minor isolines — architecture, maps, outdoors.', tags: ['architecture', 'editorial', 'nature', 'travel'], resScale: 1, fps: 24, grain: 0.02, speed: 1 },
  { id: 'grain', name: 'Grain gradient', description: 'Soft drifting light pools with film grain — luxury, beauty, wellness.', tags: ['luxury', 'beauty', 'wellness', 'calm'], resScale: 0.6, fps: 24, grain: 0.06, speed: 1 },
  { id: 'waves', name: 'Layered waves', description: 'Translucent horizon waves — calm, nordic, ocean, health.', tags: ['calm', 'nordic', 'ocean', 'health'], resScale: 0.75, fps: 30, grain: 0.02, speed: 1 },
];

const PRELUDE = `precision highp float;
uniform float u_time;uniform vec2 u_res;uniform vec3 u_c0;uniform vec3 u_c1;uniform vec3 u_c2;uniform vec3 u_c3;uniform vec2 u_mouse;uniform float u_grain;uniform float u_seed;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
float fbm(vec2 p){float v=0.;float a=.5;mat2 r=mat2(.8,-.6,.6,.8);for(int i=0;i<5;i++){v+=a*noise(p);p=r*p*2.02+vec2(1.7,9.2);a*=.5;}return v;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
vec3 srgb(vec3 c){return pow(max(c,0.),vec3(1./2.2));}
vec3 pal(float t){t=clamp(t,0.,1.)*3.;vec3 a=lin(u_c0);vec3 b=lin(u_c1);vec3 c=lin(u_c2);vec3 d=lin(u_c3);if(t<1.)return mix(a,b,smoothstep(0.,1.,t));if(t<2.)return mix(b,c,smoothstep(0.,1.,t-1.));return mix(c,d,smoothstep(0.,1.,t-2.));}
float grain(vec2 uv){return (hash(uv*u_res+fract(u_time*7.)*113.)-.5)*u_grain;}
`;

/** Fragment shader bodies (GLSL ES 1.00 — runs on WebGL1 and WebGL2). */
const BODIES: Record<ShaderId, string> = {
  mesh: `void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;vec2 p=vec2(uv.x*ar,uv.y);float t=u_time*.08+u_seed;
vec2 w=vec2(fbm(p*1.4+vec2(t,-t)),fbm(p*1.4+vec2(-t+4.1,t+2.3)));p+=(w-.5)*.55+(u_mouse-.5)*.08;
vec2 k0=vec2((.2+.15*sin(t*2.1))*ar,.25+.18*cos(t*1.7));vec2 k1=vec2((.8+.12*cos(t*1.3))*ar,.3+.2*sin(t*2.3));
vec2 k2=vec2((.35+.2*sin(t*1.1+1.))*ar,.8+.12*cos(t*1.9));vec2 k3=vec2((.75+.15*sin(t*1.7+2.))*ar,.75+.15*sin(t*1.2));
float w0=1./(pow(distance(p,k0),2.2)+.02);float w1=1./(pow(distance(p,k1),2.2)+.02);float w2=1./(pow(distance(p,k2),2.2)+.02);float w3=1./(pow(distance(p,k3),2.2)+.02);
vec3 col=(lin(u_c0)*w0+lin(u_c1)*w1+lin(u_c2)*w2+lin(u_c3)*w3)/(w0+w1+w2+w3);gl_FragColor=vec4(srgb(col)+grain(uv),1.);}`,
  aurora: `void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;vec2 p=vec2(uv.x*ar,uv.y);float t=u_time*.12+u_seed;vec3 col=lin(u_c0);
for(int i=0;i<3;i++){float fi=float(i);float y=.58+.17*sin(p.x*(1.1+fi*.35)+t*(.7+fi*.2)+fi*2.1)+.12*(fbm(vec2(p.x*1.5+t*.3,fi*3.7))-.5)+(u_mouse.y-.5)*.05;
float d=uv.y-y;float band=exp(-abs(d)*(9.-fi*2.))*smoothstep(-.35,.05,d);float flick=.65+.35*fbm(vec2(p.x*6.+t*2.,fi));
vec3 c=i==0?lin(u_c1):(i==1?lin(u_c2):lin(u_c3));col=mix(col,c,clamp(band*flick*.85,0.,1.));}
gl_FragColor=vec4(srgb(col)+grain(uv),1.);}`,
  flow: `void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;vec2 p=vec2(uv.x*ar,uv.y)*1.6;float t=u_time*.06+u_seed;
vec2 q=vec2(fbm(p+vec2(0.,t)),fbm(p+vec2(5.2,1.3)-t));vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2)+.15*t),fbm(p+3.*q+vec2(8.3,2.8)-.12*t));
float f=fbm(p+3.*r+(u_mouse-.5)*.4);gl_FragColor=vec4(srgb(pal(smoothstep(.15,.85,f*1.15)))+grain(uv),1.);}`,
  dots: `void main(){float cell=max(10.,u_res.y/46.);vec2 g=gl_FragCoord.xy/cell;vec2 id=floor(g);vec2 f=fract(g)-.5;vec2 uvc=id*cell/u_res;float t=u_time*.25+u_seed;
float n=fbm(uvc*vec2(u_res.x/u_res.y,1.)*2.2+vec2(t*.6,-t*.4));float wave=.5+.5*sin((uvc.x*3.+uvc.y*1.5)*6.2831-t*2.);
float r=mix(.06,.46,smoothstep(.25,.85,n*.7+wave*.45));float aa=1.5/cell;float m=1.-smoothstep(r-aa,r+aa,length(f));
vec3 ink=mix(lin(u_c2),lin(u_c1),smoothstep(.55,.9,wave));gl_FragColor=vec4(srgb(mix(lin(u_c0),ink,m))+grain(gl_FragCoord.xy/u_res),1.);}`,
  topo: `float fbm3(vec2 p){float v=0.;float a=.5;mat2 r=mat2(.8,-.6,.6,.8);for(int i=0;i<3;i++){v+=a*noise(p);p=r*p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
float field(vec2 p,float t){return fbm3(p*.85+vec2(t,-t*.7))+.22*fbm3(p*1.6-t);}
void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;vec2 p=vec2(uv.x*ar,uv.y)*1.7;float t=u_time*.03+u_seed;
float f=field(p,t);float e=2./u_res.y;float fx=field(p+vec2(e,0.),t);float fy=field(p+vec2(0.,e),t);float grad=length(vec2(fx-f,fy-f))/e+1e-4;
float levels=14.;float v=f*levels;float fr=fract(v);float px=(min(fr,1.-fr)/levels)/grad/1.7*u_res.y;float line=1.-smoothstep(.6,1.7,px);
float idx=floor(v+.5);float major=1.-step(.5,mod(idx,5.));vec3 lc=mix(lin(u_c2),lin(u_c1),major);
gl_FragColor=vec4(srgb(mix(lin(u_c0),lc,line*(.55+.45*major)))+grain(uv),1.);}`,
  grain: `void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;vec2 p=vec2(uv.x*ar,uv.y);float t=u_time*.05+u_seed;
vec2 a=vec2((.3+.1*sin(t*1.3))*ar,.35+.1*cos(t))+(u_mouse-.5)*.05;vec2 b=vec2((.72+.08*cos(t*1.1))*ar,.68+.1*sin(t*1.4));
float ga=exp(-pow(distance(p,a)*1.9,2.));float gb=exp(-pow(distance(p,b)*2.2,2.));vec3 col=lin(u_c0);
col=mix(col,lin(u_c1),clamp(ga*.9,0.,1.));col=mix(col,lin(u_c2),clamp(gb*.75,0.,1.));col=mix(col,lin(u_c3),.12*fbm(p*3.+t));
gl_FragColor=vec4(srgb(col)+grain(uv)*2.,1.);}`,
  waves: `void main(){vec2 uv=gl_FragCoord.xy/u_res;float ar=u_res.x/u_res.y;float t=u_time*.15+u_seed;vec3 col=lin(u_c0);
for(int i=0;i<5;i++){float fi=float(i);float y=.18+fi*.15+.05*sin(uv.x*ar*(2.+fi*.4)+t*(1.+fi*.15)+fi)+.02*sin(uv.x*ar*7.-t*1.3+fi*2.);
float edge=smoothstep(y+.004,y-.004,uv.y);col=mix(col,pal(fi/4.),edge*.22);}
gl_FragColor=vec4(srgb(col)+grain(uv),1.);}`,
};

/** Classic-script runtime (works from file:// and any host). Finds canvas[data-shader] and animates it. */
export function shaderRuntimeJs(): string {
  const bodies = JSON.stringify(BODIES);
  return `/* DESIGN INTELLIGENCE shader backgrounds — no dependencies */
(function(){
  var PRELUDE=${JSON.stringify(PRELUDE)};var BODIES=${bodies};
  var VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var P=window.__diPending=window.__diPending||new Set();
  function rgb(h){h=h.replace('#','');return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]}
  function init(cv){
    var body=BODIES[cv.getAttribute('data-shader')];if(!body)return;P.add(cv);
    var opts={antialias:false,alpha:false,depth:false,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:false,powerPreference:'low-power'};
    var gl=cv.getContext('webgl2',opts)||cv.getContext('webgl',opts);
    function fail(){cv.classList.add('shader-failed');P.delete(cv)}
    if(!gl)return fail();
    function sh(type,src){var s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(s));return null}return s}
    var vs=sh(gl.VERTEX_SHADER,VS),fs=sh(gl.FRAGMENT_SHADER,PRELUDE+body);if(!vs||!fs)return fail();
    var pr=gl.createProgram();gl.attachShader(pr,vs);gl.attachShader(pr,fs);gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return fail();
    gl.useProgram(pr);var buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    var loc=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    var U={};['u_time','u_res','u_c0','u_c1','u_c2','u_c3','u_mouse','u_grain','u_seed'].forEach(function(n){U[n]=gl.getUniformLocation(pr,n)});
    var cols=JSON.parse(cv.getAttribute('data-colors')||'[]').map(rgb);for(var i=0;i<4;i++)gl.uniform3fv(U['u_c'+i],cols[i]||cols[0]||[0,0,0]);
    gl.uniform1f(U.u_grain,parseFloat(cv.getAttribute('data-grain')||'0.03'));gl.uniform1f(U.u_seed,parseFloat(cv.getAttribute('data-seed')||'0'));
    var speed=parseFloat(cv.getAttribute('data-speed')||'1'),scale=parseFloat(cv.getAttribute('data-res')||'0.6'),interval=1000/parseFloat(cv.getAttribute('data-fps')||'30');
    var mouse=[.5,.5],target=[.5,.5],running=false,visible=true,raf=0,last=0,t0=performance.now(),first=true;
    function size(){var dpr=Math.min(window.devicePixelRatio||1,1.5);var w=Math.max(2,Math.round(Math.min(cv.clientWidth*dpr*scale,1600))),h=Math.max(2,Math.round(Math.min(cv.clientHeight*dpr*scale,1200)));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;gl.viewport(0,0,w,h)}gl.uniform2f(U.u_res,w,h)}
    function draw(t){size();mouse[0]+=(target[0]-mouse[0])*.05;mouse[1]+=(target[1]-mouse[1])*.05;gl.uniform2f(U.u_mouse,mouse[0],mouse[1]);gl.uniform1f(U.u_time,t);gl.drawArrays(gl.TRIANGLES,0,3);if(first){first=false;cv.classList.add('shader-ready');P.delete(cv)}}
    function loop(now){if(!running)return;raf=requestAnimationFrame(loop);if(now-last<interval)return;last=now;draw((now-t0)/1000*speed)}
    function held(){return document.documentElement.classList.contains('di-motion-paused')}
    function play(){if(running||reduce||document.hidden||!visible||held())return;running=true;raf=requestAnimationFrame(loop)}
    function pause(){running=false;cancelAnimationFrame(raf)}
    window.addEventListener('di:motion',function(e){e.detail&&e.detail.paused?pause():play()});
    cv.addEventListener('webglcontextlost',function(e){e.preventDefault();pause();fail()});
    // Deterministic rendering hook for frame-perfect video export.
    (window.__diRenderers=window.__diRenderers||[]).push(function(t){pause();draw(t*speed)});
    window.__diRenderAt=function(t){(window.__diRenderers||[]).forEach(function(f){f(t)})};
    if(reduce){draw(6.5);return}
    if('IntersectionObserver' in window)new IntersectionObserver(function(es){visible=es[0].isIntersecting;visible?play():pause()}).observe(cv);
    document.addEventListener('visibilitychange',function(){document.hidden?pause():play()});
    if(window.matchMedia&&matchMedia('(pointer: fine)').matches)window.addEventListener('pointermove',function(e){var r=cv.getBoundingClientRect();target=[(e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height]},{passive:true});
    if('ResizeObserver' in window)new ResizeObserver(function(){if(!running)draw((performance.now()-t0)/1000*speed)}).observe(cv);
    draw(0);play();
  }
  function boot(){Array.prototype.forEach.call(document.querySelectorAll('canvas[data-shader]'),init)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
`;
}

export function shaderCanvasHtml(opts: { preset: ShaderId; colors: [string, string, string, string]; seed?: number; className?: string; speed?: number }): string {
  const p = SHADER_PRESETS.find((s) => s.id === opts.preset) ?? SHADER_PRESETS[0];
  return `<canvas class="${opts.className ?? 'shader-bg'}" data-shader="${p.id}" data-colors='${JSON.stringify(opts.colors)}' data-res="${p.resScale}" data-fps="${p.fps}" data-grain="${p.grain}" data-speed="${opts.speed ?? p.speed}" data-seed="${(opts.seed ?? 0) % 97}" aria-hidden="true"></canvas>`;
}

/** CSS shared by shader canvases: fills its box, fades in when the first frame is drawn, gradient fallback. */
export const SHADER_CSS = `.shader-bg{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 900ms cubic-bezier(.16,1,.3,1)}
.shader-bg.shader-ready{opacity:1}
.shader-bg.shader-failed{display:none}
@media (prefers-reduced-motion:reduce){.shader-bg{transition:none}}`;

/**
 * Minimum opacity of a scrim (solid `scrimHex` layer over the shader) that guarantees `textHex`
 * meets `target` contrast over ANY pixel the shader can produce. Valid because every shader output
 * is a convex combination of the palette in linear light (+ grain margin), so luminance is bounded
 * by the brightest/darkest palette colour.
 */
export function scrimAlphaFor(textHex: string, palette: string[], scrimHex: string, target = 4.5, grain = 0.06): number {
  for (let k = 0; k <= 48; k++) {
    const a = k / 50;
    if (worstContrastOverScrim(textHex, palette, scrimHex, a, grain) >= target + 0.1) return a;
  }
  return 0.96;
}

/**
 * Worst-case contrast of `textHex` over a shader under a scrim of opacity `alpha`.
 * Proof sketch: each encoded output channel of a DI shader is srgb(convex mix of lin(palette)) + grain, so it lies
 * in the palette's per-channel envelope [lo, hi] widened by the grain amplitude (the transfer curve is monotone).
 * Browsers composite in encoded sRGB (out = a*scrim + (1-a)*pixel per channel), and while the canvas fades in the
 * backdrop is a mix of the page canvas (= the scrim colour) and the pixel. Every reachable channel value therefore
 * lies between min(scrim, a*scrim+(1-a)*lo) and max(scrim, a*scrim+(1-a)*hi); luminance increases with each channel,
 * so evaluating it at those corners bounds every pixel a viewer can ever see.
 */
export function worstContrastOverScrim(textHex: string, palette: string[], scrimHex: string, alpha: number, grain = 0.06): number {
  const ch = (h: string) => { const c = parseColor(h); return [c.r, c.g, c.b]; };
  const cols = palette.map(ch);
  const s = ch(scrimHex);
  const lo = [0, 1, 2].map((i) => Math.max(0, Math.min(...cols.map((c) => c[i])) - grain));
  const hi = [0, 1, 2].map((i) => Math.min(1, Math.max(...cols.map((c) => c[i])) + grain));
  const lum = (v: number[]) => relativeLuminanceRgb({ r: v[0], g: v[1], b: v[2] });
  const lText = relativeLuminanceRgb(parseColor(textHex));
  const lMin = lum([0, 1, 2].map((i) => Math.min(s[i], alpha * s[i] + (1 - alpha) * lo[i])));
  const lMax = lum([0, 1, 2].map((i) => Math.max(s[i], alpha * s[i] + (1 - alpha) * hi[i])));
  return lText >= lMax ? (lText + 0.05) / (lMax + 0.05) : lText <= lMin ? (lMin + 0.05) / (lText + 0.05) : 1;
}

export function contrastOverPalette(textHex: string, palette: string[]): number {
  return Math.min(...palette.map((c) => wcagContrast(textHex, c)));
}
