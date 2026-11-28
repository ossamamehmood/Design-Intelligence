/** DI Studio — single-file web UI served by src/server.ts. Accessible, responsive, no external scripts. */
export const STUDIO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>DI Studio — DESIGN INTELLIGENCE</title>
<style>
:root{--bg:#0B0D12;--surface:#12151C;--raised:#191D26;--line:rgba(255,255,255,.1);--text:#F3F5F9;--muted:#A9B0BE;--accent:#7C83FF;--on-accent:#0B0D12;--ok:#3DD6A0;--warn:#FFB547;--radius:14px;color-scheme:dark}
*{box-sizing:border-box}body{margin:0;font:16px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text)}
a{color:#AEB3FF}:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:6px}
.wrap{max-width:1180px;margin:0 auto;padding:28px 20px 80px}
header{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:28px}
.brand{display:flex;gap:12px;align-items:center;font-weight:700;letter-spacing:-.01em;font-size:1.15rem}
.brand svg{width:34px;height:34px}
.pills{display:flex;gap:8px;flex-wrap:wrap}.pill{font-size:.8rem;padding:4px 10px;border-radius:999px;background:var(--raised);border:1px solid var(--line);color:var(--muted)}
.pill.ok{color:var(--ok)}.pill.warn{color:var(--warn)}
h1{font-size:clamp(1.8rem,1.2rem + 2.4vw,2.8rem);line-height:1.05;letter-spacing:-.025em;margin:0 0 10px}
.lead{color:var(--muted);max-width:62ch;margin:0 0 28px}
.grid{display:grid;gap:20px;grid-template-columns:minmax(0,1fr)}@media(min-width:980px){.grid{grid-template-columns:minmax(0,1.35fr) minmax(0,1fr)}}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:22px}
.panel h2{font-size:1.05rem;margin:0 0 14px}
label{display:block;font-weight:600;font-size:.9rem;margin:0 0 6px}
textarea,input,select{width:100%;font:inherit;color:var(--text);background:#0E1117;border:1px solid rgba(255,255,255,.22);border-radius:10px;padding:12px 14px}
textarea{min-height:120px;resize:vertical}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}
.chip{position:relative}.chip input{position:absolute;opacity:0;width:1px;height:1px}
.chip span{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.22);font-size:.88rem;cursor:pointer;color:var(--muted)}
.chip input:checked+span{background:rgba(124,131,255,.16);border-color:var(--accent);color:var(--text)}
.chip input:focus-visible+span{outline:2px solid var(--accent);outline-offset:2px}
.row{display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-top:8px}
.toggle{display:flex;gap:8px;align-items:center;font-size:.9rem;color:var(--muted);min-height:44px}
.toggle input{width:18px;height:18px;accent-color:var(--accent)}
button{font:inherit;font-weight:650;min-height:46px;padding:0 22px;border-radius:999px;border:0;background:var(--accent);color:var(--on-accent);cursor:pointer}
button[disabled]{opacity:.6;cursor:progress}
.ghost{background:transparent;color:var(--text);border:1px solid rgba(255,255,255,.28)}
#status{color:var(--muted);font-size:.92rem;min-height:1.5em;margin-top:12px}
.result{margin-top:18px;display:grid;gap:14px}
.result img{width:100%;border-radius:12px;border:1px solid var(--line)}
table{width:100%;border-collapse:collapse;font-size:.88rem}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600}
code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.82rem}
pre{background:#0E1117;border:1px solid var(--line);border-radius:10px;padding:12px;overflow:auto;white-space:pre-wrap;word-break:break-all;margin:6px 0 0}
.endpoint{display:grid;gap:4px;margin-bottom:14px}.endpoint span{color:var(--muted);font-size:.85rem}
.projects{display:grid;gap:16px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));margin-top:20px}
.proj{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit;display:grid}
.proj .thumb{aspect-ratio:16/10;background:#0E1117 center top/cover no-repeat}
.proj div:last-child{padding:12px 14px}.proj strong{display:block}.proj small{color:var(--muted)}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<div class="wrap">
<header>
  <div class="brand"><svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="6" width="23" height="23" rx="5" fill="#7C83FF"/><rect x="35" y="6" width="23" height="23" rx="5" fill="#7C83FF"/><rect x="6" y="35" width="23" height="23" rx="5" fill="#7C83FF"/><rect x="35" y="35" width="23" height="23" rx="11.5" fill="#3DD6A0"/></svg>DESIGN INTELLIGENCE</div>
  <div class="pills" id="pills" aria-live="polite"><span class="pill">Loading…</span></div>
</header>
<main>
<h1>Brief in. Finished, verified design out.</h1>
<p class="lead">Describe what you need. DI researches, proposes three directions, builds a verified design system and produces real files — rendered, audited and fixed in a browser before you see them.</p>
<div class="grid">
<section class="panel" aria-labelledby="run-h">
  <h2 id="run-h">New project</h2>
  <form id="f">
    <label for="brief">Brief</label>
    <textarea id="brief" required placeholder="e.g. Ember &amp; Oak — a wood-fired restaurant in Lisbon. Warm, crafted, editorial. Website, poster and social posts."></textarea>
    <fieldset style="border:0;padding:0;margin:0"><legend class="sr-only">Deliverables (optional — detected from the brief)</legend>
    <div class="chips" id="chips"></div></fieldset>
    <div class="row">
      <label class="toggle"><input type="checkbox" id="llm" checked> Use configured AI model</label>
      <label class="toggle"><input type="checkbox" id="critique"> AI vision critique</label>
    </div>
    <div class="row"><button id="go" type="submit">Design it</button></div>
  </form>
  <p id="status" role="status"></p>
  <div class="result" id="result"></div>
</section>
<section class="panel" aria-labelledby="connect-h">
  <h2 id="connect-h">Connect any AI</h2>
  <div class="endpoint"><span>MCP (Claude, ChatGPT, Cursor, Copilot, Gemini CLI, Codex…)</span><code id="mcp-url"></code></div>
  <div class="endpoint"><span>OpenAPI 3.1 (custom GPT Actions, Dify, Coze, n8n, LangChain)</span><code id="openapi-url"></code></div>
  <div class="endpoint"><span>REST</span><code id="rest-url"></code></div>
  <div class="endpoint"><span>Local stdio MCP (any desktop/IDE client)</span><pre>{"mcpServers":{"design-intelligence":{"command":"node","args":["&lt;path-to-repo&gt;/dist/mcp.js"]}}}</pre></div>
  <p style="color:var(--muted);font-size:.88rem;margin:0">Run <code>di connect &lt;client&gt;</code> for a ready-to-paste config with your paths. Full guide: <code>docs/INTEGRATIONS.md</code>.</p>
</section>
</div>
<section aria-labelledby="proj-h" style="margin-top:36px"><h2 id="proj-h" style="font-size:1.2rem;margin:0">Recent projects</h2><div class="projects" id="projects"></div></section>
</main>
</div>
<script>
(function(){
  var base = location.pathname.replace(/\\/(studio)?\\/?$/, '');
  var kinds = ['brand-identity','landing-page','portfolio','ecommerce','dashboard','mobile-app','design-system','social-campaign','poster','business-card','presentation','email','motion','generative-art'];
  var chips = document.getElementById('chips');
  kinds.forEach(function(k){ var l = document.createElement('label'); l.className = 'chip'; l.innerHTML = '<input type="checkbox" value="'+k+'"><span>'+k.replace('-', ' ')+'</span>'; chips.appendChild(l); });
  var origin = location.origin + base;
  document.getElementById('mcp-url').textContent = origin + '/mcp';
  document.getElementById('openapi-url').textContent = origin + '/openapi.json';
  document.getElementById('rest-url').textContent = 'POST ' + origin + '/api/tools/{tool}';
  function call(tool, input){ return fetch(base + '/api/tools/' + tool, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(input||{}) }).then(function(r){ return r.json(); }); }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]; }); }
  call('di_capabilities').then(function(r){
    var d = r.data || {}; var p = document.getElementById('pills');
    p.innerHTML = '<span class="pill '+(d.browserRendering?'ok':'warn')+'">Browser QA: '+(d.browserRendering?'on':'off')+'</span>' +
      '<span class="pill '+(d.llm?'ok':'')+'">AI: '+esc(d.llm || 'none — deterministic engine')+'</span>' +
      '<span class="pill">Skills: '+esc(d.skills ? d.skills.total : '?')+'</span>';
    if (!d.llm) { document.getElementById('llm').checked = false; }
  });
  function loadProjects(){
    call('di_list_projects', { limit: 12 }).then(function(r){
      var el = document.getElementById('projects'); var items = r.data || [];
      el.innerHTML = items.length ? items.map(function(p){ return '<a class="proj" href="'+base+'/files/'+encodeURIComponent(p.taskId)+'/review.html"><div class="thumb" style="background-image:url('+base+'/files/'+encodeURIComponent(p.taskId)+'/review.png)" role="img" aria-label="'+esc(p.brand)+' review board"></div><div><strong>'+esc(p.brand)+'</strong><small>'+esc(p.direction)+' · '+esc((p.deliverables||[]).join(', '))+'</small></div></a>'; }).join('') : '<p style="color:var(--muted)">No projects yet.</p>';
    });
  }
  loadProjects();
  document.getElementById('f').addEventListener('submit', function(e){
    e.preventDefault();
    var brief = document.getElementById('brief').value.trim(); if (!brief) return;
    var picked = Array.prototype.slice.call(chips.querySelectorAll('input:checked')).map(function(i){ return i.value; });
    var input = { brief: brief, use_llm: document.getElementById('llm').checked, critique: document.getElementById('critique').checked };
    if (picked.length) input.deliverables = picked;
    var go = document.getElementById('go'); go.disabled = true;
    var status = document.getElementById('status'); status.textContent = 'Designing — researching, building the system, rendering and auditing (usually 15–60 s)…';
    var out = document.getElementById('result'); out.innerHTML = '';
    call('di_design_project', input).then(function(r){
      status.textContent = r.summary || '';
      if (!r.ok) return;
      var d = r.data;
      var review = base + '/files/' + encodeURIComponent(d.taskId) + '/review.html';
      out.innerHTML = (r.images && r.images[0] ? '<img src="'+esc(r.images[0].url)+'" alt="'+esc(r.images[0].caption)+'">' : '') +
        '<div class="row"><a class="ghost" style="display:inline-flex;align-items:center;min-height:46px;padding:0 20px;border-radius:999px;text-decoration:none;color:var(--text)" href="'+review+'">Open review board</a></div>' +
        '<table><caption class="sr-only">QA</caption><thead><tr><th scope="col">Page</th><th scope="col">QA</th></tr></thead><tbody>' + (d.qa||[]).map(function(q){ return '<tr><td>'+esc(q.file)+'</td><td>'+q.score+'/100 '+(q.passed?'✓':'⚠')+'</td></tr>'; }).join('') + '</tbody></table>' +
        '<p style="color:var(--muted);font-size:.85rem">'+esc(d.contentNotice)+'</p>';
      loadProjects();
    }).catch(function(err){ status.textContent = 'Failed: ' + err; }).finally(function(){ go.disabled = false; });
  });
})();
</script>
</body>
</html>`;
