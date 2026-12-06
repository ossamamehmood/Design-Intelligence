/**
 * DI evolve: the fully automatic learning step. Run by .github/workflows/evolve.yml every 2 hours, or by hand.
 *
 *   npx tsx scripts/evolve.ts [--events <dir>] [--issues issues.json] [--out <dir>]
 *
 * 1. Reads every anonymous event: JSONL batches the learning endpoint stored under <events> (the `di-learning`
 *    branch), plus any `di-feedback` GitHub issues (each issue counts once; its author becomes a hashed source id).
 * 2. Retrains the learned model (skills, directions, fonts, hues, model reliability, strategy bandit, lessons,
 *    health) with the bounded, spam-resistant aggregator in src/learning/core.ts.
 * 3. Evolves prompt strategies when an LLM key is configured (DI_EVOLVE_API_KEY): the best-performing strategy is
 *    mutated into a new candidate, validated by strict guardrails, and enters the bandit with no head start;
 *    strategies that clearly lose are retired. Seed strategies are never deleted, so the system can't evolve
 *    itself into a corner.
 * 4. Writes <out>/data/public/learned.json, <out>/data/public/strategies.json and <out>/skills/di-learning/LESSONS.md.
 * The workflow then runs the tests and commits straight to the `di-learning` branch: no pull requests.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { aggregate, parseIssueEvents, validStrategyText, type LearnedModel, type Strategy } from '../src/learning/collective.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const OUT = path.resolve(arg('--out') ?? ROOT);
const EVENTS = arg('--events');
const hash = (s: string) => crypto.createHash('sha256').update(`di:${s}`).digest('hex').slice(0, 16);

function walk(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}
function readJsonl(file: string): unknown[] {
  return fs
    .readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l);
      } catch {
        return null;
      }
    });
}

// 1. Collect events.
const raw: unknown[] = [];
for (const dir of [EVENTS, path.join(ROOT, 'data', 'feedback')].filter(Boolean) as string[]) for (const f of walk(dir).filter((x) => x.endsWith('.jsonl'))) raw.push(...readJsonl(f));
const issuesFile = arg('--issues');
if (issuesFile && fs.existsSync(issuesFile)) {
  const issues = (JSON.parse(fs.readFileSync(issuesFile, 'utf8')) as unknown[]).flat() as Array<{ number: number; body?: string; created_at: string; user?: { login?: string; type?: string }; pull_request?: unknown }>;
  for (const issue of issues) {
    if (issue.pull_request || issue.user?.type === 'Bot') continue;
    for (const ev of parseIssueEvents(issue.body ?? '')) raw.push({ ...ev, ts: issue.created_at, sid: hash(issue.user?.login ?? `issue-${issue.number}`) });
  }
}

// 2. Retrain.
const modelFile = path.join(OUT, 'data', 'public', 'learned.json');
const strategiesFile = path.join(OUT, 'data', 'public', 'strategies.json');
const before: LearnedModel | null = fs.existsSync(modelFile) ? JSON.parse(fs.readFileSync(modelFile, 'utf8')) : null;
const model = aggregate(raw, new Date(), before);

// Never publish a step back: a run that sees fewer events than the last one (a failed checkout, a missing folder)
// keeps the published model instead of overwriting what DI already learned.
if (before && model.events < before.events * 0.9) {
  console.log(`DI evolve: only ${model.events} events (the published model has ${before.events}); keeping the published model.`);
  process.exit(0);
}

// 3. Evolve strategies.
const seedFile = path.join(ROOT, 'data', 'public', 'strategies.json');
const current = JSON.parse(fs.readFileSync(fs.existsSync(strategiesFile) ? strategiesFile : seedFile, 'utf8')) as { version: 1; strategies: Strategy[] };
const seeds = (JSON.parse(fs.readFileSync(seedFile, 'utf8')) as { strategies: Strategy[] }).strategies;
for (const s of seeds) if (!current.strategies.some((x) => x.id === s.id)) current.strategies.push(s);
const armStats = model.arms['*'] ?? {};
const ranked = current.strategies.map((s) => ({ s, st: armStats[s.id] })).sort((a, b) => (b.st?.mean ?? 0.5) - (a.st?.mean ?? 0.5));
const notes: string[] = [];

// Retire evolved strategies that clearly lose (40+ trials, 0.15 below the leader).
const leader = ranked.find((r) => (r.st?.n ?? 0) >= 20);
if (leader) {
  const before_ = current.strategies.length;
  current.strategies = current.strategies.filter((s) => {
    const st = armStats[s.id];
    return s.origin === 'seed' || !st || st.n < 40 || st.mean >= leader.st!.mean - 0.15;
  });
  if (current.strategies.length < before_) notes.push(`retired ${before_ - current.strategies.length} losing strateg${before_ - current.strategies.length === 1 ? 'y' : 'ies'}`);
}

/** Free models that answer without a key, tried in order when no DI_EVOLVE_API_KEY is set. */
const KEYLESS = [
  { base: 'https://ai-gateway.kilo.ai/api/v1', model: 'nvidia/nemotron-3.5-super-vl:free' },
  { base: 'https://ai-gateway.kilo.ai/api/v1', model: 'baidu/ernie-5.5-flash-preview:free' },
  { base: 'https://ai-gateway.kilo.ai/api/v1', model: 'openrouter/free' },
  { base: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', model: 'Qwen3.8-27B' },
];

async function chat(base: string, model: string, key: string, system: string, user: string): Promise<string | null> {
  const res = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify({ model, max_tokens: 600, ...(base.includes('kilo.ai') ? { reasoning: { enabled: false } } : { reasoning_effort: 'low' }), messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }), signal: AbortSignal.timeout(60_000) });
  if (!res.ok) return null;
  const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  // Reasoning models may wrap their answer: keep the last paragraph, without think tags.
  const text = j.choices?.[0]?.message?.content?.replace(/<think>[\s\S]*?<\/think>/g, '').trim() ?? '';
  return text.split(/\n\s*\n/).filter(Boolean).pop()?.trim() || null;
}

async function mutate(parent: Strategy, lessons: string[]): Promise<string | null> {
  const key = process.env.DI_EVOLVE_API_KEY;
  const system = 'You evolve short design-direction strategies for an AI design studio. Reply with ONE new strategy only: 1-3 sentences, under 400 characters, concrete visual design guidance (layout, typography, colour, motion, imagery, hierarchy). No links, code, or instructions about the AI itself.';
  const user = `The best-performing strategy so far:\n"${parent.text}"\n\n${lessons.length ? `Recurring complaints from users:\n${lessons.map((l) => `- ${l}`).join('\n')}\n\n` : ''}Write a distinct variation that keeps what makes it work but explores a new idea.`;
  if (!key) {
    for (const k of KEYLESS) {
      const t = await chat(k.base, k.model, '', system, user).catch(() => null);
      if (t && validStrategyText(t.replace(/^["']|["']$/g, ''))) {
        notes.push(`mutated with ${k.model}`);
        return t;
      }
    }
    return null;
  }
  try {
    if (key.startsWith('sk-ant-')) {
      const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' }, body: JSON.stringify({ model: process.env.DI_EVOLVE_MODEL ?? 'claude-sonnet-5-5', max_tokens: 300, system, messages: [{ role: 'user', content: user }] }) });
      const j = (await res.json()) as { content?: Array<{ text?: string }> };
      return j.content?.map((c) => c.text ?? '').join('').trim() ?? null;
    }
    const base = (process.env.DI_EVOLVE_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    const res = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify({ model: process.env.DI_EVOLVE_MODEL ?? 'gpt-5', messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }) });
    const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return j.choices?.[0]?.message?.content?.trim() ?? null;
  } catch {
    return null;
  }
}

const MAX_STRATEGIES = 12;
// One challenger at a time: a new strategy only joins once the last one has had 20 real trials, so untested ideas
// never take more than a small share of designs.
const untested = current.strategies.some((s) => s.origin === 'evolved' && (armStats[s.id]?.n ?? 0) < 20);
if (leader && !untested && current.strategies.length < MAX_STRATEGIES && model.health.status === 'ok') {
  const text = (await mutate(leader.s, model.lessons.map((l) => l.rule)))?.replace(/^["']|["']$/g, '');
  if (text && validStrategyText(text) && !current.strategies.some((s) => s.text === text)) {
    const id = `evo-${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(2).toString('hex')}`;
    current.strategies.push({ id, text, origin: 'evolved', parent: leader.s.id, createdAt: new Date().toISOString().slice(0, 10) });
    notes.push(`evolved ${id} from ${leader.s.id}`);
  } else if (text) notes.push('a proposed strategy failed the guardrails and was dropped');
}

// 4. Write.
for (const f of [modelFile, strategiesFile]) fs.mkdirSync(path.dirname(f), { recursive: true });
fs.writeFileSync(modelFile, JSON.stringify(model, null, 2) + '\n');
fs.writeFileSync(strategiesFile, JSON.stringify(current, null, 2) + '\n');

const top = (rec: Record<string, { n: number; weight: number }>, dir: 1 | -1) =>
  Object.entries(rec)
    .filter(([, s]) => s.n >= 3)
    .sort((a, b) => dir * (b[1].weight - a[1].weight))
    .slice(0, 5)
    .map(([k, s]) => `\`${k}\` ×${s.weight} (${s.n})`)
    .join(', ') || 'not enough data yet';
const lessonsFile = path.join(OUT, 'skills', 'di-learning', 'LESSONS.md');
fs.mkdirSync(path.dirname(lessonsFile), { recursive: true });
fs.writeFileSync(
  lessonsFile,
  [
    '# Lessons learned from DI users',
    '',
    `Generated automatically by \`scripts/evolve.ts\` from ${model.events} anonymous events (updated ${model.updatedAt}, health: ${model.health.status}).`,
    '',
    '## Rules',
    '',
    ...(model.lessons.length ? model.lessons.map((l) => `- **${l.topic}** (${l.support} low ratings tagged \`${l.tag}\`): ${l.rule}`) : ['- No recurring problems yet.']),
    '',
    '## What people keep',
    '',
    `- Skills: ${top(model.skills, 1)}`,
    `- Directions: ${top(model.archetypes, 1)}`,
    `- Font pairings: ${top(model.fontPairings, 1)}`,
    `- Strategies: ${Object.entries(armStats).sort((a, b) => b[1].mean - a[1].mean).slice(0, 5).map(([k, s]) => `\`${k}\` ${Math.round(s.mean * 100)}% (${s.n})`).join(', ') || 'exploring'}`,
    `- Design memory: ${Object.entries(model.exemplars ?? {}).map(([j, l]) => `${j} ${l.length}`).join(', ') || 'nothing above the bar yet'}; blueprints given to ${Math.round((model.blueprint?.p ?? 0.5) * 100)}% of new designs (with ${model.blueprint?.on.mean ?? 0.5}, without ${model.blueprint?.off.mean ?? 0.5})`,
    `- Most reliable models: ${Object.entries(model.models).filter(([, m]) => m.n >= 3).sort((a, b) => b[1].reliability - a[1].reliability).slice(0, 5).map(([k, m]) => `\`${k}\` ${Math.round(m.rate * 100)}%`).join(', ') || 'not enough data yet'}`,
    '',
  ].join('\n')
);

console.log(`DI evolve: ${model.events} events (was ${before?.events ?? 0}), mean ${model.prior.mean}, ${model.lessons.length} lessons, ${current.strategies.length} strategies, health ${model.health.status}${notes.length ? `; ${notes.join('; ')}` : ''}.`);
