/**
 * Universal LLM provider registry.
 *
 * Two wire protocols cover essentially every model vendor in 2026:
 *   - "openai": the Chat Completions API (OpenAI, Google Gemini's compatibility endpoint, DeepSeek,
 *     Zhipu GLM / Z.ai, Alibaba Qwen, Moonshot Kimi, MiniMax, Mistral, xAI, Groq, OpenRouter,
 *     Together, Fireworks, DeepInfra, Cerebras, SambaNova, NVIDIA NIM, Hugging Face, Baidu Qianfan,
 *     Tencent Hunyuan, ByteDance Ark/Doubao, StepFun, 01.AI, Baichuan, SiliconFlow, Azure OpenAI,
 *     and local runtimes: Ollama, LM Studio, vLLM, llama.cpp, Jan, LocalAI)
 *   - "anthropic": the Claude Messages API (and Anthropic-compatible endpoints).
 * Anything not listed works through `custom` (DI_LLM_BASE_URL + DI_LLM_KIND).
 *
 * Safety: DI never turns an LLM on just because a key exists in the environment. Set
 * DI_LLM_PROVIDER (a provider id, "auto", or "custom") to opt in.
 */

export type WireKind = 'openai' | 'anthropic';

export interface ProviderDef {
  id: string;
  name: string;
  kind: WireKind;
  baseURL: string;
  keyEnv: string[];
  defaultModel: string;
  modelPreference?: RegExp[];
  visionModel?: string;
  local?: boolean;
  supportsTools?: boolean;
  maxTokensParam?: 'max_tokens' | 'max_completion_tokens';
  authHeader?: 'bearer' | 'api-key';
  region?: string;
  docs: string;
  /** Eligible for DI_LLM_PROVIDER=auto (keys that exist only to call this provider). */
  autoDetect?: boolean;
}

export const PROVIDERS: ProviderDef[] = [
  { id: 'anthropic', name: 'Anthropic Claude', kind: 'anthropic', baseURL: 'https://api.anthropic.com', keyEnv: ['ANTHROPIC_API_KEY'], defaultModel: 'claude-opus-5-5', docs: 'https://platform.claude.com/docs', autoDetect: true },
  { id: 'openai', name: 'OpenAI (ChatGPT models)', kind: 'openai', baseURL: 'https://api.openai.com/v1', keyEnv: ['OPENAI_API_KEY'], defaultModel: 'gpt-5', modelPreference: [/^gpt-5(\.\d+)?$/, /^gpt-5(\.\d+)?-\d{4}/, /^gpt-4\.1$/, /^gpt-4o$/], maxTokensParam: 'max_completion_tokens', docs: 'https://platform.openai.com/docs', autoDetect: true },
  { id: 'google', name: 'Google Gemini', kind: 'openai', baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/', keyEnv: ['GEMINI_API_KEY', 'GOOGLE_API_KEY'], defaultModel: 'gemini-2.5-pro', modelPreference: [/gemini-\d+(\.\d+)?-pro$/, /gemini-\d+(\.\d+)?-flash$/], docs: 'https://ai.google.dev/gemini-api/docs/openai', autoDetect: true },
  { id: 'deepseek', name: 'DeepSeek', kind: 'openai', baseURL: 'https://api.deepseek.com', keyEnv: ['DEEPSEEK_API_KEY'], defaultModel: 'deepseek-chat', modelPreference: [/^deepseek-chat$/, /^deepseek-v\d/, /^deepseek-reasoner$/], docs: 'https://api-docs.deepseek.com', region: 'CN/global', autoDetect: true },
  { id: 'zai', name: 'Z.ai GLM (international)', kind: 'openai', baseURL: 'https://api.z.ai/api/paas/v4', keyEnv: ['ZAI_API_KEY'], defaultModel: 'glm-4.6', modelPreference: [/^glm-\d(\.\d+)?$/], visionModel: 'glm-4.5v', docs: 'https://docs.z.ai', autoDetect: true },
  { id: 'zhipu', name: 'Zhipu GLM / BigModel (China)', kind: 'openai', baseURL: 'https://open.bigmodel.cn/api/paas/v4', keyEnv: ['ZHIPUAI_API_KEY', 'GLM_API_KEY'], defaultModel: 'glm-4.6', modelPreference: [/^glm-\d(\.\d+)?$/], visionModel: 'glm-4.5v', docs: 'https://open.bigmodel.cn', region: 'CN', autoDetect: true },
  { id: 'qwen', name: 'Alibaba Qwen (DashScope international)', kind: 'openai', baseURL: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', keyEnv: ['DASHSCOPE_API_KEY'], defaultModel: 'qwen-plus', modelPreference: [/^qwen3?-max$/, /^qwen-plus$/], visionModel: 'qwen-vl-max', docs: 'https://www.alibabacloud.com/help/en/model-studio', autoDetect: true },
  { id: 'qwen-cn', name: 'Alibaba Qwen (DashScope China)', kind: 'openai', baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', keyEnv: ['DASHSCOPE_CN_API_KEY', 'DASHSCOPE_API_KEY'], defaultModel: 'qwen-plus', visionModel: 'qwen-vl-max', region: 'CN', docs: 'https://help.aliyun.com/zh/model-studio' },
  { id: 'moonshot', name: 'Moonshot Kimi', kind: 'openai', baseURL: 'https://api.moonshot.ai/v1', keyEnv: ['MOONSHOT_API_KEY', 'KIMI_API_KEY'], defaultModel: 'moonshot-v1-32k', modelPreference: [/^kimi-k2/, /^kimi-latest/, /^moonshot-v1-128k$/], docs: 'https://platform.moonshot.ai/docs', autoDetect: true },
  { id: 'minimax', name: 'MiniMax', kind: 'openai', baseURL: 'https://api.minimax.io/v1', keyEnv: ['MINIMAX_API_KEY'], defaultModel: 'MiniMax-M2', modelPreference: [/^MiniMax-M\d/i], docs: 'https://platform.minimax.io/docs', autoDetect: true },
  { id: 'mistral', name: 'Mistral AI', kind: 'openai', baseURL: 'https://api.mistral.ai/v1', keyEnv: ['MISTRAL_API_KEY'], defaultModel: 'mistral-large-latest', visionModel: 'mistral-medium-latest', docs: 'https://docs.mistral.ai', autoDetect: true },
  { id: 'xai', name: 'xAI Grok', kind: 'openai', baseURL: 'https://api.x.ai/v1', keyEnv: ['XAI_API_KEY'], defaultModel: 'grok-4', modelPreference: [/^grok-\d(\.\d+)?$/, /^grok-\d/], docs: 'https://docs.x.ai', autoDetect: true },
  { id: 'groq', name: 'Groq', kind: 'openai', baseURL: 'https://api.groq.com/openai/v1', keyEnv: ['GROQ_API_KEY'], defaultModel: 'llama-3.3-70b-versatile', modelPreference: [/llama-4/, /gpt-oss-120b/, /llama-3\.3-70b/, /qwen/], docs: 'https://console.groq.com/docs', autoDetect: true },
  { id: 'openrouter', name: 'OpenRouter (hundreds of models)', kind: 'openai', baseURL: 'https://openrouter.ai/api/v1', keyEnv: ['OPENROUTER_API_KEY'], defaultModel: 'openrouter/auto', docs: 'https://openrouter.ai/docs', autoDetect: true },
  { id: 'together', name: 'Together AI', kind: 'openai', baseURL: 'https://api.together.xyz/v1', keyEnv: ['TOGETHER_API_KEY'], defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', docs: 'https://docs.together.ai', autoDetect: true },
  { id: 'fireworks', name: 'Fireworks AI', kind: 'openai', baseURL: 'https://api.fireworks.ai/inference/v1', keyEnv: ['FIREWORKS_API_KEY'], defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct', docs: 'https://docs.fireworks.ai', autoDetect: true },
  { id: 'deepinfra', name: 'DeepInfra', kind: 'openai', baseURL: 'https://api.deepinfra.com/v1/openai', keyEnv: ['DEEPINFRA_API_KEY'], defaultModel: 'meta-llama/Llama-3.3-70B-Instruct', docs: 'https://deepinfra.com/docs', autoDetect: true },
  { id: 'cerebras', name: 'Cerebras', kind: 'openai', baseURL: 'https://api.cerebras.ai/v1', keyEnv: ['CEREBRAS_API_KEY'], defaultModel: 'llama-3.3-70b', docs: 'https://inference-docs.cerebras.ai', autoDetect: true },
  { id: 'sambanova', name: 'SambaNova', kind: 'openai', baseURL: 'https://api.sambanova.ai/v1', keyEnv: ['SAMBANOVA_API_KEY'], defaultModel: 'Meta-Llama-3.3-70B-Instruct', docs: 'https://docs.sambanova.ai', autoDetect: true },
  { id: 'perplexity', name: 'Perplexity Sonar', kind: 'openai', baseURL: 'https://api.perplexity.ai', keyEnv: ['PERPLEXITY_API_KEY'], defaultModel: 'sonar-pro', supportsTools: false, docs: 'https://docs.perplexity.ai', autoDetect: true },
  { id: 'nvidia', name: 'NVIDIA NIM', kind: 'openai', baseURL: 'https://integrate.api.nvidia.com/v1', keyEnv: ['NVIDIA_API_KEY'], defaultModel: 'meta/llama-3.3-70b-instruct', docs: 'https://docs.api.nvidia.com', autoDetect: true },
  { id: 'huggingface', name: 'Hugging Face Inference Providers', kind: 'openai', baseURL: 'https://router.huggingface.co/v1', keyEnv: ['HF_INFERENCE_TOKEN'], defaultModel: 'meta-llama/Llama-3.3-70B-Instruct', docs: 'https://huggingface.co/docs/inference-providers' },
  { id: 'github-models', name: 'GitHub Models', kind: 'openai', baseURL: 'https://models.github.ai/inference', keyEnv: ['GITHUB_MODELS_TOKEN'], defaultModel: 'openai/gpt-4.1', docs: 'https://docs.github.com/en/github-models' },
  { id: 'azure-openai', name: 'Azure OpenAI (v1 endpoint)', kind: 'openai', baseURL: '', keyEnv: ['AZURE_OPENAI_API_KEY'], defaultModel: 'gpt-4.1', authHeader: 'api-key', maxTokensParam: 'max_completion_tokens', docs: 'https://learn.microsoft.com/azure/ai-foundry/openai/' },
  { id: 'qianfan', name: 'Baidu Qianfan (ERNIE)', kind: 'openai', baseURL: 'https://qianfan.baidubce.com/v2', keyEnv: ['QIANFAN_API_KEY'], defaultModel: 'ernie-4.5-turbo-128k', region: 'CN', docs: 'https://cloud.baidu.com/doc/qianfan' },
  { id: 'hunyuan', name: 'Tencent Hunyuan', kind: 'openai', baseURL: 'https://api.hunyuan.cloud.tencent.com/v1', keyEnv: ['HUNYUAN_API_KEY'], defaultModel: 'hunyuan-turbos-latest', region: 'CN', docs: 'https://cloud.tencent.com/document/product/1729' },
  { id: 'ark', name: 'ByteDance Volcengine Ark (Doubao)', kind: 'openai', baseURL: 'https://ark.cn-beijing.volces.com/api/v3', keyEnv: ['ARK_API_KEY'], defaultModel: 'doubao-seed-1-6-250615', region: 'CN', docs: 'https://www.volcengine.com/docs/82379' },
  { id: 'stepfun', name: 'StepFun', kind: 'openai', baseURL: 'https://api.stepfun.com/v1', keyEnv: ['STEPFUN_API_KEY'], defaultModel: 'step-2-16k', region: 'CN', docs: 'https://platform.stepfun.com/docs' },
  { id: 'yi', name: '01.AI Yi', kind: 'openai', baseURL: 'https://api.lingyiwanwu.com/v1', keyEnv: ['YI_API_KEY'], defaultModel: 'yi-lightning', region: 'CN', docs: 'https://platform.lingyiwanwu.com/docs' },
  { id: 'baichuan', name: 'Baichuan', kind: 'openai', baseURL: 'https://api.baichuan-ai.com/v1', keyEnv: ['BAICHUAN_API_KEY'], defaultModel: 'Baichuan4', region: 'CN', docs: 'https://platform.baichuan-ai.com/docs' },
  { id: 'siliconflow', name: 'SiliconFlow', kind: 'openai', baseURL: 'https://api.siliconflow.com/v1', keyEnv: ['SILICONFLOW_API_KEY'], defaultModel: 'deepseek-ai/DeepSeek-V3', docs: 'https://docs.siliconflow.com' },
  { id: 'ollama', name: 'Ollama (local)', kind: 'openai', baseURL: 'http://localhost:11434/v1', keyEnv: [], defaultModel: 'llama3.1', local: true, docs: 'https://ollama.com' },
  { id: 'lmstudio', name: 'LM Studio (local)', kind: 'openai', baseURL: 'http://localhost:1234/v1', keyEnv: [], defaultModel: 'local-model', local: true, docs: 'https://lmstudio.ai/docs' },
  { id: 'vllm', name: 'vLLM (local/self-hosted)', kind: 'openai', baseURL: 'http://localhost:8000/v1', keyEnv: ['VLLM_API_KEY'], defaultModel: 'default', local: true, docs: 'https://docs.vllm.ai' },
  { id: 'llamacpp', name: 'llama.cpp server (local)', kind: 'openai', baseURL: 'http://localhost:8080/v1', keyEnv: [], defaultModel: 'default', local: true, docs: 'https://github.com/ggml-org/llama.cpp' },
  { id: 'jan', name: 'Jan (local)', kind: 'openai', baseURL: 'http://localhost:1337/v1', keyEnv: [], defaultModel: 'default', local: true, docs: 'https://jan.ai/docs' },
];

export interface ResolvedProvider {
  def: ProviderDef;
  apiKey: string;
  baseURL: string;
  model?: string; // explicit model, if configured
  visionModel?: string;
  local: boolean;
}

function isLocalUrl(u: string): boolean {
  try {
    const h = new URL(u).hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]' || h.endsWith('.localhost');
  } catch {
    return false;
  }
}

function keyFor(def: ProviderDef, env: NodeJS.ProcessEnv): string | undefined {
  for (const k of def.keyEnv) if (env[k]) return env[k];
  return undefined;
}

/**
 * Resolves the active provider from environment (and optional explicit overrides).
 * Returns undefined when no LLM is configured — DI then runs on its deterministic engine.
 */
export function resolveProvider(overrides: { provider?: string; model?: string; baseURL?: string; apiKey?: string } = {}, env: NodeJS.ProcessEnv = process.env): ResolvedProvider | undefined {
  const choice = (overrides.provider ?? env.DI_LLM_PROVIDER ?? '').trim().toLowerCase();
  if (!choice || choice === 'none' || choice === 'off') return undefined;
  const model = overrides.model ?? env.DI_LLM_MODEL ?? undefined;
  const visionModel = env.DI_LLM_VISION_MODEL ?? undefined;

  if (choice === 'custom') {
    const baseURL = overrides.baseURL ?? env.DI_LLM_BASE_URL;
    if (!baseURL) throw new Error('DI_LLM_PROVIDER=custom needs DI_LLM_BASE_URL (an OpenAI- or Anthropic-compatible endpoint).');
    const kind: WireKind = (env.DI_LLM_KIND ?? 'openai').toLowerCase() === 'anthropic' ? 'anthropic' : 'openai';
    const def: ProviderDef = { id: 'custom', name: `Custom ${kind}-compatible endpoint`, kind, baseURL, keyEnv: ['DI_LLM_API_KEY'], defaultModel: model ?? 'default', docs: baseURL, local: isLocalUrl(baseURL) };
    return { def, apiKey: overrides.apiKey ?? env.DI_LLM_API_KEY ?? 'not-needed', baseURL, model, visionModel, local: isLocalUrl(baseURL) };
  }

  if (choice === 'auto') {
    for (const def of PROVIDERS.filter((p) => p.autoDetect)) {
      const key = keyFor(def, env);
      if (key) return { def, apiKey: key, baseURL: def.baseURL, model, visionModel, local: false };
    }
    return undefined;
  }

  const def = PROVIDERS.find((p) => p.id === choice);
  if (!def) throw new Error(`Unknown DI_LLM_PROVIDER "${choice}". Run \`di llm providers\` for the list, or use "custom".`);
  const baseURL = overrides.baseURL ?? env.DI_LLM_BASE_URL ?? (def.id === 'azure-openai' ? env.AZURE_OPENAI_BASE_URL ?? '' : def.baseURL);
  if (!baseURL) throw new Error(`${def.name} needs a base URL (set ${def.id === 'azure-openai' ? 'AZURE_OPENAI_BASE_URL, e.g. https://<resource>.openai.azure.com/openai/v1' : 'DI_LLM_BASE_URL'}).`);
  const key = overrides.apiKey ?? env.DI_LLM_API_KEY ?? keyFor(def, env);
  if (!key && !def.local) throw new Error(`${def.name} selected but no API key found. Set one of: ${def.keyEnv.join(', ') || 'DI_LLM_API_KEY'}.`);
  return { def, apiKey: key ?? 'not-needed', baseURL, model, visionModel, local: Boolean(def.local) || isLocalUrl(baseURL) };
}

/** Lists providers and whether a key is present — never prints key values. */
export function providerStatus(env: NodeJS.ProcessEnv = process.env): Array<{ id: string; name: string; protocol: WireKind; local: boolean; keyPresent: boolean; keyEnv: string[]; defaultModel: string; region?: string }> {
  return PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    protocol: p.kind,
    local: Boolean(p.local),
    keyPresent: p.local ? true : Boolean(keyFor(p, env)),
    keyEnv: p.keyEnv,
    defaultModel: p.defaultModel,
    region: p.region,
  }));
}
