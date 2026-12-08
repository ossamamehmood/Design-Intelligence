/** DI's learning model ranking: prior, daily measurements, live results and exploration. No network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { rankForDesign, rankModel, recordRun, speedPoints } from '../lib/modelRank';
import { useCatalog } from '../lib/freePool';

const c = (provider: string, model: string) => ({ provider: { id: provider }, model });

test('speed earns points and slowness costs them', () => {
  assert.ok(speedPoints(8) > speedPoints(25));
  assert.ok(speedPoints(25) > speedPoints(75));
});

test('a known good designer starts ahead of an unknown model, a small model last', () => {
  const order = rankForDesign([c('blockrun', 'poolside/laguna-xs-2.1'), c('x', 'mystery-model'), c('kilo', 'baidu/ernie-5.5-flash-preview:free')], 'social').map((x) => x.model);
  assert.deepEqual(order, ['baidu/ernie-5.5-flash-preview:free', 'mystery-model', 'poolside/laguna-xs-2.1']);
});

test('live failures push a model down within a few runs, successes bring a fast one up', () => {
  const now = Date.now();
  for (let i = 0; i < 4; i++) recordRun('kilo:baidu/ernie-5.5-flash-preview:free', 'poster', { ok: false, ms: 90_000 });
  for (let i = 0; i < 4; i++) recordRun('ovh:qwen3.6-27b', 'poster', { ok: true, q: 92, ms: 9_000 });
  const ernie = rankModel('kilo', 'baidu/ernie-5.5-flash-preview:free', 'poster', 0, now).total;
  const qwen = rankModel('ovh', 'Qwen3.6-27B', 'poster', 0, now).total;
  assert.ok(qwen > ernie, `qwen ${qwen} should beat ernie ${ernie} after live results`);
});

test('daily measurements count, fresh ones most, and a measured failure sinks a model', () => {
  const now = Date.parse('2026-12-05T12:00:00Z');
  useCatalog({ updatedAt: '2099-01-01T00:00:00Z', models: {
    'p:fast-good': { ok: true, testedAt: '2026-12-05T06:00:00Z', kinds: { landing: { quality: 92, seconds: 11 } } },
    'p:slow-good': { ok: true, testedAt: '2026-12-05T06:00:00Z', kinds: { landing: { quality: 92, seconds: 95 } } },
    'p:broken': { ok: false, testedAt: '2026-12-05T06:00:00Z', kinds: { landing: { error: 'no content' } } },
  } } as never);
  const s = (m: string) => rankModel('p', m, 'landing', 0, now);
  assert.ok(s('fast-good').total > s('slow-good').total);
  assert.ok(s('slow-good').total > s('broken').total);
  assert.ok(s('broken').measured < 0);
});

test('learned bonus from everyone\'s events moves the order', () => {
  const base = rankModel('z', 'unknown-a', 'social').total;
  assert.ok(rankModel('z', 'unknown-a', 'social', 4).total > base);
  assert.ok(rankModel('z', 'unknown-a', 'social', -4).total < base);
});

test('three directions get three different macrostructures and variance levels', async () => {
  const { tasteDials } = await import('../lib/prompt');
  for (const k of [{ height: 1350 }, { height: null }]) {
    const d = ['A', 'B', 'C'].map((id) => tasteDials(k as never, 'Halden Ceramics', id));
    assert.equal(new Set(d.map((x) => x.macro)).size, 3);
    assert.deepEqual(d.map((x) => x.variance.n), [5, 7, 9]);
  }
});

test('a model measured far below the rest never takes a race lane while a stronger one is free', async () => {
  const { isWeakModel } = await import('../lib/modelRank');
  assert.equal(isWeakModel('chat-at', 'default', 'social'), true);
  assert.equal(isWeakModel('chat-at', 'default', 'landing'), true);
  assert.equal(isWeakModel('ovh', 'Qwen3.5-397B', 'landing'), false);
  const route = (await import('node:fs')).readFileSync(new URL('../app/api/generate/route.ts', import.meta.url), 'utf8');
  assert.match(route, /isWeakModel\(c\.provider\.id, c\.model, kind\.id\)/);
});

test('an older model that wrote empty pages on di-bench is a fallback only', async () => {
  const { isWeakModel } = await import('../lib/modelRank');
  assert.equal(isWeakModel('ovh', 'Meta-Llama-3_3-70B-Instruct', 'landing'), true);
});
