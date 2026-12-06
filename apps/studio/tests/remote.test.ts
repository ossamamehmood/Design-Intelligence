// The remote MCP server and the REST door: protocol handling, tool listing and the rules tool. The design tool itself
// calls models, so it is exercised by hand (see /connect), not here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleRpc, DI_SERVER } from '../lib/mcpServer';
import { FORMATS, designRules, studioLink } from '../lib/remote';
import { buildStep, STEPS } from '../components/studio/BuildStage';

const req = new Request('https://di.test/api/mcp', { method: 'POST' });
const call = (method: string, params?: Record<string, unknown>, id: number | string = 1) => handleRpc({ jsonrpc: '2.0', id, method, params }, req);

test('initialize echoes a supported protocol version and falls back to the newest for unknown ones', async () => {
  const a = (await call('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } })) as any;
  assert.equal(a.result.protocolVersion, '2025-03-26');
  assert.equal(a.result.serverInfo.name, DI_SERVER.name);
  assert.ok(a.result.capabilities.tools);
  assert.match(a.result.instructions, /design/);
  const b = (await call('initialize', { protocolVersion: '1999-01-01' })) as any;
  assert.equal(b.result.protocolVersion, '2025-11-25');
});

test('notifications get no answer', async () => {
  assert.equal(await handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' }, req), null);
});

test('tools/list offers design, refine_design, list_formats and design_rules with valid schemas', async () => {
  const r = (await call('tools/list')) as any;
  const names = r.result.tools.map((t: any) => t.name);
  assert.deepEqual(names, ['design', 'refine_design', 'list_formats', 'design_rules']);
  for (const t of r.result.tools) {
    assert.equal(t.inputSchema.type, 'object');
    assert.ok(t.description.length > 20);
  }
  const design = r.result.tools[0];
  assert.deepEqual(design.inputSchema.required, ['brief']);
  assert.deepEqual(design.inputSchema.properties.format.enum, FORMATS.map((f) => f.id));
});

test('list_formats and design_rules answer without calling a model', async () => {
  const f = (await call('tools/call', { name: 'list_formats', arguments: {} })) as any;
  assert.match(f.result.content[0].text, /landing/);
  assert.ok(f.result.structuredContent.formats.length >= 10);
  const d = (await call('tools/call', { name: 'design_rules', arguments: { format: 'poster' } })) as any;
  assert.ok(d.result.content[0].text.length > 400);
});

test('unknown tools, methods and bad versions return JSON-RPC errors', async () => {
  const t = (await call('tools/call', { name: 'nope', arguments: {} })) as any;
  assert.equal(t.error.code, -32602);
  const m = (await call('does/not/exist')) as any;
  assert.equal(m.error.code, -32601);
  const v = (await call('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2099-01-01' } })) as any;
  assert.equal(v.error.code, -32022);
  const ok = (await call('tools/list', { _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } })) as any;
  assert.equal(ok.result.resultType, 'complete');
});

test('refine_design without HTML is a tool error, not a crash', async () => {
  const r = (await call('tools/call', { name: 'refine_design', arguments: { html: '', instruction: '' } })) as any;
  assert.equal(r.result.isError, true);
});

test('prompts point at the design tool with the right format', async () => {
  const r = (await call('prompts/get', { name: 'design_social_post', arguments: { about: 'A bakery opening' } })) as any;
  assert.match(r.result.messages[0].content.text, /format "social".*A bakery opening/);
});

test('design rules differ by format and always carry the truth rule', () => {
  const landing = designRules('landing');
  const poster = designRules('poster');
  assert.notEqual(landing, poster);
  for (const r of [landing, poster, designRules(undefined)]) assert.match(r, /fact|invent|made-up/i);
});

test('studio links carry the format and brief', () => {
  const u = new URL(studioLink('poster', 'Jazz night'));
  assert.ok(u.pathname.startsWith('/studio'));
  assert.ok(u.toString().includes('poster'));
  assert.ok(decodeURIComponent(u.toString()).includes('Jazz night'));
});

test('the build screen never claims to be checking while the model is still writing', () => {
  assert.equal(buildStep({ plan: false, model: false, chars: 0, kind: 'landing' }).step, 0);
  assert.equal(buildStep({ plan: true, model: true, chars: 0, kind: 'landing' }).step, 2);
  let last = 0;
  for (let c = 500; c < 60000; c += 500) {
    const s = buildStep({ plan: true, model: true, chars: c, kind: 'landing' });
    assert.ok(s.progress >= last, 'progress only moves forward');
    assert.ok(s.progress < 1);
    last = s.progress;
  }
  assert.ok(buildStep({ plan: true, model: true, chars: 200000, kind: 'social' }).step < STEPS.length - 1, 'never "checking" while writing');
  assert.deepEqual(buildStep({ plan: true, model: true, chars: 10, kind: 'social', done: true }), { step: STEPS.length, progress: 1 });
});

test('the critic is told about photos that are still loading, and only then', async () => {
  const { criticPrompt } = await import('../lib/critic');
  assert.doesNotMatch(criticPrompt('A poster'), /still loading/);
  assert.match(criticPrompt('A poster', 2), /2 photo areas are still loading/);
  assert.match(criticPrompt(undefined, 1), /1 photo area is still loading/);
  assert.doesNotMatch(criticPrompt('A poster', Number.NaN), /still loading/);
});
