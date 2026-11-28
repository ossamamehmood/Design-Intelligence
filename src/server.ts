import http from 'node:http';
import { loadConfig } from './config.js';
import { KnowledgeStore } from './knowledge/store.js';
import { searchKnowledge } from './knowledge/search.js';
import { FigmaConnector } from './connectors/figma-connector.js';
import { SkillDiscoveryEngine } from './ingestion/skill-discovery.js';
import { DIOrchestrator, listAllSpecialists } from './orchestrator/orchestrator.js';
import { executeAutonomousProject } from './orchestrator/autonomous-runner.js';
import { SourceIntelligenceEngine } from './research/source-registry.js';
import { GLOBAL_BRAND_SYSTEMS } from './research/brand-systems.js';
import { buildHonestDashboard } from './capabilities/capability-matrix.js';
import type { WorkflowKind } from './production/multi-discipline.js';

const config = loadConfig();
const store = new KnowledgeStore(config);
const figma = new FigmaConnector(config);
const skills = new SkillDiscoveryEngine(config);
const sources = new SourceIntelligenceEngine(config);
const orchestrator = new DIOrchestrator(store, skills);

function json(res: http.ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data, null, 2));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => resolve(body));
  });
}

const STUDIO_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DESIGN INTELLIGENCE (DI) Studio</title>
  <style>
    :root { --bg: #07080F; --surface: #11131A; --elevated: #171A23; --border: rgba(255,255,255,0.1); --text: #F8FAFC; --muted: #9BA3B4; --accent: #5A5CFF; --cyan: #02FEDC; --ok: #10B981; --warn: #F59E0B; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
    .wrap { max-width: 1180px; margin: 0 auto; padding: 32px 24px; }
    header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; margin-bottom: 24px; }
    h1 { font-size: 1.85rem; margin: 0; letter-spacing: -0.02em; }
    .sub { color: var(--muted); margin: 4px 0 0; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 16px; }
    .label { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .val { font-size: 1.5rem; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 20px; }
    input, textarea, select { width: 100%; background: #0B0D14; color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin: 6px 0 12px; font: inherit; }
    button { background: var(--accent); color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 600; cursor: pointer; min-height: 44px; }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--border); }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: var(--elevated); }
    .badge.ok { color: var(--ok); }
    .badge.blocked { color: var(--warn); }
    pre { background: #0B0D14; padding: 14px; border-radius: 10px; overflow: auto; font-size: 0.82rem; border: 1px solid var(--border); max-height: 320px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>DESIGN INTELLIGENCE (DI)</h1>
        <p class="sub">Unified Intelligence Brain, Honest Capability Matrix &amp; Autonomous Production Studio</p>
      </div>
    </header>
    <main>
      <div id="stats" class="grid"></div>
      <div class="panel">
        <h2>Autonomous Multi-Discipline Producer</h2>
        <select id="wf">
          <option value="saas-product">SaaS Product &amp; Interactive Dashboard</option>
          <option value="brand-identity">Brand Identity &amp; Guidelines</option>
          <option value="responsive-web">Marketing Website</option>
          <option value="motion-interactive">Motion &amp; Lottie Experience</option>
          <option value="social-campaign">Social Media Campaign</option>
          <option value="ux-improvement">UX Audit &amp; Remediation</option>
          <option value="advanced-visual">Generative Canvas Visual</option>
          <option value="reference-design">Reference Brand Architecture</option>
        </select>
        <input id="title" placeholder="Project title (e.g. Meridian FinTech Platform)" />
        <textarea id="desc" rows="2" placeholder="Brief description (audience, goals, platform)..."></textarea>
        <button onclick="runProduce()">Execute Autonomous Workflow</button>
        <pre id="out">Ready.</pre>
      </div>
      <div class="panel">
        <h2>Honest Capability Matrix</h2>
        <table><thead><tr><th>Capability</th><th>Discipline</th><th>Status</th><th>Tested</th><th>Known Limitations</th></tr></thead><tbody id="matrixRows"></tbody></table>
      </div>
    </main>
  </div>
  <script>
    async function load() {
      const res = await fetch('/api/matrix');
      const d = await res.json();
      document.getElementById('stats').innerHTML = [
        ['Brain Entries', d.brain.totalEntries],
        ['Knowledge Edges', d.brain.graphEdges],
        ['Research Sources', d.research.sourcesEvaluated],
        ['Active Skills', d.skills.activeDesignSkills + ' / ' + d.skills.totalLocalSkills],
        ['External Vetted', d.skills.externalVettedSkills],
      ].map(([k,v]) => '<div class="card"><div class="label">'+k+'</div><div class="val">'+v+'</div></div>').join('');
      document.getElementById('matrixRows').innerHTML = d.capabilities.matrix.map(c =>
        '<tr><td><strong>'+c.name+'</strong></td><td>'+c.discipline+'</td><td><span class="badge '+(c.status==='blocked'?'blocked':'ok')+'">'+c.status+'</span></td><td>'+(c.tested?'Yes':'No')+'</td><td>'+(c.knownLimitations[0]||'None')+'</td></tr>'
      ).join('');
    }
    async function runProduce() {
      const workflow = document.getElementById('wf').value;
      const title = document.getElementById('title').value || 'DI Autonomous Deliverable';
      const description = document.getElementById('desc').value || 'Accessible responsive product experience';
      document.getElementById('out').textContent = 'Running autonomous production & browser QA...';
      const res = await fetch('/api/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workflow, title, description }),
      });
      document.getElementById('out').textContent = JSON.stringify(await res.json(), null, 2);
    }
    load();
  </script>
</body>
</html>`;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${config.port}`);

  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(STUDIO_HTML);
    return;
  }
  if (req.method === 'GET' && url.pathname === '/api/matrix') {
    return json(res, 200, buildHonestDashboard({ config, store, skills, sources, figma }));
  }
  if (req.method === 'GET' && url.pathname === '/api/sources') {
    return json(res, 200, sources.loadSources());
  }
  if (req.method === 'GET' && url.pathname === '/api/brands') {
    return json(res, 200, GLOBAL_BRAND_SYSTEMS);
  }
  if (req.method === 'GET' && url.pathname === '/api/specialists') {
    return json(res, 200, listAllSpecialists());
  }
  if (req.method === 'GET' && url.pathname === '/api/search') {
    const q = url.searchParams.get('q') || '';
    return json(res, 200, searchKnowledge(store, q, { limit: 10 }));
  }
  if (req.method === 'POST' && url.pathname === '/api/produce') {
    const raw = await readBody(req);
    const body = JSON.parse(raw || '{}') as { workflow?: WorkflowKind; title?: string; description?: string };
    const resObj = await executeAutonomousProject({
      config,
      store,
      orchestrator,
      brief: { title: body.title || 'DI Autonomous Deliverable', description: body.description || 'Design deliverable' },
      workflow: body.workflow || 'saas-product',
      renderInBrowser: true,
    });
    return json(res, 200, resObj);
  }

  json(res, 404, { error: 'Not found' });
});

server.listen(config.port, () => {
  console.log(`DESIGN INTELLIGENCE Studio running at http://localhost:${config.port}`);
});
