/**
 * Every AI provider DI Studio can drive, free or paid. Three wire protocols cover them all:
 * OpenAI-compatible chat completions, Anthropic messages, and Gemini generateContent.
 * Models are discovered live from each key (so new models work the day they ship) and ranked by
 * a design-quality heuristic; the defaults below are only used when discovery is unavailable.
 */
import { unsealKey } from './keySeal';
export type Wire = 'openai' | 'anthropic' | 'gemini';

export interface Provider {
  id: string;
  name: string;
  wire: Wire;
  baseUrl: string;
  /** Key prefixes that identify this provider unambiguously. */
  prefixes?: string[];
  /** Overall quality tier for design generation (higher is better); breaks ties between equal models. */
  tier: number;
  free?: string;
  defaults: string[];
  keyUrl: string;
  /** Safe max output tokens on this provider's free tier; longer designs are finished with continuation calls. */
  maxOut?: number;
  /** Full chat URL when it isn't `${baseUrl}/chat/completions`. */
  chatUrl?: string;
  /** Works with no key at all. */
  keyless?: boolean;
  /** A keyless service run by a small or unknown operator, with thin or no published terms: used after the others,
   *  disclosed on the privacy page, and switched off with DI_FREE_DISABLE. */
  community?: boolean;
  /** Hard limit on total prompt characters (system + messages), when the provider has one. */
  maxPrompt?: number;
  /** Extra request fields that switch a model's hidden reasoning off (free reasoning models otherwise spend the
   *  whole output budget thinking and write nothing). Dropped automatically if a model insists on reasoning. */
  noThink?: Record<string, unknown>;
  /** Minimum gap between two requests to the same model from one IP (anonymous tiers are paced per IP). */
  gapMs?: number;
  /** The provider's endpoints allow direct browser calls (CORS), so visitors can use their own per-IP quota. */
  browser?: boolean;
  /** Which of the provider's listed models are free on the anonymous / free tier. */
  freeOnly?: (id: string, meta: Record<string, unknown>) => boolean;
  /** Where to list models, when it isn't `${baseUrl}/models`. */
  modelsUrl?: string;
  /** Environment variables that give the site's own free pool a key for this provider (each may hold "k1,k2"). */
  env?: string[];
}

export const PROVIDERS: Provider[] = [
  { id: 'anthropic', name: 'Anthropic Claude', wire: 'anthropic', baseUrl: 'https://api.anthropic.com/v1', prefixes: ['sk-ant-'], tier: 10, defaults: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'], keyUrl: 'https://console.anthropic.com/settings/keys' },
  { id: 'openai', name: 'OpenAI', wire: 'openai', baseUrl: 'https://api.openai.com/v1', prefixes: ['sk-proj-', 'sk-svcacct-', 'sk-admin-'], tier: 9, defaults: ['gpt-5.2', 'gpt-5.1', 'gpt-5', 'gpt-4.1'], keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'gemini', name: 'Google Gemini', wire: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta', prefixes: ['AIza'], tier: 9, free: 'Free tier with daily limits', defaults: ['gemini-3-pro-preview', 'gemini-2.5-pro', 'gemini-2.5-flash'], maxOut: 32000, env: ['GEMINI_API_KEY', 'GEMINI_API_KEYS', 'GOOGLE_API_KEY'], keyUrl: 'https://aistudio.google.com/apikey' },
  { id: 'xai', name: 'xAI Grok', wire: 'openai', baseUrl: 'https://api.x.ai/v1', prefixes: ['xai-'], tier: 8, defaults: ['grok-4', 'grok-3'], keyUrl: 'https://console.x.ai' },
  { id: 'openrouter', name: 'OpenRouter (300+ models)', wire: 'openai', baseUrl: 'https://openrouter.ai/api/v1', prefixes: ['sk-or-'], tier: 8, free: 'Free models with :free suffix', defaults: ['anthropic/claude-sonnet-4.5', 'openai/gpt-5', 'google/gemini-2.5-pro', 'deepseek/deepseek-chat-v3.1:free'], maxOut: 16000, env: ['OPENROUTER_API_KEY', 'OPENROUTER_API_KEYS'], keyUrl: 'https://openrouter.ai/keys' },
  { id: 'deepseek', name: 'DeepSeek', wire: 'openai', baseUrl: 'https://api.deepseek.com/v1', tier: 7, defaults: ['deepseek-chat', 'deepseek-reasoner'], keyUrl: 'https://platform.deepseek.com/api_keys' },
  { id: 'mistral', name: 'Mistral', wire: 'openai', baseUrl: 'https://api.mistral.ai/v1', tier: 6, free: 'Free experiment tier', defaults: ['mistral-large-latest', 'mistral-medium-latest', 'codestral-latest'], maxOut: 16000, env: ['MISTRAL_API_KEY'], keyUrl: 'https://console.mistral.ai/api-keys' },
  { id: 'groq', name: 'Groq', wire: 'openai', baseUrl: 'https://api.groq.com/openai/v1', prefixes: ['gsk_'], tier: 6, free: 'Generous free tier', defaults: ['moonshotai/kimi-k2-instruct-0905', 'openai/gpt-oss-120b', 'llama-3.3-70b-versatile'], maxOut: 16000, env: ['GROQ_API_KEY', 'GROQ_API_KEYS'], keyUrl: 'https://console.groq.com/keys' },
  { id: 'cerebras', name: 'Cerebras', wire: 'openai', baseUrl: 'https://api.cerebras.ai/v1', prefixes: ['csk-'], tier: 6, free: 'Free tier', defaults: ['qwen-3-coder-480b', 'gpt-oss-120b', 'llama-3.3-70b'], maxOut: 8000, env: ['CEREBRAS_API_KEY', 'CEREBRAS_API_KEYS'], keyUrl: 'https://cloud.cerebras.ai' },
  { id: 'together', name: 'Together AI', wire: 'openai', baseUrl: 'https://api.together.xyz/v1', prefixes: ['tgp_'], tier: 6, defaults: ['Qwen/Qwen3-Coder-480B-A35B-Instruct-FP8', 'moonshotai/Kimi-K2-Instruct-0905', 'deepseek-ai/DeepSeek-V3.1'], maxOut: 16000, keyUrl: 'https://api.together.ai/settings/api-keys' },
  { id: 'fireworks', name: 'Fireworks', wire: 'openai', baseUrl: 'https://api.fireworks.ai/inference/v1', prefixes: ['fw_'], tier: 6, defaults: ['accounts/fireworks/models/kimi-k2-instruct-0905', 'accounts/fireworks/models/deepseek-v3p1', 'accounts/fireworks/models/qwen3-coder-480b-a35b-instruct'], maxOut: 16000, keyUrl: 'https://fireworks.ai/account/api-keys' },
  { id: 'moonshot', name: 'Moonshot Kimi', wire: 'openai', baseUrl: 'https://api.moonshot.ai/v1', tier: 7, defaults: ['kimi-k2-0905-preview', 'kimi-k2-turbo-preview'], keyUrl: 'https://platform.moonshot.ai/console/api-keys' },
  { id: 'zhipu', name: 'Z.ai GLM', wire: 'openai', baseUrl: 'https://api.z.ai/api/paas/v4', tier: 7, defaults: ['glm-4.6', 'glm-4.5'], keyUrl: 'https://z.ai/manage-apikey/apikey-list' },
  { id: 'qwen', name: 'Alibaba Qwen', wire: 'openai', baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', tier: 7, defaults: ['qwen3-max', 'qwen3-coder-plus', 'qwen-plus'], keyUrl: 'https://modelstudio.console.alibabacloud.com' },
  { id: 'github', name: 'GitHub Models', wire: 'openai', baseUrl: 'https://models.github.ai/inference', prefixes: ['github_pat_', 'ghp_'], tier: 6, free: 'Free with a GitHub account', defaults: ['openai/gpt-4.1', 'openai/gpt-5', 'deepseek/DeepSeek-V3-0324'], maxOut: 4000, env: ['GITHUB_MODELS_TOKEN'], keyUrl: 'https://github.com/settings/personal-access-tokens' },
  { id: 'huggingface', name: 'Hugging Face', wire: 'openai', baseUrl: 'https://router.huggingface.co/v1', prefixes: ['hf_'], tier: 5, free: 'Monthly free credits', defaults: ['moonshotai/Kimi-K2-Instruct-0905', 'Qwen/Qwen3-Coder-480B-A35B-Instruct', 'deepseek-ai/DeepSeek-V3.1'], maxOut: 8000, env: ['HF_TOKEN', 'HUGGINGFACE_API_KEY'], keyUrl: 'https://huggingface.co/settings/tokens' },
  { id: 'nvidia', name: 'NVIDIA NIM', wire: 'openai', baseUrl: 'https://integrate.api.nvidia.com/v1', prefixes: ['nvapi-'], tier: 5, free: 'Free developer credits', defaults: ['moonshotai/kimi-k3.1-pro', 'z-ai/glm-5.3-flash', 'nvidia/nemotron-3-ultra-550b-a55b'], maxOut: 16000, env: ['NVIDIA_API_KEY', 'NVIDIA_NIM_API_KEY'], keyUrl: 'https://build.nvidia.com' },
  { id: 'sambanova', name: 'SambaNova', wire: 'openai', baseUrl: 'https://api.sambanova.ai/v1', tier: 5, free: 'Free tier', defaults: ['DeepSeek-V3.1', 'Meta-Llama-3.3-70B-Instruct'], maxOut: 8000, env: ['SAMBANOVA_API_KEY'], keyUrl: 'https://cloud.sambanova.ai/apis' },
  { id: 'perplexity', name: 'Perplexity', wire: 'openai', baseUrl: 'https://api.perplexity.ai', prefixes: ['pplx-'], tier: 4, defaults: ['sonar-pro', 'sonar'], keyUrl: 'https://www.perplexity.ai/settings/api' },
  { id: 'pollinations', name: 'Pollinations', wire: 'openai', baseUrl: 'https://gen.pollinations.ai/v1', prefixes: ['sk_', 'pk_'], tier: 5, free: 'Free key with generous limits', defaults: ['openai-large', 'deepseek', 'openai'], maxOut: 16000, env: ['POLLINATIONS_API_KEY'], keyUrl: 'https://enter.pollinations.ai' },
  // ---- Keyless: work for every visitor with no key and no account (verified live; see lib/free-models.json).
  { id: 'kilo', name: 'Kilo Gateway', wire: 'openai', baseUrl: 'https://ai-gateway.kilo.ai/api/v1', tier: 6, free: 'No key: free NVIDIA Nemotron 3.5 and 3 Ultra, ERNIE 5.5 and more (about 200 requests an hour)', defaults: ['nvidia/nemotron-3.5-super-vl:free', 'nvidia/nemotron-3-ultra-550b-a55b:free', 'openrouter/free', 'nvidia/nemotron-3.5-lightning:free', 'stealth/tinsel-alpha', 'baidu/ernie-5.5-flash-preview:free'], maxOut: 32000, keyless: true, gapMs: 2000, noThink: { reasoning: { enabled: false } }, freeOnly: (id, m) => { const pr = m.pricing as Record<string, string> | undefined; const out = (m.architecture as { output_modalities?: string[] } | undefined)?.output_modalities; return (/:free$/.test(id) || (pr?.prompt === '0' && pr?.completion === '0')) && (!out || out.every((x) => x === 'text')) && !/(toolcall|guard|embed|whisper|tts|lyria)/i.test(id); }, env: ['KILO_API_KEY'], keyUrl: 'https://app.kilo.ai' },
  { id: 'blockrun', name: 'BlockRun', wire: 'openai', baseUrl: 'https://blockrun.ai/api/v1', tier: 6, free: 'No key: free Poolside Laguna, NVIDIA Nemotron, MiniMax M3.1 Flash and more (busy at peak times)', defaults: ['poolside/laguna-xs-2.1', 'nvidia/nemotron-3.5-bolt', 'nvidia/nemotron-3-ultra-550b', 'nvidia/minimax-m3.1-flash', 'nvidia/nemotron-3-super-120b', 'thinkingmachines/inkling-2-small'], maxOut: 16000, keyless: true, gapMs: 2500, noThink: { reasoning: { enabled: false } }, freeOnly: (_id, m) => m.billing_mode === 'free' && m.available !== false && (m.categories as string[] | undefined)?.includes('chat') !== false, keyUrl: 'https://blockrun.ai' },
  { id: 'ovh', name: 'OVHcloud AI Endpoints', wire: 'openai', baseUrl: 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1', tier: 5, free: 'No key: DeepSeek V4.1, Qwen 3.8 and more open models hosted in the EU (2 requests a minute per model)', defaults: ['Qwen3.8-27B', 'DeepSeek-V4.1-Flash-1017', 'Qwen3.6-27B', 'gpt-oss-120b'], maxOut: 16000, keyless: true, gapMs: 31_000, browser: true, noThink: { reasoning_effort: 'low' }, freeOnly: (id) => !/(guard|olala|whisper|tts|bge|embed|diffusion|clef|solaria|vl-|-vl)/i.test(id), keyUrl: 'https://endpoints.ai.cloud.ovh.net' },
  { id: 'pollinations-open', name: 'Pollinations (no key)', wire: 'openai', baseUrl: 'https://text.pollinations.ai', chatUrl: 'https://text.pollinations.ai/openai', modelsUrl: 'https://text.pollinations.ai/models', tier: 3, free: 'No key: short replies (1,500 tokens), about 1 request per 15 s', defaults: ['openai'], maxOut: 1500, maxPrompt: 15500, keyless: true, gapMs: 15_000, browser: true, keyUrl: 'https://enter.pollinations.ai' },
  { id: 'llm7', name: 'LLM7', wire: 'openai', baseUrl: 'https://api.llm7.io/v1', tier: 3, free: 'Free key (keyless access ended in December 2026)', defaults: ['codestral-latest', 'mistral-Nemo-Instruct-2407'], maxOut: 8000, gapMs: 4000, browser: true, keyUrl: 'https://token.llm7.io' },
  { id: 'chat-at', name: 'ch.at', wire: 'openai', baseUrl: 'https://ch.at/v1', tier: 1, free: 'No key: small model, short replies', defaults: ['default'], maxOut: 4000, keyless: true, gapMs: 3000, browser: true, keyUrl: '' },
  { id: 'vlmrun', name: 'VLM Run Gateway', wire: 'openai', baseUrl: 'https://gateway.vlm.run/v1/openai', tier: 4, free: 'No key: open models such as Qwen (10 a minute, 100 a day)', defaults: ['qwen/qwen3.8-27b', 'google/gemma-4-26b-a4b-it'], maxOut: 16000, keyless: true, gapMs: 6500, freeOnly: (id) => !/(ocr|whisper|tts|embed|rerank|guard|sam|detect|depth|transcri|^(openai\/gpt-[456]|anthropic\/|google\/gemini))/i.test(id), keyUrl: 'https://app.vlm.run' },
  { id: 'flm', name: 'FLM (community)', wire: 'openai', baseUrl: 'https://flm.stonech.at/v1', tier: 2, free: 'No key: the server picks the model', defaults: ['auto'], maxOut: 8000, keyless: true, community: true, gapMs: 1500, keyUrl: '' },
  { id: 'grexlabs', name: 'GrexLabs (community)', wire: 'openai', baseUrl: 'https://www.grexlabs.in/api/v1', tier: 2, free: 'No key: models marked :free', defaults: ['auto:free', 'deepseek/deepseek-v4:free', 'zhipu/glm-5.3:free', 'nvidia/nemotron-3-ultra-550b:free'], maxOut: 16000, keyless: true, community: true, gapMs: 3500, freeOnly: (id) => /:free$/.test(id), keyUrl: '' },
  { id: 'custom', name: 'Custom / local (OpenAI-compatible)', wire: 'openai', baseUrl: '', tier: 5, free: 'Ollama, LM Studio, vLLM, any gateway', defaults: [], keyUrl: '' },
];

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);

/** Providers a key could belong to. A unique prefix gives one answer; a bare `sk-…` key needs probing. */
export function candidatesForKey(key: string): Provider[] {
  const k = key.trim();
  const exact = PROVIDERS.filter((p) => p.prefixes?.some((x) => k.startsWith(x)));
  if (exact.length) return exact;
  if (/^sk-[A-Za-z0-9]{32,}$/.test(k)) return ['deepseek', 'moonshot', 'qwen', 'openai'].map((id) => providerById(id)!);
  if (/^sk-/.test(k)) return ['openai', 'deepseek', 'moonshot', 'qwen'].map((id) => providerById(id)!);
  if (/^[a-f0-9]{32}\.[A-Za-z0-9]{16}$/.test(k)) return [providerById('zhipu')!];
  if (/^[A-Za-z0-9]{32}$/.test(k)) return ['mistral', 'sambanova'].map((id) => providerById(id)!);
  if (/^[a-f0-9]{64}$/.test(k)) return ['together', 'sambanova'].map((id) => providerById(id)!);
  return PROVIDERS.filter((p) => p.id !== 'custom' && !p.keyless);
}

const BAD = /(embed|embedding|tts|whisper|transcri|audio|speech|realtime|moderation|image|dall-?e|imagen|veo|sora|vision-only|rerank|guard|search-preview|computer-use|-instruct-v0|davinci|babbage|ada-|lite|nano|tiny|(?<!\d)(1|3|7|8)b\b|small|\bmini\b|-mini|edge|ocr|distill)/i;
const GOOD: Array<[RegExp, number]> = [
  [/claude.*opus/i, 40], [/claude.*sonnet/i, 36], [/claude.*haiku/i, 22],
  [/gpt-5(\.\d)?(?!.*(mini|nano))/i, 37], [/\bo[34](-pro)?\b/i, 26], [/gpt-4\.1(?!-mini|-nano)/i, 26], [/gpt-4o(?!-mini)/i, 22],
  [/gemini-(3|\d{2,})[\w.-]*pro/i, 38], [/gemini-2\.5-pro/i, 33], [/gemini-[23][\w.-]*flash/i, 24],
  [/grok-[45]/i, 33], [/grok-3/i, 25],
  [/kimi-k2/i, 30], [/glm-[45]\.\d/i, 29], [/qwen3[-_ ]?(max|coder)/i, 30], [/qwen3/i, 24], [/deepseek.*(v3|chat|r1|reasoner)/i, 28],
  [/nemotron-3[\w.-]*(ultra|super)/i, 26], [/ernie-5/i, 25], [/qwen3\.[5-9]/i, 27], [/deepseek-v4/i, 29], [/kimi-k3/i, 32], [/glm-5/i, 31], [/minimax-m3/i, 28], [/step-5/i, 27], [/nemotron-3\.5-(bolt|lightning)/i, 22],
  [/gpt-oss-120b/i, 24], [/mistral-large|devstral|codestral/i, 24], [/llama-?4.*maverick/i, 22], [/llama-?3\.3-70b/i, 16], [/sonar-pro/i, 14],
];

/** Design-generation quality score for a model id. Unknown models get a modest base so they can still be tried. */
export function modelScore(id: string, provider?: Provider): number {
  if (BAD.test(id) && !/claude|gpt-5|gemini.*pro/i.test(id)) return -1;
  let s = 10;
  for (const [re, w] of GOOD) if (re.test(id)) { s = Math.max(s, w); }
  const version = id.match(/(\d+)(?:[.-](\d+))?/);
  if (version) s += Math.min(Number(version[1]) / 10, 1.5) + (version[2] ? Math.min(Number(version[2]) / 100, 0.2) : 0);
  if (/preview|exp|beta/i.test(id)) s -= 0.6;
  if (/:free$/.test(id)) s -= 2;
  if (/thinking|reason/i.test(id)) s -= 1; // slower; still great for refine passes
  return s + (provider ? provider.tier / 10 : 0);
}

export function rankModels(ids: string[], provider: Provider, limit = 6): string[] {
  return [...new Set(ids)]
    .map((id) => ({ id, s: modelScore(id, provider) }))
    .filter((m) => m.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((m) => m.id);
}

/** A user's saved key, as the client stores it (in the browser only) and sends it per request. */
export interface KeyConfig {
  id: string;
  /** Only while a key is being added, or from older saves: the Studio keeps keys sealed (see keySeal.ts). */
  key: string;
  /** The key sealed by the server: the browser can't read it back. */
  sealed?: string;
  /** The key's last three characters, shown as ***abc. */
  tail?: string;
  provider: string;
  baseUrl?: string; // custom / local only
  models?: string[]; // discovered + ranked
  pinnedModel?: string;
  label?: string;
  disabled?: boolean;
}

export interface Candidate {
  keyId: string;
  provider: Provider;
  key: string;
  baseUrl: string;
  model: string;
  score: number;
}

/** Every (key, model) pair worth trying, best first. Keys on cooldown (rate-limited) are moved to the back. */
/** `bonus` adds what DI learned about each model's real reliability (see learning core: modelBonus). */
export function buildCandidates(keys: KeyConfig[], cooldown: Record<string, number> = {}, now = Date.now(), bonus: (provider: string, model: string) => number = () => 0): Candidate[] {
  const out: Candidate[] = [];
  for (const k of keys) {
    if (k.disabled) continue;
    const key = k.sealed ? unsealKey(k.sealed) ?? '' : k.key;
    if (!key) continue;
    const p = providerById(k.provider);
    if (!p) continue;
    const models = k.pinnedModel ? [k.pinnedModel] : k.models?.length ? k.models.slice(0, 3) : p.defaults.slice(0, 2);
    models.forEach((m, i) => out.push({ keyId: k.id, provider: p, key, baseUrl: (p.id === 'custom' ? k.baseUrl : p.baseUrl) ?? '', model: m, score: (k.pinnedModel ? 100 : modelScore(m, p) + bonus(p.id, m)) - i * 0.01 }));
  }
  const cooling = (c: Candidate) => (cooldown[c.keyId] ?? 0) > now;
  return out.sort((a, b) => Number(cooling(a)) - Number(cooling(b)) || b.score - a.score);
}
