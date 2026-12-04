/**
 * DI's built-in free model pool: designs work with zero setup.
 *
 * The site owner adds free-tier keys once as Vercel environment variables (several per provider allowed,
 * comma-separated). Visitors never see them. DI discovers each provider's free models, ranks them for design
 * quality and learned reliability, and rotates through all of them: the best first, the next the moment one is
 * rate limited, out of quota or down, across providers and across keys. A keyless provider is the last resort.
 * Visitors who add their own keys go first; the pool backs them up.
 *
 *   GEMINI_API_KEY  GROQ_API_KEY  CEREBRAS_API_KEY  OPENROUTER_API_KEY  NVIDIA_API_KEY  GITHUB_MODELS_TOKEN
 *   MISTRAL_API_KEY  SAMBANOVA_API_KEY  HF_TOKEN  POLLINATIONS_API_KEY        (each may hold "key1,key2,...")
 *   DI_FREE_CUSTOM  extra OpenAI-compatible endpoints: "https://host/v1|key|model-a,model-b; ..." (e.g. your own Ollama)
 *   DI_FREE_DAILY_LIMIT  designs per visitor per day on the pool (default 40)   DI_FREE_KEYLESS=off  no keyless fallback
 */
import { listModels } from './llm';
import { modelScore, providerById, rankModels, type Candidate, type Provider } from './providers';

const ENV: Array<{ provider: string; vars: string[] }> = [
  { provider: 'gemini', vars: ['GEMINI_API_KEY', 'GEMINI_API_KEYS', 'GOOGLE_API_KEY'] },
  { provider: 'groq', vars: ['GROQ_API_KEY', 'GROQ_API_KEYS'] },
  { provider: 'cerebras', vars: ['CEREBRAS_API_KEY', 'CEREBRAS_API_KEYS'] },
  { provider: 'openrouter', vars: ['OPENROUTER_API_KEY', 'OPENROUTER_API_KEYS'] },
  { provider: 'nvidia', vars: ['NVIDIA_API_KEY', 'NVIDIA_NIM_API_KEY'] },
  { provider: 'github', vars: ['GITHUB_MODELS_TOKEN'] },
  { provider: 'mistral', vars: ['MISTRAL_API_KEY'] },
  { provider: 'sambanova', vars: ['SAMBANOVA_API_KEY'] },
  { provider: 'huggingface', vars: ['HF_TOKEN', 'HUGGINGFACE_API_KEY'] },
  { provider: 'pollinations', vars: ['POLLINATIONS_API_KEY'] },
];

/** Only models that are free on these providers' free tiers. */
const FREE_FILTER: Record<string, (id: string) => boolean> = {
  openrouter: (id) => /:free$/.test(id) || id === 'openrouter/free',
  gemini: (id) => /gemini-[\d.]+-(flash|pro)/i.test(id) && !/(image|tts|audio|live|embedding|thinking-exp)/i.test(id),
};

export interface HouseKey {
  id: string; // house:<provider>:<n>  (never contains the key)
  provider: Provider;
  key: string;
  models?: string[];
}

export function houseKeys(): HouseKey[] {
  const out: HouseKey[] = [];
  for (const { provider, vars } of ENV) {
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
  if (process.env.DI_FREE_KEYLESS !== 'off') out.push({ id: 'house:pollinations-open:1', provider: providerById('pollinations-open')!, key: '' });
  return out;
}

const discovered = new Map<string, { at: number; models: string[] }>();

async function modelsFor(h: HouseKey): Promise<string[]> {
  const cached = discovered.get(h.id);
  if (cached && Date.now() - cached.at < 6 * 3600_000) return cached.models;
  let ranked = h.provider.defaults;
  try {
    const all = await listModels(h.provider, h.key, h.provider.id === 'custom' ? h.provider.baseUrl : undefined, AbortSignal.timeout(4000));
    const free = all.filter(FREE_FILTER[h.provider.id] ?? (() => true));
    const r = rankModels(free, h.provider, 4);
    if (r.length) ranked = r;
  } catch {
    /* defaults */
  }
  discovered.set(h.id, { at: Date.now(), models: ranked });
  return ranked;
}

/** Server-side cooldowns for pool keys (per instance), so a rate-limited key is skipped for a while. */
const cooldown = new Map<string, number>();
export function coolHouse(keyId: string, ms: number) {
  if (keyId.startsWith('house:') && ms > 0) cooldown.set(keyId, Date.now() + ms);
}

export async function houseCandidates(bonus: (provider: string, model: string) => number): Promise<Candidate[]> {
  const keys = houseKeys();
  const lists = await Promise.all(keys.map(async (h) => ({ h, models: await modelsFor(h) })));
  const out: Candidate[] = [];
  for (const { h, models } of lists)
    models.slice(0, 3).forEach((m, i) =>
      out.push({ keyId: h.id, provider: h.provider, key: h.key, baseUrl: h.provider.baseUrl, model: m, score: modelScore(m, h.provider) + bonus(h.provider.id, m) - i * 0.01 - (h.provider.keyless ? 50 : 0) })
    );
  const now = Date.now();
  const cooling = (c: Candidate) => (cooldown.get(c.keyId) ?? 0) > now || (cooldown.get(`${c.keyId}|${c.model}`) ?? 0) > now;
  // Interleave keys of the same provider so load spreads across them.
  return out.sort((a, b) => Number(cooling(a)) - Number(cooling(b)) || b.score - a.score);
}

export function poolSummary() {
  const keys = houseKeys();
  const by = new Map<string, number>();
  for (const k of keys) by.set(k.provider.name, (by.get(k.provider.name) ?? 0) + 1);
  return { providers: [...by.entries()].map(([name, keys]) => ({ name, keys })), models: [...discovered.entries()].map(([id, d]) => ({ key: id, models: d.models })) };
}

// Per-visitor daily allowance on the pool (best-effort, per instance): protects the shared free quotas.
const usage = new Map<string, { day: string; n: number }>();
export function allowFree(sid: string): boolean {
  const limit = Number(process.env.DI_FREE_DAILY_LIMIT ?? 40);
  const day = new Date().toISOString().slice(0, 10);
  const u = usage.get(sid);
  const cur = u && u.day === day ? u : { day, n: 0 };
  if (cur.n >= limit) return false;
  cur.n++;
  usage.set(sid, cur);
  if (usage.size > 20000) usage.clear();
  return true;
}
