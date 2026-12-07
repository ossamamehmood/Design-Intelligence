/**
 * DI's in-chat app: when a chat that supports MCP Apps (Claude, VS Code and others) or the ChatGPT Apps SDK calls
 * "design", "refine_design", "animate_design" or "image_to_design", the design shows up as a live preview in the
 * chat, with buttons to open it in DI Studio, download it, or ask for another version. The design's HTML travels
 * in the result's _meta (for the view only), so the model never reads it twice.
 */
import { PHOTO_ORIGIN } from './compose/kit';

export const APP_URI = 'ui://di/design-preview.html';
export const SKYBRIDGE_URI = 'ui://di/design-preview.skybridge.html';
export const APP_MIME = 'text/html;profile=mcp-app';
export const SKYBRIDGE_MIME = 'text/html+skybridge';

/** Hosts the preview may load from: fonts, DI's own photo route and the keyless photo fallback. */
const RESOURCE_DOMAINS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com', PHOTO_ORIGIN, 'https://image.pollinations.ai'];
const CONNECT_DOMAINS = [PHOTO_ORIGIN, 'https://image.pollinations.ai'];

/** _meta for a tool whose result the app shows. */
export const APP_TOOL_META = {
  ui: { resourceUri: APP_URI },
  'ui/resourceUri': APP_URI,
  'openai/outputTemplate': SKYBRIDGE_URI,
  'openai/toolInvocation/invoking': 'Designing…',
  'openai/toolInvocation/invoked': 'Design ready',
  'openai/widgetAccessible': true,
};

export const APP_RESOURCES = [
  { uri: APP_URI, name: 'design-preview', title: 'DI design preview', description: 'A live preview of a design DI made, with Open in DI Studio, Download and Another version.', mimeType: APP_MIME },
  { uri: SKYBRIDGE_URI, name: 'design-preview-chatgpt', title: 'DI design preview (ChatGPT)', description: 'The same preview for the ChatGPT Apps SDK.', mimeType: SKYBRIDGE_MIME },
];

export function readAppResource(uri: string) {
  const r = APP_RESOURCES.find((x) => x.uri === uri);
  if (!r) return null;
  const meta = {
    ui: { csp: { resourceDomains: RESOURCE_DOMAINS, connectDomains: CONNECT_DOMAINS }, prefersBorder: true },
    'openai/widgetCSP': { resource_domains: RESOURCE_DOMAINS, connect_domains: CONNECT_DOMAINS },
    'openai/widgetDescription': 'Shows the design DI just made. The user can open it in DI Studio, download it or ask for another version.',
    'openai/widgetPrefersBorder': true,
  };
  return { contents: [{ uri: r.uri, mimeType: r.mimeType, text: APP_HTML, _meta: meta }] };
}

/** What the view needs, kept out of what the model reads. */
export function appMeta(html: string, info: { studioUrl?: string; width: number; height: number | null; label: string }) {
  return { 'di/html': html, 'di/studio_url': info.studioUrl ?? null, 'di/width': info.width, 'di/height': info.height, 'di/label': info.label };
}

/** The view. Plain HTML and script, no build step; speaks MCP Apps (postMessage JSON-RPC) and window.openai. */
export const APP_HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light dark;--ink:#0b0c12;--quiet:#5d6070;--line:rgba(127,127,140,.28);--bg:transparent;--btn:#5A5CFF}
@media (prefers-color-scheme:dark){:root{--ink:#eef0f6;--quiet:#9ea2b4}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
.wrap{padding:10px}.stage{position:relative;overflow:hidden;border-radius:10px;border:1px solid var(--line);background:#fff}
.stage iframe{position:absolute;left:0;top:0;border:0;transform-origin:0 0;background:#fff}
.bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:10px}
.bar .meta{flex:1;min-width:120px;color:var(--quiet);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
button{font:inherit;font-size:13px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);padding:6px 12px;cursor:pointer}
button.main{background:var(--btn);border-color:var(--btn);color:#fff}button:disabled{opacity:.5;cursor:default}
.empty{padding:28px;text-align:center;color:var(--quiet)}
</style></head><body><div class="wrap"><div id="stage" class="stage"><div class="empty">Waiting for the design…</div></div>
<div class="bar"><span id="meta" class="meta"></span><button id="again" type="button">Another version</button><button id="dl" type="button">Download</button><button id="open" class="main" type="button">Open in DI Studio</button></div></div>
<script>
(function(){
  var state={html:'',url:'',w:1080,h:null,label:'design'},seq=1,waiting={};
  var stage=document.getElementById('stage'),meta=document.getElementById('meta');
  function rpc(method,params){var id=seq++;try{parent.postMessage({jsonrpc:'2.0',id:id,method:method,params:params||{}},'*')}catch(e){}return new Promise(function(ok){waiting[id]=ok;setTimeout(function(){if(waiting[id]){delete waiting[id];ok(null)}},4000)})}
  function note(method,params){try{parent.postMessage({jsonrpc:'2.0',method:method,params:params||{}},'*')}catch(e){}}
  function take(m){if(!m)return;var html=m['di/html'];if(typeof html!=='string'||html.length<20)return;state.html=html;state.url=m['di/studio_url']||'';state.w=+m['di/width']||1080;state.h=m['di/height']?+m['di/height']:null;state.label=m['di/label']||'design';draw()}
  function draw(){
    var box=stage.clientWidth||document.body.clientWidth||600,vw=state.w,vh=state.h||Math.round(vw*0.75),k=Math.min(1,box/vw),viewH=state.h?vh:Math.round(Math.min(900,vh));
    stage.innerHTML='';var f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts');f.setAttribute('title','Design preview');f.style.width=vw+'px';f.style.height=viewH+'px';f.style.transform='scale('+k+')';f.srcdoc=state.html;stage.style.height=Math.round(viewH*k)+'px';stage.appendChild(f);
    meta.textContent=state.label+(state.h?' · '+state.w+'×'+state.h:' · responsive');
    note('ui/notifications/size-changed',{height:document.documentElement.scrollHeight});
  }
  window.addEventListener('resize',function(){if(state.html)draw()});
  window.addEventListener('message',function(e){var d=e.data;if(!d||d.jsonrpc!=='2.0')return;
    if(d.id!=null&&waiting[d.id]){var f=waiting[d.id];delete waiting[d.id];f(d.result||null);return}
    if(d.method==='ui/notifications/tool-result'&&d.params)take(d.params._meta||(d.params.result&&d.params.result._meta));
    if(d.method==='ui/resource-teardown'&&d.id!=null)parent.postMessage({jsonrpc:'2.0',id:d.id,result:{}},'*');
  });
  // ChatGPT Apps SDK
  function fromOpenAI(){var o=window.openai;if(o&&o.toolResponseMetadata)take(o.toolResponseMetadata)}
  window.addEventListener('openai:set_globals',fromOpenAI);fromOpenAI();
  rpc('ui/initialize',{appInfo:{name:'DI design preview',version:'1'},appCapabilities:{},protocolVersion:'2026-01-26'}).then(function(r){if(r)note('ui/notifications/initialized',{})});
  function open(url){if(!url)return;if(window.openai&&window.openai.openExternal)return window.openai.openExternal({href:url});rpc('ui/open-link',{url:url}).then(function(r){if(!r)window.open(url,'_blank','noopener')})}
  document.getElementById('open').onclick=function(){open(state.url||'https://di-studio.vercel.app/studio')};
  document.getElementById('again').onclick=function(){var t='Make another version of this '+state.label+' with DI, in a different direction.';if(window.openai&&window.openai.sendFollowUpMessage)return window.openai.sendFollowUpMessage({prompt:t});rpc('ui/message',{role:'user',content:[{type:'text',text:t}]})};
  document.getElementById('dl').onclick=function(){if(!state.html)return;var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([state.html],{type:'text/html'}));a.download='di-'+state.label.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.html';document.body.appendChild(a);a.click();a.remove()};
})();
</script></body></html>`;
