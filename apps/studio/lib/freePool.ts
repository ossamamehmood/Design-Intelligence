/**
 * DI's built-in free model pool: designs work with zero setup, for every visitor, with no key.
 *
 * Two layers, both invisible to visitors:
 *  1. Keyless providers that answer anonymously (Kilo Gateway, OVHcloud AI Endpoints, Pollinations, LLM7, ch.at).
 *     Their free models are discovered live, so new free models join the day they appear.
 *  2. Optional free-tier keys the site owner adds as environment variables (several per provider allowed,
 *     comma-separated). They raise limits; nothing needs them.
 *
 * Every request is matched to models that suit the job (see `Task`): long pages go to models fast enough to finish
 * inside the time budget, refines to models whose context fits the current design, short graphics to the best
 * writer, and parallel directions spread across providers so no single free quota carries all three. Quality and
 * speed come from live measurements (lib/free-models.json, written by scripts/test-free-models.mjs and refreshed by
 * the evolve job) plus what DI learns from every real generation. Visitors who add their own keys go first.
 *
 *   Each provider's key variables sit on its entry in lib/providers.ts (`env`), e.g. GEMINI_API_KEY, GROQ_API_KEY,
 *   OPENROUTER_API_KEY, HF_TOKEN, POLLINATIONS_API_KEY (each may hold "key1,key2,..."). A new provider is one entry.
 *   DI_FREE_CUSTOM  extra OpenAI-compatible endpoints: "https://host/v1|key|model-a,model-b; ..." (e.g. your own Ollama)
 *   DI_FREE_DAILY_LIMIT  designs per visitor per day on the pool (default 60)
 *   DI_FREE_KEYLESS=off  no keyless providers   DI_FREE_DISABLE=ovh,llm7  switch off single keyless providers
 */
import measured from './free-models.json';
import { listModelsMeta } from './llm';
import { modelScore, PROVIDERS, providerById, type Candidate, type Provider } from './providers';

/** Providers the site owner can give the pool a key for: whichever carry `env` in lib/providers.ts. */
const ENV = () => PROVIDERS.filter((p) => p.env?.length).map((p) => ({ provider: p.id, vars: p.env! }));

/** Only models that are free on these providers' free tiers (keyed). Keyless providers carry their own `freeOnly`. */
const FREE_FILTER: Record<string, (id: string) => boolean> = {
  openrouter: (id) => /:free$/.test(id) || id === 'openrouter/free',
  kilo: (id) => /:free$/.test(id),
  gemini: (id) => /gemini-[\d.]+-(flash|pro)/i.test(id) && !/(image|tts|audio|live|embedding|thinking-exp)/i.test(id),
};

// ------------------------------------------------------------------------------------------ measured catalog

export interface Measured {
  ok: boolean; // completed a real design in the last test
  quality?: number; // 0..100, rendered audit + structure checks of real designs
  cps?: number; // output characters per second while streaming
  ttft?: number; // seconds to first visible token
  maxChars?: number; // longest single reply seen (before a continuation was needed)
  context?: number; // context window in tokens, when the provider reports it
  thinks?: boolean; // reasoning cannot be switched off
  error?: string; // why it failed, when it did
  testedAt?: string;
  kinds?: Record<string, { quality?: number; seconds?: number; error?: string }>; // per format, from the same test
}
export type Catalog = { updatedAt: string | null; models: Record<string, Measured> };
let catalog: Catalog = measured as Catalog;
/** Newer measurements (the evolve job's health check) replace the bundled ones without a deploy. */
export function useCatalog(c: Catalog | null | undefined) {
  if (c?.models && (!catalog.updatedAt || (c.updatedAt ?? '') > catalog.updatedAt)) catalog = c;
}
export const measuredFor = (provider: string, model: string): Measured | undefined => catalog.models[`${provider}:${model}`];

// ------------------------------------------------------------------------------------------------ the pool

export interface HouseKey {
  id: string; // house:<provider>:<n>  (never contains the key)
  provider: Provider;
  key: string;
}

export function houseKeys(): HouseKey[] {
  const out: HouseKey[] = [];
  for (const { provider, vars } of ENV()) {
    const p = providerById(provider);
    if (!p) continue;
    const keys = [...new Set(vars.flatMap((v) => (process.env[v] ?? '').split(',')).map((k) => k.trim()).filter(Boolean))];
    keys.forEach((key, n) => out.push({ id: `house:${provider}:${n + 1}`, provider: p, key }));
  }
  (process.env.DI_FREE_CUSTOM ?? '').split(';').map((x) => x.trim()).filter(Boolean).forEach((entry, n) => {
    const [baseUrl, key = '', models = ''] = entry.split('|').map((x) => x.trim());
    if (!/^https?:\/\//.test(baseUrl)) return;
    const base = providerById('custom')!;
    out.push({ id: `house:custom:${n + 1}`, provider: { ...base, name: 'Custom', baseUrl, defaults: models.split(',').map((m) => m.trim()).filter(Boolean) }, key });
  });
  if (process.env.DI_FREE_KEYLESS !== 'off') {
    const off = new Set((process.env.DI_FREE_DISABLE ?? '').split(',').map((x) => x.trim()).filter(Boolean));
    for (const p of PROVIDERS.filter((x) => x.keyless && !off.has(x.id))) out.push({ id: `house:${p.id}:open`, provider: p, key: '' });
  }
  return out;
}

const discovered = new Map<string, { at: number; models: Array<{ id: string; context?: number }> }>();

/** A provider's free models: live from its catalogue (cached 6 h), else the measured list, else defaults. */
async function modelsFor(h: HouseKey): Promise<Array<{ id: string; context?: number }>> {
  const cached = discovered.get(h.id);
  if (cached && Date.now() - cached.at < 6 * 3600_000) return cached.models;
  const known = Object.keys(catalog.models).filter((k) => k.startsWith(`${h.provider.id}:`)).map((k) => k.slice(h.provider.id.length + 1));
  let models = [...new Set([...known, ...h.provider.defaults])].map((id) => ({ id }));
  if (h.provider.id !== 'chat-at' && h.provider.id !== 'flm') {
    try {
      const all = await listModelsMeta(h.provider, h.key, h.provider.id === 'custom' ? h.provider.baseUrl : undefined, AbortSignal.timeout(4000));
      const freeOnly = h.provider.keyless && h.provider.freeOnly ? h.provider.freeOnly : FREE_FILTER[h.provider.id] ? (id: string) => FREE_FILTER[h.provider.id](id) : () => true;
      const free = all.filter((m) => freeOnly(m.id, m.meta) && (modelScore(m.id, h.provider) > 0 || measuredFor(h.provider.id, m.id)?.ok));
      if (free.length) models = free.map((m) => ({ id: m.id, context: m.context }));
    } catch {
      /* keep the measured list */
    }
  }
  discovered.set(h.id, { at: Date.now(), models });
  return models;
}

// --------------------------------------------------------------------------------------- choosing models

/** What a request needs, so the pool can pick models that will actually finish it well. */
export interface Task {
  kind: string;
  mode: 'generate' | 'refine';
  promptChars: number; // system + messages
  expectChars: number; // roughly how much HTML the reply will be
  oneCall?: boolean; // the reply must fit one call (composer content JSON is never continued)
  budgetMs: number; // time left for the whole request
}

/** Typical finished size of each format, in characters of HTML (measured from good designs). */
const EXPECT: Record<string, number> = { landing: 30000, deck: 34000, brand: 26000, system: 30000, app: 22000, dashboard: 24000, mobile: 22000, carousel: 20000, email: 14000, logo: 14000, motion: 12000, poster: 9000, social: 8000, story: 8000, thumbnail: 7000, linkpreview: 7000, cover: 8000, adset: 26000, infographic: 16000, appstore: 30000, flyer: 9000, card: 9000 };
export const expectedChars = (kind: string, mode: 'generate' | 'refine', htmlChars = 0) => (mode === 'refine' && htmlChars ? Math.round(htmlChars * 1.1) : EXPECT[kind] ?? 20000);

/** Unmeasured models: speed and quality guesses from the model name, so new free models still get a fair try. */
function prior(p: Provider, model: string): Required<Pick<Measured, 'quality' | 'cps' | 'ttft'>> {
  const s = modelScore(model, p); // ~10..45
  return { quality: Math.max(20, Math.min(70, s * 1.6)), cps: 200, ttft: 5 };
}

/** Expected seconds to finish this task on this model, including continuation calls and the provider's pacing. */
export function estimateSeconds(p: Provider, model: string, task: Task): number {
  const m = measuredFor(p.id, model);
  const pr = prior(p, model);
  const cps = m?.cps ?? pr.cps;
  const perCall = Math.min(m?.maxChars ?? Infinity, (p.maxOut ?? 16000) * 3.2);
  const calls = Math.max(1, Math.ceil(task.expectChars / perCall));
  const gaps = (calls - 1) * Math.max(0, (p.gapMs ?? 0) / 1000 - task.expectChars / calls / cps);
  return (m?.ttft ?? pr.ttft) * calls + task.expectChars / cps + gaps;
}

/** How well a (provider, model) suits a task: design quality first, then whether it finishes in time, then speed. */
export function fitScore(p: Provider, model: string, task: Task, context?: number): number {
  const m = measuredFor(p.id, model);
  if (m && !m.ok) return -1; // failed its last real test: only tried after everything else
  // It may pass short posts and fail long pages: judge it on this format when it was tested on it. A rate limit
  // says nothing about the model, so it does not count against it.
  const k = m?.kinds?.[task.kind];
  if (k?.error && !/\b(rate|429)\b/i.test(k.error)) return -1;
  if (p.maxPrompt && task.promptChars > p.maxPrompt) return -1;
  const ctx = context ?? m?.context;
  if (ctx && (task.promptChars + task.expectChars) / 3.4 > ctx) return -1;
  const quality = k?.quality ?? m?.quality ?? prior(p, model).quality;
  const secs = estimateSeconds(p, model, task);
  const budget = task.budgetMs / 1000;
  // Finishing matters more than polish: a model that can't finish in time loses most of its quality.
  const timeFit = secs <= budget * 0.6 ? 0 : secs <= budget * 0.9 ? -12 : -40;
  const speed = Math.max(0, 8 - secs / 30); // up to +8 for very fast models
  const unmeasured = m ? 0 : -6; // a measured model beats an equally promising guess
  // Every continuation call is another wait and another seam that can break: prefer models that write it in one go.
  const perCall = Math.min(m?.maxChars ?? Infinity, (p.maxOut ?? 16000) * 3.2);
  const seams = -3 * Math.max(0, Math.ceil(task.expectChars / perCall) - 2);
  // A reply that has to fit one call and can't is cut short: keep the model as a backup, behind those that fit.
  const short = task.oneCall && perCall < task.expectChars ? -30 : 0;
  // Community services come after the established ones unless they are clearly better.
  const trust = p.community ? -12 : 0;
  return quality + timeFit + speed + unmeasured + seams + short + trust;
}

// Pacing and cooldowns, per server instance. Anonymous tiers are limited per IP, so DI spaces its own calls.
const lastUse = new Map<string, number>();
const cooldown = new Map<string, number>();
const gapKey = (c: Candidate) => (c.provider.id === 'ovh' ? `${c.keyId}|${c.model}` : c.keyId);
export function markUsed(c: Candidate) {
  if (c.provider.gapMs) lastUse.set(gapKey(c), Date.now());
}
/** Milliseconds until this candidate may be called again without tripping its provider's per-IP limit. */
export function waitFor(c: Candidate, now = Date.now()): number {
  const g = c.provider.gapMs ? (lastUse.get(gapKey(c)) ?? 0) + c.provider.gapMs - now : 0;
  const cool = Math.max(cooldown.get(c.keyId) ?? 0, cooldown.get(`${c.keyId}|${c.model}`) ?? 0) - now;
  const open = c.keyId.startsWith('house:') ? (breakers.get(c.provider.id)?.openUntil ?? 0) - now : 0;
  return Math.max(0, g, cool, open);
}

// Circuit breakers, one per free provider. A provider that is down fails every model on it, so after a few
// outage-type failures in a row (server errors, network errors) the whole provider rests and the race moves to the
// others at once. Each new trip rests it longer (30 s, 1, 2, 4 minutes, up to 10). After a rest the next call is a
// probe: if it fails the breaker trips again straight away; the first success closes it and forgets the trips.
type Breaker = { fails: number; trips: number; openUntil: number; at: number };
const breakers = new Map<string, Breaker>();
const TRIP_AT = 3;
const OUTAGE = new Set(['server', 'network']);
export function reportFail(c: Candidate, kind: string, now = Date.now()) {
  if (!c.keyId.startsWith('house:') || !OUTAGE.has(kind)) return;
  const b = breakers.get(c.provider.id) ?? { fails: 0, trips: 0, openUntil: 0, at: 0 };
  if (now - b.at > 180_000 && !b.trips) b.fails = 0; // old blips are forgotten
  b.fails++;
  b.at = now;
  const probe = b.trips > 0 && now >= b.openUntil;
  if (b.fails >= TRIP_AT || probe) {
    b.trips++;
    b.openUntil = now + Math.min(600_000, 30_000 * 2 ** (b.trips - 1));
    b.fails = 0;
  }
  breakers.set(c.provider.id, b);
}
export function reportOk(c: Candidate) {
  if (c.keyId.startsWith('house:')) breakers.delete(c.provider.id);
}
/** Providers resting right now, for the health check. */
export function breakerStates(now = Date.now()) {
  return [...breakers.entries()].filter(([, b]) => b.trips > 0).map(([provider, b]) => ({ provider, trips: b.trips, restingFor: Math.max(0, Math.round((b.openUntil - now) / 1000)) }));
}
// Calls running right now, per (key, model). When the best model is already busy with several visitors, the next
// visitor starts on the next best one instead of queueing behind them: the pool spreads load in quality order.
const running = new Map<string, number>();
const runKey = (c: Candidate) => `${c.keyId}|${c.model}`;
export const BUSY_AT = 3;
export function inFlight(c: Candidate): number {
  return running.get(runKey(c)) ?? 0;
}
export function begin(c: Candidate) {
  running.set(runKey(c), inFlight(c) + 1);
}
export function end(c: Candidate) {
  const n = inFlight(c) - 1;
  if (n > 0) running.set(runKey(c), n);
  else running.delete(runKey(c));
}
export function coolHouse(keyId: string, ms: number) {
  if (keyId.startsWith('house:') && ms > 0) cooldown.set(keyId, Date.now() + ms);
}

/**
 * Every free (key, model) pair worth trying for this task, best first. `bonus` adds what DI learned about each
 * model's real reliability and quality on this kind of job. `spread` (0, 1, 2 for the parallel directions) starts
 * each direction on a different provider when a comparable one exists, so they don't share one rate limit.
 */
export async function houseCandidates(bonus: (provider: string, model: string) => number, task: Task, spread = 0, pin?: string): Promise<Candidate[]> {
  const keys = houseKeys();
  const lists = await Promise.all(keys.map(async (h) => ({ h, models: await modelsFor(h) })));
  const out: Candidate[] = [];
  for (const { h, models } of lists) {
    const scored = models
      .map((m) => ({ id: m.id, s: fitScore(h.provider, m.id, task, m.context) + bonus(h.provider.id, m.id) }))
      .sort((a, b) => b.s - a.s)
      // The best few per provider; a model the visitor picked is always included.
      .filter((m, i) => i < (h.provider.keyless ? 5 : 3) || `${h.provider.id}:${m.id}` === pin);
    for (const m of scored) out.push({ keyId: h.id, provider: h.provider, key: h.key, baseUrl: h.provider.baseUrl, model: m.id, score: m.s });
  }
  const now = Date.now();
  const busy = (c: Candidate) => waitFor(c, now) > 20_000; // usable within 20 s: wait for it; longer: try others first
  let ranked = out.sort((a, b) => Number(busy(a)) - Number(busy(b)) || Number(a.score < 0) - Number(b.score < 0) || b.score - a.score);
  if (spread > 0 && ranked.length > 1) {
    // Lead with the best model of the spread-th best provider, if it is within reach of the overall best.
    const leaders: Candidate[] = [];
    for (const c of ranked) if (!leaders.some((l) => l.provider.id === c.provider.id)) leaders.push(c);
    const pick = leaders[spread % leaders.length];
    if (pick && pick.score >= ranked[0].score - 15 && !busy(pick)) ranked = [pick, ...ranked.filter((c) => c !== pick)];
  }
  return ranked;
}

/** Every free model the pool can reach right now, per provider (for health checks and the test harness). */
export async function allFreeModels(): Promise<Array<{ provider: string; keyless: boolean; models: Array<{ id: string; context?: number }> }>> {
  const keys = houseKeys();
  const seen = new Set<string>();
  const out = [];
  for (const h of keys) {
    if (seen.has(h.provider.id)) continue;
    seen.add(h.provider.id);
    out.push({ provider: h.provider.id, keyless: !!h.provider.keyless, models: await modelsFor(h) });
  }
  return out;
}

export function poolSummary() {
  const keys = houseKeys();
  const by = new Map<string, { keys: number; keyless: boolean }>();
  for (const k of keys) by.set(k.provider.name, { keys: (by.get(k.provider.name)?.keys ?? 0) + (k.key ? 1 : 0), keyless: !!k.provider.keyless });
  return {
    providers: [...by.entries()].map(([name, v]) => ({ name, ...v })),
    measuredAt: catalog.updatedAt,
    models: [...discovered.entries()].map(([id, d]) => ({ key: id, models: d.models.map((m) => m.id) })),
  };
}

// Per-visitor daily allowance on the pool (best-effort, per instance): protects the shared free quotas.
const usage = new Map<string, { day: string; n: number }>();
export function allowFree(sid: string): boolean {
  const limit = Number(process.env.DI_FREE_DAILY_LIMIT ?? 60);
  const day = new Date().toISOString().slice(0, 10);
  const u = usage.get(sid);
  const cur = u && u.day === day ? u : { day, n: 0 };
  if (cur.n >= limit) return false;
  cur.n++;
  usage.set(sid, cur);
  if (usage.size > 20000) usage.clear();
  return true;
}
