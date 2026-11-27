import http from 'node:http';
import { loadConfig } from './config.js';
import { KnowledgeStore } from './knowledge/store.js';
import { seedGlobalKnowledge } from './knowledge/seed-global.js';
import { seedPersonalAndProjectKnowledge } from './knowledge/seed-personal.js';
import { searchKnowledge } from './knowledge/search.js';
import { FigmaConnector } from './connectors/figma-connector.js';
import { SkillDiscoveryEngine } from './ingestion/skill-discovery.js';
import { DIOrchestrator, listAllSpecialists } from './orchestrator/orchestrator.js';
import { produceDeliverable } from './production/scaffold-generator.js';
import { evaluateDeliverable } from './evaluation/evaluator.js';

const config = loadConfig();
const store = new KnowledgeStore(config);
seedGlobalKnowledge(store);
seedPersonalAndProjectKnowledge(config, store);
const figma = new FigmaConnector(config);
const skills = new SkillDiscoveryEngine(config);
if (skills.loadRegistry().length === 0) skills.syncRegistry();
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
    :root { --bg: #07080F; --surface: #11131A; --border: rgba(255,255,255,0.1); --text: #F8FAFC; --muted: #9BA3B4; --accent: #5A5CFF; --cyan: #02FEDC; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
    .wrap { max-width: 1100px; margin: 0 auto; padding: 32px 24px; }
    h1 { font-size: 2rem; margin: 0 0 6px; letter-spacing: -0.02em; }
    .sub { color: var(--muted); margin: 0 0 28px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 28px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; }
    .label { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
    .val { font-size: 1.6rem; font-weight: 700; margin-top: 4px; }
    .panel { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 20px; }
    input, textarea { width: 100%; background: #0B0D14; color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px; margin: 8px 0 12px; font: inherit; }
    button { background: var(--accent); color: #fff; border: 0; border-radius: 999px; padding: 10px 20px; font-weight: 600; cursor: pointer; min-height: 44px; }
    pre { background: #0B0D14; padding: 14px; border-radius: 10px; overflow: auto; font-size: 0.85rem; border: 1px solid var(--border); }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>DESIGN INTELLIGENCE (DI)</h1>
    <p class="sub">Autonomous AI Design Partner, Knowledge Engine &amp; Design Engineering Studio</p>
    <div id="stats" class="grid"></div>
    <div class="panel">
      <h2>Orchestrate &amp; Produce Deliverable</h2>
      <input id="title" placeholder="Project title (e.g. Fintech Analytics SaaS)" />
      <textarea id="desc" rows="3" placeholder="Brief description (audience, platform, goals)..."></textarea>
      <button onclick="runProduce()">Plan, Produce &amp; Evaluate</button>
      <pre id="out">Ready.</pre>
    </div>
  </div>
  <script>
    async function load() {
      const res = await fetch('/api/status');
      const data = await res.json();
      document.getElementById('stats').innerHTML = [
        ['Knowledge Entries', Object.values(data.knowledgeStats).reduce((a,b)=>a+b,0)],
        ['Specialist Agents', data.specialistsCount],
        ['Indexed Skills', data.skillsIndexed],
        ['Figma Mode', data.figma.discoveryMode],
      ].map(([k,v]) => '<div class="card"><div class="label">'+k+'</div><div class="val">'+v+'</div></div>').join('');
    }
    async function runProduce() {
      const title = document.getElementById('title').value || 'DI Sample Deliverable';
      const description = document.getElementById('desc').value || 'Accessible responsive product experience';
      document.getElementById('out').textContent = 'Running...';
      const res = await fetch('/api/produce', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description }),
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
  if (req.method === 'GET' && url.pathname === '/api/status') {
    const tracker = figma.loadTracker();
    const reg = skills.loadRegistry();
    return json(res, 200, {
      knowledgeStats: store.stats(),
      specialistsCount: listAllSpecialists().length,
      skillsIndexed: reg.length,
      figma: tracker,
    });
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
    const body = JSON.parse(raw || '{}') as { title?: string; description?: string };
    const plan = orchestrator.plan({
      title: body.title || 'Untitled Design Task',
      description: body.description || 'Design deliverable',
    });
    const produced = produceDeliverable(config, plan);
    const evaluation = evaluateDeliverable({
      target: produced.htmlPath,
      html: produced.html,
      css: produced.css,
      colorPairs: produced.colorPairs,
    });
    return json(res, 200, { taskId: plan.taskId, plan, produced: { outputDir: produced.outputDir, htmlPath: produced.htmlPath }, evaluation });
  }

  json(res, 404, { error: 'Not found' });
});

server.listen(config.port, () => {
  console.log(`DESIGN INTELLIGENCE Studio running at http://localhost:${config.port}`);
});
