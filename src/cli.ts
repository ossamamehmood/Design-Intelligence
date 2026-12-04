#!/usr/bin/env node
import { refreshLearnedModel } from './learning/collective.js';
import fs from 'node:fs';
import path from 'node:path';
import { loadConfig } from './config.js';
import { KnowledgeStore } from './knowledge/store.js';
import { searchKnowledge } from './knowledge/search.js';
import { recordValidatedLearning } from './knowledge/learning-loop.js';
import { syncUnifiedBrain } from './brain/brain-sync.js';
import { FigmaConnector } from './connectors/figma-connector.js';
import { SkillDiscoveryEngine } from './ingestion/skill-discovery.js';
import { DIOrchestrator, listAllSpecialists } from './orchestrator/orchestrator.js';
import { executeAutonomousProject } from './orchestrator/autonomous-runner.js';
import { produceDeliverable } from './production/scaffold-generator.js';
import { type WorkflowKind } from './production/multi-discipline.js';
import { evaluateDeliverable } from './evaluation/evaluator.js';
import { SourceIntelligenceEngine } from './research/source-registry.js';
import { buildHonestDashboard } from './capabilities/capability-matrix.js';
import { DIRuntime } from './core/runtime.js';
import { invokeTool } from './core/invoke.js';
import { TOOLS } from './core/tools.js';
import { toAnthropicTools, toGeminiTools, toMcpTools, toOpenAITools, toOpenAPI, DI_VERSION } from './interop/schemas.js';
import { clientConfigs } from './interop/clients.js';
import { providerStatus, resolveProvider } from './ai/providers.js';
import { LLMClient } from './ai/llm.js';
import { runAgent } from './ai/agent.js';
import { approveSkill, loadSkill, runSkillScript, searchSkills, skillsDoctor } from './skills/runtime.js';
import { browserAvailable, findBrowserExecutable } from './render/browser.js';
import { ALL_DELIVERABLES, type DeliverableKind } from './design/direction/brief.js';

const HELP = `DESIGN INTELLIGENCE (DI) ${DI_VERSION}

Type one thing
  "<anything you want>"   e.g. di "landing page for Northwind, teal, 3D globe hero"
  do "<request>" [--dry-run]   DI detects the job, keeps your values, picks skills and runs the right tool

Design work
  project "<brief>" [--deliverables a,b] [--brand Name] [--concept A|B|C] [--archetype id]
                    [--color #hex] [--mode light|dark] [--no-llm] [--critique] [--no-render]
                    [--motion auto|none|subtle|expressive] [--hero auto|mockup|art|shader|3d]
                    [--motion-templates logo-sting,kinetic-type,product-reel,stat-counter,social-story]
                          Run the full autonomous studio pipeline (renders, audits, fixes, exports)
  agent "<goal>" [--provider id] [--model m] [--max-turns n]
                          Let any LLM drive DI's tools autonomously
  call <tool> ['<json>' | @input.json]   Invoke any DI tool directly (JSON out)
  feedback <taskId> <1-5> ["note"]       Teach DI your taste from a finished project

Connect any AI
  mcp                     Start the MCP server on stdio (Claude, Cursor, Copilot, Codex, Gemini CLI, …)
  serve                   Start Studio + REST + OpenAPI + MCP over HTTP (default 127.0.0.1:4173)
  tools [--format names|mcp|openai|anthropic|gemini|openapi]   Print tool schemas
  connect <client|all>    Print a ready-to-paste config (claude-desktop, claude-code, cursor, vscode,
                          windsurf, codex, gemini-cli, cline, continue, lmstudio, goose, opencode, zed,
                          chatgpt, custom-gpt, openai-agents, langchain, function-calling, di-agent)
  interop export          Regenerate integrations/ (schemas + config templates)
  llm providers|test|models [--provider id] [--model m]   LLM providers A–Z and connectivity

Skills & knowledge
  skills plan "<task>" [--curated]   Pick the best skills for a task (rules, precedence, how to load)
  skills sync | search <q> | load <name> | doctor | approve <name> [--force] | run <name> <script> [args…]
  search <query>          Search the DI knowledge base
  init | brain sync [--external] [--online]   Rebuild the DI brain

System
  doctor                  Check browser, LLM, skills and MCP self-test
  status | matrix | research | plan | produce | workflow <kind> | evaluate <html>   (legacy commands)
`;

function parseArgs(argv: string[]) {
  const pos: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else flags[key] = true;
    } else pos.push(a);
  }
  return { pos, flags };
}

const out = (v: unknown) => console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));

async function main() {
  const [, , cmd, ...rest] = process.argv;
  const { pos, flags } = parseArgs(rest);

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') return out(HELP);
  if (cmd === '--version' || cmd === 'version') return out(DI_VERSION);

  if (cmd === 'mcp') {
    const { runMcpStdio } = await import('./interop/mcp-transports.js');
    return runMcpStdio();
  }
  if (cmd === 'serve') {
    await import('./server.js');
    return;
  }

  const rt = new DIRuntime();
  void refreshLearnedModel(); // keep DI's community model fresh, in the background
  const caller = { transport: 'cli' as const, remote: false };
  // "Type one thing": `di do "<request>"`, or just `di "<request>"` — DI works out the job, skills and tool.
  const runRequest = async (runtime: DIRuntime, request: string) => {
    const res = await invokeTool('di_do', { request, dry_run: Boolean(flags['dry-run']), use_llm: !flags['no-llm'] }, { rt: runtime, caller, progress: (m) => process.stderr.write(`… ${m}\n`) });
    out(res.isError ? res : { summary: res.summary, ...(res.data as object) });
    if (res.isError) process.exitCode = 1;
  };
  try {
    if (cmd === 'do') {
      if (!pos.length) throw new Error('Usage: di do "<what you want>" [--dry-run] [--no-llm]');
      return await runRequest(rt, pos.join(' '));
    }
    if (cmd === 'project') {
      const brief = pos.join(' ');
      if (!brief) throw new Error('Usage: di project "<brief>"');
      const deliverables = typeof flags.deliverables === 'string' ? (flags.deliverables.split(',').map((s) => s.trim()).filter((s) => (ALL_DELIVERABLES as string[]).includes(s)) as DeliverableKind[]) : undefined;
      const input: Record<string, unknown> = { brief, use_llm: !flags['no-llm'], critique: Boolean(flags.critique) };
      if (deliverables?.length) input.deliverables = deliverables;
      if (typeof flags.brand === 'string') input.brand_name = flags.brand;
      if (typeof flags.concept === 'string') input.concept = flags.concept.toUpperCase();
      if (typeof flags.archetype === 'string') input.archetype = flags.archetype;
      if (typeof flags.color === 'string') input.brand_color = flags.color;
      if (typeof flags.mode === 'string') input.mode = flags.mode;
      if (typeof flags.motion === 'string') input.motion = flags.motion;
      if (typeof flags.hero === 'string') input.hero_visual = flags.hero;
      if (typeof flags['motion-templates'] === 'string') input.motion_templates = flags['motion-templates'].split(',').map((s) => s.trim()).filter(Boolean);
      const started = Date.now();
      const res = await invokeTool('di_design_project', input, { rt, caller, progress: (m) => process.stderr.write(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${m}\n`) });
      out(res.isError ? res : { summary: res.summary, ...(res.data as object) });
      if (res.isError) process.exitCode = 1;
      return;
    }

    if (cmd === 'agent') {
      const goal = pos.join(' ');
      if (!goal) throw new Error('Usage: di agent "<goal>" [--provider id] [--model m]');
      const llm = rt.llm({ provider: flags.provider as string | undefined, model: flags.model as string | undefined });
      if (!llm) throw new Error('No LLM configured. Set DI_LLM_PROVIDER (+ that provider\'s API key) or pass --provider. See: di llm providers');
      const run = await runAgent({ rt, llm, goal, maxTurns: Number(flags['max-turns'] ?? 10), onEvent: (e) => process.stderr.write(`${e}\n`) });
      out(run);
      return;
    }

    if (cmd === 'call') {
      const [name, payload] = pos;
      if (!name) throw new Error(`Usage: di call <tool> '<json>'. Tools: ${TOOLS.map((t) => t.name).join(', ')}`);
      const raw = payload?.startsWith('@') ? fs.readFileSync(payload.slice(1), 'utf8') : (payload ?? '{}');
      const res = await invokeTool(name, JSON.parse(raw), { rt, caller, progress: (m) => process.stderr.write(`… ${m}\n`) });
      out(res);
      if (res.isError) process.exitCode = 1;
      return;
    }

    if (cmd === 'feedback') {
      const [taskId, rating, ...note] = pos;
      const res = await invokeTool('di_record_feedback', { task_id: taskId, rating: Number(rating), note: note.join(' ') || undefined }, { rt, caller });
      out(res);
      return;
    }

    if (cmd === 'tools') {
      const fmt = (flags.format as string) ?? 'names';
      if (fmt === 'openai') return out(toOpenAITools());
      if (fmt === 'anthropic') return out(toAnthropicTools());
      if (fmt === 'gemini') return out(toGeminiTools());
      if (fmt === 'mcp') return out(toMcpTools(caller));
      if (fmt === 'openapi') return out(toOpenAPI(String(flags.url ?? 'http://127.0.0.1:4173'), { auth: Boolean(process.env.DI_API_TOKEN), caller: { transport: 'rest', remote: true } }));
      return out(TOOLS.map((t) => `${t.name.padEnd(24)} ${t.title}`).join('\n'));
    }

    if (cmd === 'connect') {
      const which = pos[0] ?? 'all';
      const configs = clientConfigs(rt.config.rootDir, { serverUrl: flags.url as string | undefined });
      const pick = which === 'all' ? configs : configs.filter((c) => c.id === which);
      if (!pick.length) throw new Error(`Unknown client "${which}". Options: ${configs.map((c) => c.id).join(', ')}`);
      if (!fs.existsSync(path.join(rt.config.rootDir, 'dist', 'mcp.js'))) process.stderr.write('Note: run `npm run build` first so dist/mcp.js exists.\n\n');
      out(pick.map((c) => `## ${c.name}\n${c.how}${c.file ? `\nFile: ${c.file}` : ''}\n\n${c.content}\n${c.notes ? `\n${c.notes}\n` : ''}`).join('\n'));
      return;
    }

    if (cmd === 'interop' && pos[0] === 'export') {
      const dir = path.join(rt.config.rootDir, 'integrations');
      fs.mkdirSync(path.join(dir, 'clients'), { recursive: true });
      const write = (rel: string, content: string) => fs.writeFileSync(path.join(dir, rel), content.endsWith('\n') ? content : `${content}\n`);
      write('tools.openai.json', JSON.stringify(toOpenAITools(), null, 2));
      write('tools.anthropic.json', JSON.stringify(toAnthropicTools(), null, 2));
      write('tools.gemini.json', JSON.stringify(toGeminiTools(), null, 2));
      write('tools.mcp.json', JSON.stringify(toMcpTools({ transport: 'mcp-stdio', remote: false }), null, 2));
      write('openapi.json', JSON.stringify(toOpenAPI('http://127.0.0.1:4173', { auth: true, caller: { transport: 'rest', remote: true } }), null, 2));
      for (const c of clientConfigs(rt.config.rootDir, { neutral: true })) {
        const ext = c.content.trim().startsWith('{') ? 'json' : c.content.includes('[mcp_servers') ? 'toml' : c.content.includes('extensions:') || c.content.includes('mcpServers:\n') ? 'yaml' : c.content.includes('import') || c.content.includes('from ') ? 'py' : 'md';
        write(path.join('clients', `${c.id}.${ext}`), ext === 'md' ? `# ${c.name}\n\n${c.how}${c.file ? `\n\nFile: ${c.file}` : ''}\n\n\`\`\`\n${c.content}\n\`\`\`\n${c.notes ? `\n${c.notes}\n` : ''}` : c.content);
      }
      out({ wrote: dir, files: fs.readdirSync(dir).concat(fs.readdirSync(path.join(dir, 'clients')).map((f) => `clients/${f}`)) });
      return;
    }

    if (cmd === 'llm') {
      const sub = pos[0] ?? 'providers';
      if (sub === 'providers') {
        const active = (() => {
          try {
            return resolveProvider()?.def.id ?? null;
          } catch (err) {
            return `error: ${(err as Error).message}`;
          }
        })();
        out({ active, howToEnable: 'Set DI_LLM_PROVIDER=<id> (or auto/custom) plus the provider key in .env. DI never enables an LLM just because a key exists.', providers: providerStatus() });
        return;
      }
      const provider = resolveProvider({ provider: flags.provider as string | undefined, model: flags.model as string | undefined });
      if (!provider) throw new Error('No LLM configured. Set DI_LLM_PROVIDER or pass --provider.');
      const llm = new LLMClient(provider, rt.config.privateDataDir);
      if (sub === 'models') return out({ provider: provider.def.id, model: await llm.model() });
      if (sub === 'test') {
        const t0 = Date.now();
        const chat = await llm.chat({ messages: [{ role: 'user', content: 'Reply with exactly: DI ready' }], maxTokens: 50 });
        const tool = llm.supportsTools
          ? await llm.chat({ messages: [{ role: 'user', content: 'Check the contrast of #777777 text on #FFFFFF using the tool.' }], tools: [{ name: 'di_check_contrast', description: TOOLS.find((x) => x.name === 'di_check_contrast')!.description, parameters: TOOLS.find((x) => x.name === 'di_check_contrast')!.inputSchema as Record<string, unknown> }], maxTokens: 400 })
          : undefined;
        out({ provider: provider.def.id, model: chat.model, text: chat.text.trim(), toolCalling: tool ? (tool.toolCalls.length ? { ok: true, call: tool.toolCalls[0] } : { ok: false, text: tool.text.slice(0, 200) }) : 'not supported by this provider', ms: Date.now() - t0 });
        return;
      }
      throw new Error('Usage: di llm providers|test|models');
    }

    if (cmd === 'skills' && pos[0] !== 'sync') {
      const sub = pos[0];
      if (sub === 'search') return out(searchSkills(rt, pos.slice(1).join(' '), Number(flags.limit ?? 10)));
      if (sub === 'plan') {
        const task = pos.slice(1).join(' ');
        if (!task) throw new Error('Usage: di skills plan "<task>" [--limit n] [--curated]');
        const res = await invokeTool('di_skill_plan', { task, limit: Number(flags.limit ?? 6), scope: flags.curated ? 'curated' : 'all' }, { rt, caller });
        return out(res.isError ? res : { summary: res.summary, ...(res.data as object) });
      }
      if (sub === 'load') return out(loadSkill(rt, pos[1], { allowUnreviewed: Boolean(flags.force) }));
      if (sub === 'doctor') return out(skillsDoctor(rt));
      if (sub === 'approve') {
        const r = approveSkill(rt, pos[1], Boolean(flags.force));
        return out({ approved: r.name, scripts: r.scripts, securityFindings: r.findings, note: 'Approved scripts can now be run by local agents via di_run_skill_script.' });
      }
      if (sub === 'run') return out(await runSkillScript(rt, caller, pos[1], pos[2], pos.slice(3)));
      throw new Error('Usage: di skills sync|plan|search|load|doctor|approve|run');
    }

    if (cmd === 'doctor') {
      const report: Record<string, unknown> = { version: DI_VERSION, node: process.version, root: rt.config.rootDir, browser: findBrowserExecutable() ?? null, browserRendering: browserAvailable() };
      try {
        report.llm = rt.llm()?.label ?? 'none (deterministic engine; set DI_LLM_PROVIDER to enable)';
      } catch (err) {
        report.llm = `misconfigured: ${(err as Error).message}`;
      }
      report.skills = skillsDoctor(rt);
      const { McpProtocol } = await import('./interop/mcp.js');
      const proto = new McpProtocol(rt, { transport: 'mcp-stdio', remote: false });
      const init = await proto.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'doctor', version: '1' } } }, {});
      const disc = await proto.handle({ jsonrpc: '2.0', id: 2, method: 'server/discover', params: { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} } } }, {});
      const list = await proto.handle({ jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} }, {});
      report.mcpSelfTest = { legacyInitialize: Boolean(init?.result), modernDiscover: Boolean(disc?.result), tools: (list?.result?.tools as unknown[] | undefined)?.length ?? 0 };
      report.distBuilt = fs.existsSync(path.join(rt.config.rootDir, 'dist', 'mcp.js'));
      out(report);
      return;
    }
  } finally {
    rt.close();
  }

  // ---------------- Legacy commands (unchanged behaviour) ----------------
  const config = loadConfig();
  const store = new KnowledgeStore(config);
  const figma = new FigmaConnector(config);
  const skills = new SkillDiscoveryEngine(config);
  const orchestrator = new DIOrchestrator(store, skills);
  try {
    if (cmd === 'init' || (cmd === 'brain' && pos[0] === 'sync')) {
      return out(await syncUnifiedBrain({ config, store, skills, figma, syncFigmaOnline: Boolean(flags.online), syncExternalOnline: Boolean(flags.external) }));
    }
    if (cmd === 'status') {
      const tracker = figma.loadTracker();
      const reg = skills.loadRegistry();
      return out({ knowledgeStats: store.stats(), specialistsCount: listAllSpecialists().length, skillsIndexed: reg.length, activeDesignSkills: reg.filter((s) => s.integrationStatus === 'active').length, figma: { account: tracker.account.handle, teams: tracker.account.teams.map((t) => t.name), discoveryMode: tracker.discoveryMode, counts: tracker.counts, blocker: tracker.blocker ?? null } });
    }
    if (cmd === 'search') {
      // Terminal use by the owner: include private knowledge.
      return out(searchKnowledge(store, pos.join(' '), { limit: 6 }).map((r) => ({ id: r.entry.id, domain: r.entry.domain, title: r.entry.title, score: r.score, matchedTerms: r.matchedTerms, summary: r.entry.summary })));
    }
    if (cmd === 'skills' && pos[0] === 'sync') {
      const reg = skills.syncRegistry(store);
      return out({ total: reg.length, activeDesignSkills: reg.filter((s) => s.integrationStatus === 'active').length, securityReviewNeeded: reg.filter((s) => s.securityStatus === 'review_needed').length });
    }
    if (cmd === 'figma') {
      if (pos[0] === 'sync') return out(await figma.syncPortfolio());
      if (pos[0] === 'ingest-all') return out(await figma.ingestPendingBatch(store, Number(pos[1] || 10)));
      if (pos[0] === 'ingest' && pos[1]) return out(await figma.ingestFile(pos[1], store));
    }
    if (cmd === 'plan' || cmd === 'produce') {
      const title = pos[0] || 'Design Intelligence Task';
      const description = pos[1] || title;
      const plan = orchestrator.plan({ title, description });
      if (cmd === 'plan') return out({ taskId: plan.taskId, creativeDirection: plan.creativeDirection, selectedSpecialists: plan.selectedSpecialists.map((s) => s.name), matchedSkills: plan.matchedSkills.map((s) => `${s.name} [${s.securityStatus}]`), appliedSkillRules: plan.appliedSkillRules, steps: plan.steps });
      const produced = produceDeliverable(config, plan);
      const evaluation = evaluateDeliverable({ target: produced.htmlPath, html: produced.html, css: produced.css, colorPairs: produced.colorPairs });
      const learning = recordValidatedLearning(store, { taskId: plan.taskId, title: plan.brief.title, outcome: evaluation.passed ? 'success' : 'needs_improvement', evaluation, decisions: [{ decision: `Style: ${plan.creativeDirection.recommendedStyle}`, worked: evaluation.passed, notes: `Overall score ${evaluation.overallScore}/100` }] });
      return out({ taskId: plan.taskId, outputDir: produced.outputDir, evaluation: { passed: evaluation.passed, overallScore: evaluation.overallScore }, learningRecorded: learning.id });
    }
    if (cmd === 'matrix') return out(buildHonestDashboard({ config, store, skills, sources: new SourceIntelligenceEngine(config), figma }));
    if (cmd === 'research') return out(new SourceIntelligenceEngine(config).syncSources(store));
    if (cmd === 'workflow' && pos[0]) {
      const result = await executeAutonomousProject({ config, store, orchestrator, brief: { title: pos[1] || `DI ${pos[0]}`, description: pos[2] || `Professional ${pos[0]} deliverable` }, workflow: pos[0] as WorkflowKind, renderInBrowser: !flags['no-render'] });
      return out({ taskId: result.plan.taskId, workflow: pos[0], outputDir: result.output.outputDir, remediationsApplied: result.remediationsApplied, evaluation: { passed: result.finalEvaluation.passed, overallScore: result.finalEvaluation.overallScore }, browserRender: result.browserRender });
    }
    if (cmd === 'evaluate' && pos[0]) return out(evaluateDeliverable({ target: pos[0] }));
    // Not a command but a sentence ("di design a landing page for …"): treat it as a request.
    const sentence = [cmd, ...pos].join(' ');
    if (/\s/.test(sentence.trim()) && sentence.trim().split(/\s+/).length >= 3) {
      const rt2 = new DIRuntime();
      try {
        return await runRequest(rt2, sentence);
      } finally {
        rt2.close();
      }
    }
    console.error(`Unknown command: ${cmd}\n\n${HELP}`);
    process.exitCode = 1;
  } finally {
    store.close();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
