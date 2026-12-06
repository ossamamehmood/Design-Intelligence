import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildColorSystem } from '../src/design/color/palette.js';
import { checkCvdDistinguishable } from '../src/design/color/cvd.js';
import { wcagContrast, ensureContrast } from '../src/design/color/oklch.js';
import { buildTypeSystem, FONT_PAIRINGS, googleFontsUrl, getFontPairing } from '../src/design/typography/type-system.js';
import { analyzeBrief } from '../src/design/direction/brief.js';
import { generateConcepts } from '../src/design/direction/concepts.js';
import { buildDesignSystem } from '../src/design/system.js';
import { buildDtcgTokens } from '../src/design/tokens/exporters.js';
import { validateInput } from '../src/core/schema.js';
import { DIRuntime } from '../src/core/runtime.js';
import { invokeTool } from '../src/core/invoke.js';
import { TOOLS } from '../src/core/tools.js';
import { McpProtocol } from '../src/interop/mcp.js';
import { toOpenAITools, toAnthropicTools, toGeminiTools, toOpenAPI } from '../src/interop/schemas.js';
import { resolveProvider, PROVIDERS } from '../src/ai/providers.js';
import { LLMClient, extractJson } from '../src/ai/llm.js';
import { runAgent } from '../src/ai/agent.js';
import { redactSecrets } from '../src/ai/privacy.js';
import { auditAntiSlop } from '../src/evaluation/anti-slop.js';
import { browserAvailable } from '../src/render/browser.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function tempRuntime(): { rt: DIRuntime; dir: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'di-platform-'));
  fs.mkdirSync(path.join(dir, 'data', 'public'), { recursive: true });
  // Copy the skill registry so skill tools work without scanning the machine.
  fs.writeFileSync(path.join(dir, 'data', 'public', 'skill-registry.json'), '[]');
  return { rt: new DIRuntime(dir), dir };
}

test('color engine: every semantic pair meets WCAG for diverse seeds, AA and AAA', () => {
  for (const seedHex of ['#5A5CFF', '#FFD60A', '#0F766E', '#E11D48', '#111111', '#A3E635', '#7C3AED']) {
    for (const contrastLevel of ['AA', 'AAA'] as const) {
      const sys = buildColorSystem({ seedHex, contrastLevel });
      const failing = sys.contrast.filter((c) => !c.pass);
      assert.equal(failing.length, 0, `${seedHex} ${contrastLevel}: ${failing.map((f) => `${f.role} ${f.ratio}`).join(', ')}`);
    }
  }
  const fix = ensureContrast('#AAAAAA', '#FFFFFF', 4.5);
  assert.ok(fix.met && wcagContrast(fix.hex, '#FFFFFF') >= 4.5);
});

test('color engine: status colors stay distinguishable under color-vision deficiency simulation', () => {
  const sys = buildColorSystem({ hue: 262 });
  const checks = checkCvdDistinguishable([
    { label: 'success', hex: sys.themes.light.success },
    { label: 'danger', hex: sys.themes.light.danger },
    { label: 'warning', hex: sys.themes.light.warning },
    { label: 'info', hex: sys.themes.light.info },
  ]);
  assert.ok(checks.every((c) => c.distinguishable), JSON.stringify(checks.filter((c) => !c.distinguishable)));
});

test('typography: fluid clamp scale, 16px mobile body for product UI, valid Google Fonts URLs', () => {
  const ts = buildTypeSystem({ pairing: FONT_PAIRINGS[0], context: 'product-ui' });
  assert.equal(ts.basePx.mobile, 16);
  assert.ok(ts.steps.some((s) => s.css.startsWith('clamp(')));
  const tech = getFontPairing('grotesk-tech')!;
  assert.match(googleFontsUrl(tech), /family=Space\+Mono:wght@400;700/);
  for (const p of FONT_PAIRINGS) assert.match(googleFontsUrl(p), /^https:\/\/fonts\.googleapis\.com\/css2\?family=/);
});

test('brief understanding: industry, audience, deliverables and constraints', () => {
  const a = analyzeBrief('Pulse — an AI bookkeeping assistant for freelancers. Brand identity, landing page and pitch deck. Trustworthy.');
  assert.equal(a.brandName, 'Pulse');
  assert.equal(a.industry, 'fintech');
  assert.equal(a.audience, 'freelancers');
  assert.deepEqual([...a.deliverables].sort(), ['brand-identity', 'landing-page', 'presentation'].sort());
  const b = analyzeBrief('Ember & Oak — a restaurant in Lisbon. A poster and generative art for the walls.');
  assert.equal(b.audience, 'general audience');
  assert.equal(b.industry, 'food');
  const c = analyzeBrief('A council services portal for elderly residents, WCAG AAA, dark mode.');
  assert.equal(c.contrastLevel, 'AAA');
  assert.equal(c.mode, 'dark');
  const concepts = generateConcepts(a);
  assert.equal(concepts.length, 3);
  assert.equal(new Set(concepts.map((x) => x.archetypeId)).size, 3);
});

test('brief understanding: what the business is, not a stray word ("nail bar", "clean water", "photography studio")', () => {
  const cases: Array<[string, string]> = [
    ['Instagram story for Lumen Nail Bar in Karachi', 'beauty'],
    ['Fieldnote, a meeting notes app for sales teams', 'saas'],
    ['Wedding photography studio in Lahore called Mehndi & Co', 'events'],
    ['Cocktail bar in Soho', 'food'],
    ['Design studio in Berlin', 'agency'],
    ['Wedding cake bakery', 'food'],
    ['Event poster for a techno party in a Berlin warehouse', 'music'],
    ['Birthday party invitation for Zara, turning 30', 'events'],
    ['Night market poster for Frere Hall, Karachi', 'events'],
    ['Warehouse management software for 3PL teams', 'logistics'],
  ];
  for (const [b, want] of cases) assert.equal(analyzeBrief(b).industry, want, b);
  assert.ok(!analyzeBrief('Clearwater, a nonprofit bringing clean water to villages').tone.includes('minimal'));
});

test('brief understanding: right-to-left comes from the script or an explicit ask, not a cuisine or culture', () => {
  for (const b of ['Saffron Table, a Persian restaurant in Toronto', 'Arabic coffee house in London', 'Urdu poetry night poster', 'Landing page for مقهى الشام, a cafe'])
    assert.equal(analyzeBrief(b).direction, 'ltr', b);
  for (const b of ['Landing page in Arabic for a Dubai cafe', 'RTL dashboard for a bank', 'مقهى في دبي', 'עמוד נחיתה לחנות ספרים'])
    assert.equal(analyzeBrief(b).direction, 'rtl', b);
});

test('design tokens: W3C DTCG 2025.10 shapes (color objects, px dimensions)', () => {
  const spec = analyzeBrief('Northwind — logistics dashboard, dark mode.');
  const bundle = buildDesignSystem(spec.brandName, generateConcepts(spec)[0]);
  const doc = buildDtcgTokens(bundle) as { color: Record<string, Record<string, { $value: { colorSpace: string; hex: string; components: number[] } }>>; space: Record<string, { $value: { unit: string } }> };
  const brand500 = doc.color.brand['500'].$value;
  assert.equal(brand500.colorSpace, 'srgb');
  assert.match(brand500.hex, /^#[0-9a-f]{6}$/);
  assert.equal(brand500.components.length, 3);
  assert.equal(doc.space['5'].$value.unit, 'px');
});

test('anti-slop gate ignores markup but catches clichés and placeholders', () => {
  assert.equal(auditAntiSlop('<input placeholder="Email address"><p>Book a table in two taps.</p>').clean, true);
  assert.equal(auditAntiSlop('<p>Unlock the power of a seamless experience.</p>').clean, false);
  assert.equal(auditAntiSlop('<h2>TODO: write headline</h2>').clean, false);
});

test('schema validation: types, enums, defaults, required, unknown properties', () => {
  const tool = TOOLS.find((t) => t.name === 'di_check_contrast')!;
  const ok = validateInput({ pairs: [{ foreground: '#000000', background: '#FFFFFF' }] }, tool.inputSchema);
  assert.equal(ok.ok, true);
  assert.equal((ok.value as { level: string }).level, 'AA');
  const bad = validateInput({ pairs: [{ foreground: 'red' }], extra: 1 }, tool.inputSchema);
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.includes('background is required')));
  assert.ok(bad.errors.some((e) => e.includes('extra')));
});

test('tool schemas export to OpenAI, Anthropic, Gemini and OpenAPI dialects', () => {
  const oa = toOpenAITools();
  assert.ok(oa.every((t) => t.type === 'function' && /^[a-zA-Z0-9_-]{1,64}$/.test(t.function.name)));
  assert.ok(toAnthropicTools().every((t) => t.input_schema.type === 'object'));
  const gem = toGeminiTools()[0].functionDeclarations;
  assert.ok(gem.every((d) => !JSON.stringify(d.parameters).includes('additionalProperties')));
  const spec = toOpenAPI('https://example.test', { auth: true, caller: { transport: 'rest', remote: true } }) as { paths: Record<string, unknown> };
  assert.ok(Object.keys(spec.paths).length <= 30, 'custom GPT Actions allow at most 30 operations');
  assert.ok(!Object.keys(spec.paths).some((p) => p.endsWith('di_run_skill_script')), 'local-only tools never appear in remote specs');
});

test('MCP protocol: dual-era handshake, discovery, errors and tool calls (in-process)', async () => {
  const { rt, dir } = tempRuntime();
  try {
    const proto = new McpProtocol(rt, { transport: 'mcp-stdio', remote: false });
    const meta = { 'io.modelcontextprotocol/protocolVersion': '2026-07-28', 'io.modelcontextprotocol/clientCapabilities': {} };
    const init = await proto.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '1' } } }, {});
    assert.equal(init?.result?.protocolVersion, '2024-11-05');
    const unknownLegacy = await proto.handle({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } }, {});
    assert.equal(unknownLegacy?.result?.protocolVersion, '2025-11-25');
    const disc = await proto.handle({ jsonrpc: '2.0', id: 3, method: 'server/discover', params: { _meta: meta } }, {});
    assert.equal(disc?.result?.resultType, 'complete');
    assert.ok((disc?.result?.supportedVersions as string[]).includes('2026-07-28'));
    assert.equal(typeof disc?.result?.ttlMs, 'number');
    const bad = await proto.handle({ jsonrpc: '2.0', id: 4, method: 'tools/list', params: { _meta: { ...meta, 'io.modelcontextprotocol/protocolVersion': '1999-01-01' } } }, {});
    assert.equal(bad?.error?.code, -32022);
    const call = await proto.handle({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { _meta: meta, name: 'di_check_contrast', arguments: { pairs: [{ foreground: '#767676', background: '#FFFFFF' }] } } }, {});
    assert.equal(call?.result?.isError, false);
    assert.equal(call?.result?.resultType, 'complete');
    const unknownTool = await proto.handle({ jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'nope', arguments: {} } }, {});
    assert.equal(unknownTool?.error?.code, -32602);
    assert.equal(await proto.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }, {}), null);
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MCP stdio server answers from a foreign working directory and keeps stdout protocol-clean', async () => {
  const child = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(ROOT, 'src', 'mcp.ts')], { cwd: os.tmpdir(), stdio: ['pipe', 'pipe', 'pipe'] });
  const lines: string[] = [];
  let buf = '';
  child.stdout.on('data', (d) => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      lines.push(buf.slice(0, i));
      buf = buf.slice(i + 1);
    }
  });
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' })}\n`);
  for (let i = 0; i < 100 && lines.length < 2; i++) await new Promise((r) => setTimeout(r, 100));
  child.stdin.end();
  await new Promise((r) => child.on('exit', r));
  assert.equal(lines.length, 2);
  const parsed = lines.map((l) => JSON.parse(l));
  assert.equal(parsed[0].result.serverInfo.name, 'design-intelligence');
  assert.ok(parsed[1].result.tools.length >= 20);
});

/** Minimal OpenAI-compatible server that scripts one tool call, then a final answer, and records requests. */
function mockOpenAI(): Promise<{ url: string; requests: Array<Record<string, unknown>>; close: () => void }> {
  const requests: Array<Record<string, unknown>> = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      if (req.url?.endsWith('/models')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ object: 'list', data: [{ id: 'mock-chat-1', object: 'model' }] }));
        return;
      }
      const json = JSON.parse(body) as { messages: Array<{ role: string }> };
      requests.push(json);
      const done = json.messages.some((m) => m.role === 'tool');
      const message = done
        ? { role: 'assistant', content: 'Checked: #777777 on white is 4.48:1, just below AA.' }
        : { role: 'assistant', content: null, reasoning_content: 'I should call the contrast tool.', tool_calls: [{ id: 'call_1', type: 'function', function: { name: 'di_check_contrast', arguments: JSON.stringify({ pairs: [{ foreground: '#777777', background: '#FFFFFF' }] }) } }] };
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'cmpl', object: 'chat.completion', created: 1, model: 'mock-chat-1', choices: [{ index: 0, message, finish_reason: done ? 'stop' : 'tool_calls' }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } }));
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}/v1`, requests, close: () => server.close() })));
}

/** Minimal Anthropic Messages API server with the same script. */
function mockAnthropic(): Promise<{ url: string; requests: Array<Record<string, unknown>>; close: () => void }> {
  const requests: Array<Record<string, unknown>> = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      const json = JSON.parse(body) as { messages: Array<{ role: string; content: unknown }> };
      requests.push(json);
      const last = json.messages[json.messages.length - 1];
      const done = Array.isArray(last.content) && (last.content as Array<{ type: string }>).some((b) => b.type === 'tool_result');
      const content = done
        ? [{ type: 'text', text: 'Contrast checked.' }]
        : [{ type: 'text', text: 'Let me check.' }, { type: 'tool_use', id: 'toolu_1', name: 'di_check_contrast', input: { pairs: [{ foreground: '#777777', background: '#FFFFFF' }] } }];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'mock-claude', content, stop_reason: done ? 'end_turn' : 'tool_use', stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 } }));
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, requests, close: () => server.close() })));
}

test('agent loop works over the OpenAI-compatible protocol (DeepSeek/GLM/Qwen/Kimi/Ollama/…) incl. reasoning replay', async () => {
  const mock = await mockOpenAI();
  const { rt, dir } = tempRuntime();
  try {
    const provider = resolveProvider({ provider: 'custom', baseURL: mock.url, apiKey: 'test' }, { DI_LLM_KIND: 'openai' } as NodeJS.ProcessEnv)!;
    const run = await runAgent({ rt, llm: new LLMClient(provider), goal: 'Is #777777 on white accessible?', maxTurns: 4 });
    assert.equal(run.stoppedBecause, 'done');
    assert.equal(run.steps[0].tool, 'di_check_contrast');
    assert.equal(run.steps[0].ok, true);
    assert.match(run.finalText, /4\.48/);
    const second = mock.requests[1] as { messages: Array<{ role: string; tool_call_id?: string; reasoning_content?: string; tool_calls?: unknown[] }>; tools: unknown[] };
    assert.ok(second.tools.length > 5, 'DI tools are sent as OpenAI functions');
    const assistant = second.messages.find((m) => m.role === 'assistant')!;
    assert.equal(assistant.reasoning_content, 'I should call the contrast tool.', 'reasoning_content is replayed for thinking-mode providers');
    assert.equal(second.messages.find((m) => m.role === 'tool')?.tool_call_id, 'call_1');
  } finally {
    mock.close();
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('agent loop works over the Anthropic protocol with verbatim assistant replay and grouped tool results', async () => {
  const mock = await mockAnthropic();
  const { rt, dir } = tempRuntime();
  try {
    const provider = resolveProvider({ provider: 'custom', baseURL: mock.url, apiKey: 'test', model: 'mock-claude' }, { DI_LLM_KIND: 'anthropic' } as NodeJS.ProcessEnv)!;
    const run = await runAgent({ rt, llm: new LLMClient(provider), goal: 'Check #777777 on white', maxTurns: 4 });
    assert.equal(run.stoppedBecause, 'done');
    assert.equal(run.steps[0].ok, true);
    const second = mock.requests[1] as { messages: Array<{ role: string; content: Array<{ type: string; tool_use_id?: string; id?: string }> }>; tools: Array<{ input_schema: unknown }> };
    assert.ok(second.tools.every((t) => t.input_schema));
    const assistant = second.messages[1];
    assert.deepEqual(assistant.content.map((b) => b.type), ['text', 'tool_use'], 'assistant content is replayed unchanged');
    const toolResults = second.messages[2].content;
    assert.equal(toolResults[0].type, 'tool_result');
    assert.equal(toolResults[0].tool_use_id, 'toolu_1');
  } finally {
    mock.close();
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('provider registry: opt-in only, 30+ providers, never auto-enables from stray keys', () => {
  assert.ok(PROVIDERS.length >= 30);
  for (const id of ['anthropic', 'openai', 'google', 'deepseek', 'zai', 'zhipu', 'qwen', 'moonshot', 'mistral', 'xai', 'groq', 'openrouter', 'ollama', 'lmstudio']) assert.ok(PROVIDERS.some((p) => p.id === id), id);
  assert.equal(resolveProvider({}, { OPENAI_API_KEY: 'sk-x' } as NodeJS.ProcessEnv), undefined, 'a key alone must not enable an LLM');
  assert.equal(resolveProvider({}, { DI_LLM_PROVIDER: 'auto', DEEPSEEK_API_KEY: 'k' } as NodeJS.ProcessEnv)?.def.id, 'deepseek');
  assert.equal(resolveProvider({}, { DI_LLM_PROVIDER: 'auto', GITHUB_TOKEN: 'g', HF_TOKEN: 'h' } as NodeJS.ProcessEnv), undefined, 'general-purpose tokens are never used for inference');
  assert.throws(() => resolveProvider({}, { DI_LLM_PROVIDER: 'openai' } as NodeJS.ProcessEnv), /no API key/);
  assert.deepEqual(extractJson('Here:\n```json\n{"a":1,}\n```'), { a: 1 });
});

test('privacy: secrets and home paths are redacted from anything sent out', () => {
  const home = os.homedir();
  const out = redactSecrets(`key sk-ant-abc123def456ghi789jkl012 and ghp_${'a'.repeat(36)} at ${path.join(home, 'secret', 'file.txt')}`, { DI_TEST_TOKEN: 'super-secret-value-123' } as NodeJS.ProcessEnv);
  assert.ok(!out.includes('sk-ant-abc123'));
  assert.ok(!out.includes('ghp_'));
  assert.ok(!out.includes(home));
  assert.equal(redactSecrets('token super-secret-value-123', { DI_TEST_TOKEN: 'super-secret-value-123' } as NodeJS.ProcessEnv), 'token [REDACTED]');
});

test('file access is confined: remote callers cannot escape the output folder', () => {
  const { rt, dir } = tempRuntime();
  try {
    fs.writeFileSync(path.join(rt.config.outputDir, 'ok.html'), '<html></html>');
    assert.ok(rt.safePath('ok.html', { transport: 'rest', remote: true }).endsWith('ok.html'));
    assert.throws(() => rt.safePath(path.join(ROOT, 'package.json'), { transport: 'rest', remote: true }));
    assert.throws(() => rt.safePath('../../package.json', { transport: 'rest', remote: true }));
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('end-to-end: agent-supplied copy is rendered, audited, exported (requires a local Chromium browser)', { skip: !browserAvailable() }, async () => {
  const { rt, dir } = tempRuntime();
  try {
    const res = await invokeTool(
      'di_design_project',
      { brief: 'Kite — a kite-surf school in Tarifa. Bold and energetic. Landing page, social campaign and a motion title card.', use_llm: false, motion_templates: ['logo-sting'], content: { heroHeadline: 'Fly the Levante with us.', heroSubhead: 'Small-group kite lessons on Tarifa’s widest beach, with IKO-certified instructors and radio helmets.' } },
      { rt, caller: { transport: 'cli', remote: false } }
    );
    assert.equal(res.isError, undefined);
    const data = res.data as { outputDir: string; qa: Array<{ score: number; passed: boolean }>; deliverables: Array<{ kind: string; files: string[] }> };
    const out = path.join(rt.config.outputDir, data.outputDir);
    const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
    assert.ok(html.includes('Fly the Levante with us.'), 'agent copy rendered');
    assert.ok(data.qa.every((q) => q.passed && q.score >= 90), JSON.stringify(data.qa));
    assert.ok(fs.readdirSync(path.join(out, 'social')).filter((f) => f.endsWith('.png')).length >= 7);
    // Motion graphics: a verified H.264 MP4 (faststart) plus its poster frame.
    const motionNotes = data.deliverables.filter((d) => d.kind === 'motion');
    assert.ok(motionNotes.some((d) => d.files.some((f) => f.endsWith('logo-sting.mp4'))), JSON.stringify(motionNotes));
    const mp4 = fs.readFileSync(path.join(out, 'motion', 'logo-sting.mp4'));
    assert.equal(mp4.toString('ascii', 4, 8), 'ftyp');
    assert.ok(mp4.indexOf(Buffer.from('moov')) < mp4.indexOf(Buffer.from('mdat')), 'faststart');
    assert.ok(fs.existsSync(path.join(out, 'motion', 'logo-sting-poster.jpg')));
    // Motion runtime + pause control ship with the page; the logo marquee is pausable.
    assert.ok(fs.readFileSync(path.join(out, 'assets', 'app.js'), 'utf8').includes('di-motion-paused'));
    for (const f of ['tokens/tokens.json', 'tokens/tailwind.theme.css', 'tokens/DITokens.swift', 'review.html', 'manifest.json']) assert.ok(fs.existsSync(path.join(out, f)), f);
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('auto-remediation improves a defective page in a real browser', { skip: !browserAvailable() }, async () => {
  const { rt, dir } = tempRuntime();
  try {
    const page = path.join(rt.config.outputDir, 'broken.html');
    fs.writeFileSync(page, '<!DOCTYPE html><html><head><title>t</title><style>body{margin:0;font-family:sans-serif}.low{color:#aaa}.t{width:16px;height:16px;padding:0}.w{width:1500px;height:10px}</style></head><body><main><h1>Broken</h1><p class="low">Low contrast copy that fails.</p><button class="t" aria-label="close">x</button><div class="w"></div></main></body></html>');
    const res = await invokeTool('di_fix_design', { target: page }, { rt, caller: { transport: 'cli', remote: false } });
    const data = res.data as { before: number; after: number; applied: string[]; output: string };
    assert.ok(data.after > data.before, `${data.before} -> ${data.after}`);
    assert.ok(data.applied.some((a) => a.startsWith('Contrast')));
    assert.ok(fs.existsSync(data.output) && data.output.endsWith('.fixed.html'), 'original preserved, fixed copy written');
  } finally {
    rt.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
