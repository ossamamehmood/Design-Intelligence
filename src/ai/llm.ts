/**
 * Unified LLM client over the two wire protocols every vendor speaks:
 *   - Anthropic Messages API via the official @anthropic-ai/sdk
 *   - OpenAI Chat Completions API via the official openai SDK (any OpenAI-compatible base URL)
 *
 * Provider-neutral messages, tool calling, vision, and robust JSON. Assistant turns keep the
 * provider-native payload (`raw`) so reasoning/thinking blocks are replayed unchanged in tool loops.
 * SDKs are imported lazily: DI's core never requires an LLM.
 */
import fs from 'node:fs';
import path from 'node:path';
import type Anthropic from '@anthropic-ai/sdk';
import type OpenAI from 'openai';
import type { ResolvedProvider } from './providers.js';
import { redactSecrets } from './privacy.js';

export type LLMPart = { type: 'text'; text: string } | { type: 'image'; mimeType: 'image/png' | 'image/jpeg' | 'image/webp'; data: string };

export interface LLMToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  rawArguments: string;
  parseError?: string;
}

export interface LLMMessage {
  role: 'user' | 'assistant' | 'tool';
  content: string | LLMPart[];
  toolCalls?: LLMToolCall[];
  toolCallId?: string;
  isError?: boolean;
  /** Provider-native assistant payload, replayed verbatim on the next request. */
  raw?: unknown;
}

export interface LLMToolSpec {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface LLMResponse {
  text: string;
  toolCalls: LLMToolCall[];
  stopReason: string;
  usage?: { input?: number; output?: number };
  assistant: LLMMessage;
  refusal?: { category?: string | null; explanation?: string | null };
  model: string;
}

export interface ChatOptions {
  system?: string;
  messages: LLMMessage[];
  tools?: LLMToolSpec[];
  maxTokens?: number;
  json?: boolean;
  jsonSchema?: Record<string, unknown>;
  vision?: boolean;
}

/** Claude models that take adaptive thinking + effort and support server-side refusal fallbacks. */
const CLAUDE_MODERN = /^claude-(opus-5-5|opus-5|fable-5(-[12])?|mythos-5(-[12])?|sonnet-5-5|sonnet-5|haiku-5-5|opus-4-[678]|sonnet-4-6)$/;
const CLAUDE_FALLBACK_OK = /^claude-(opus-5-5|opus-5|fable-5-[12]|sonnet-5-5)$/;
const JSON_OBJECT_OK = new Set(['openai', 'deepseek', 'mistral', 'groq', 'qwen', 'qwen-cn', 'zai', 'zhipu', 'moonshot', 'xai', 'together', 'fireworks']);

function parseArgs(raw: string): { value: Record<string, unknown>; error?: string } {
  if (!raw || !raw.trim()) return { value: {} };
  try {
    const v = JSON.parse(raw);
    return { value: v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {} };
  } catch (err) {
    try {
      const repaired = raw.replace(/,\s*([}\]])/g, '$1');
      return { value: JSON.parse(repaired) as Record<string, unknown> };
    } catch {
      return { value: {}, error: (err as Error).message };
    }
  }
}

/** Extracts the first JSON object from model text (handles code fences, prose, trailing commas). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('No JSON object found in model output');
  const slice = body.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    return JSON.parse(slice.replace(/,\s*([}\]])/g, '$1'));
  }
}

export class LLMClient {
  private anthropic?: Anthropic;
  private openai?: OpenAI;
  private resolvedModel?: string;

  constructor(
    readonly provider: ResolvedProvider,
    private cacheDir?: string
  ) {}

  get label(): string {
    return `${this.provider.def.id}:${this.resolvedModel ?? this.provider.model ?? this.provider.def.defaultModel}`;
  }

  get supportsTools(): boolean {
    return this.provider.def.supportsTools !== false;
  }

  private async anthropicClient(): Promise<Anthropic> {
    if (!this.anthropic) {
      const { default: AnthropicCtor } = await import('@anthropic-ai/sdk');
      const firstParty = !this.provider.baseURL || this.provider.baseURL === 'https://api.anthropic.com';
      this.anthropic = new AnthropicCtor({
        apiKey: this.provider.apiKey,
        ...(firstParty ? {} : { baseURL: this.provider.baseURL }),
        timeout: Number(process.env.DI_LLM_TIMEOUT_MS ?? 300000),
        maxRetries: 2,
      });
    }
    return this.anthropic;
  }

  private async openaiClient(): Promise<OpenAI> {
    if (!this.openai) {
      const { default: OpenAICtor } = await import('openai');
      const apiKeyHeader = this.provider.def.authHeader === 'api-key';
      this.openai = new OpenAICtor({
        apiKey: this.provider.apiKey,
        baseURL: this.provider.baseURL,
        timeout: Number(process.env.DI_LLM_TIMEOUT_MS ?? 300000),
        maxRetries: 2,
        ...(apiKeyHeader ? { defaultHeaders: { 'api-key': this.provider.apiKey } } : {}),
      });
    }
    return this.openai;
  }

  /** Picks the model: explicit config > cached discovery > provider /models preference > registry default. */
  async model(vision = false): Promise<string> {
    if (vision && (this.provider.visionModel || this.provider.def.visionModel)) return (this.provider.visionModel ?? this.provider.def.visionModel)!;
    if (this.provider.model) return (this.resolvedModel = this.provider.model);
    if (this.resolvedModel) return this.resolvedModel;
    const def = this.provider.def;
    if (def.kind === 'anthropic' || !def.modelPreference?.length) return (this.resolvedModel = def.defaultModel);
    const cachePath = this.cacheDir ? path.join(this.cacheDir, 'llm-model-cache.json') : undefined;
    let cache: Record<string, { model: string; at: number }> = {};
    if (cachePath && fs.existsSync(cachePath)) {
      try {
        cache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      } catch {
        cache = {};
      }
      const hit = cache[def.id];
      if (hit && Date.now() - hit.at < 7 * 864e5) return (this.resolvedModel = hit.model);
    }
    try {
      const client = await this.openaiClient();
      const ids: string[] = [];
      for await (const m of client.models.list()) ids.push(String(m.id).replace(/^models\//, ''));
      for (const re of def.modelPreference) {
        const match = ids.filter((id) => re.test(id)).sort().reverse()[0];
        if (match) {
          this.resolvedModel = match;
          break;
        }
      }
    } catch {
      // Discovery is best-effort; many gateways don't expose /models.
    }
    this.resolvedModel ??= def.defaultModel;
    if (cachePath) {
      cache[def.id] = { model: this.resolvedModel, at: Date.now() };
      try {
        fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2));
      } catch {
        // ignore cache write failures
      }
    }
    return this.resolvedModel;
  }

  async chat(opts: ChatOptions): Promise<LLMResponse> {
    const system = opts.system ? redactSecrets(opts.system) : undefined;
    const messages = opts.messages.map((m) => (typeof m.content === 'string' ? { ...m, content: redactSecrets(m.content) } : { ...m, content: m.content.map((p) => (p.type === 'text' ? { ...p, text: redactSecrets(p.text) } : p)) }));
    return this.provider.def.kind === 'anthropic' ? this.chatAnthropic({ ...opts, system, messages }) : this.chatOpenAI({ ...opts, system, messages });
  }

  // ------------------------------------------------------------------ Anthropic
  private async chatAnthropic(opts: ChatOptions): Promise<LLMResponse> {
    const { default: AnthropicCtor } = await import('@anthropic-ai/sdk');
    const client = await this.anthropicClient();
    const model = await this.model(opts.vision);
    const firstParty = !this.provider.baseURL || this.provider.baseURL === 'https://api.anthropic.com';
    const msgs: Anthropic.Beta.BetaMessageParam[] = [];
    for (const m of opts.messages) {
      if (m.role === 'tool') {
        const block: Anthropic.Beta.BetaToolResultBlockParam = { type: 'tool_result', tool_use_id: m.toolCallId ?? '', content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content), ...(m.isError ? { is_error: true } : {}) };
        const prev = msgs[msgs.length - 1];
        // All tool results of one assistant turn go back in a single user message.
        if (prev && prev.role === 'user' && Array.isArray(prev.content) && prev.content.every((b) => (b as { type: string }).type === 'tool_result')) (prev.content as Anthropic.Beta.BetaContentBlockParam[]).push(block);
        else msgs.push({ role: 'user', content: [block] });
        continue;
      }
      if (m.role === 'assistant') {
        if (Array.isArray(m.raw)) msgs.push({ role: 'assistant', content: m.raw as Anthropic.Beta.BetaContentBlockParam[] });
        else {
          const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
          const text = typeof m.content === 'string' ? m.content : m.content.filter((p) => p.type === 'text').map((p) => (p as { text: string }).text).join('\n');
          if (text) blocks.push({ type: 'text', text });
          for (const tc of m.toolCalls ?? []) blocks.push({ type: 'tool_use', id: tc.id, name: tc.name, input: tc.arguments });
          msgs.push({ role: 'assistant', content: blocks });
        }
        continue;
      }
      const parts: Anthropic.Beta.BetaContentBlockParam[] = typeof m.content === 'string'
        ? [{ type: 'text', text: m.content }]
        : m.content.map((p) => (p.type === 'text' ? { type: 'text' as const, text: p.text } : { type: 'image' as const, source: { type: 'base64' as const, media_type: p.mimeType, data: p.data } }));
      msgs.push({ role: 'user', content: parts });
    }
    const tools: Anthropic.Beta.BetaTool[] | undefined = opts.tools?.length
      ? opts.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters as Anthropic.Beta.BetaTool['input_schema'] }))
      : undefined;
    const modern = CLAUDE_MODERN.test(model) && firstParty;
    const effort = (process.env.DI_LLM_EFFORT as 'low' | 'medium' | 'high' | 'xhigh' | 'max' | undefined) ?? 'high';
    const base = {
      model,
      max_tokens: opts.maxTokens ?? 16000,
      ...(opts.system ? { system: opts.system } : {}),
      messages: msgs,
      ...(tools ? { tools, tool_choice: { type: 'auto' as const } } : {}),
      ...(modern ? { output_config: { effort, ...(opts.jsonSchema ? { format: { type: 'json_schema' as const, schema: opts.jsonSchema } } : {}) } } : {}),
    };
    const send = async (withFormat: boolean) => {
      const params = withFormat ? base : { ...base, ...(modern ? { output_config: { effort } } : {}) };
      if (modern && CLAUDE_FALLBACK_OK.test(model)) {
        // Server-side refusal fallback (opt-in default for these models): routes a policy decline to a fallback model.
        return client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
      }
      if (modern) return client.beta.messages.create(params);
      return client.messages.create(params as unknown as Anthropic.MessageCreateParamsNonStreaming) as unknown as Promise<Anthropic.Beta.BetaMessage>;
    };
    let res: Anthropic.Beta.BetaMessage;
    try {
      res = await send(Boolean(opts.jsonSchema));
    } catch (err) {
      if (opts.jsonSchema && err instanceof AnthropicCtor.BadRequestError) res = await send(false);
      else throw err;
    }
    let text = '';
    const toolCalls: LLMToolCall[] = [];
    for (const block of res.content) {
      if (block.type === 'text') text += block.text;
      else if (block.type === 'tool_use') {
        const input = (block.input ?? {}) as Record<string, unknown>;
        toolCalls.push({ id: block.id, name: block.name, arguments: input, rawArguments: JSON.stringify(input) });
      }
    }
    const stopDetails = (res as unknown as { stop_details?: { category?: string | null; explanation?: string | null } | null }).stop_details;
    return {
      text,
      toolCalls,
      stopReason: String(res.stop_reason ?? 'end_turn'),
      usage: { input: res.usage?.input_tokens, output: res.usage?.output_tokens },
      assistant: { role: 'assistant', content: text, toolCalls, raw: res.content },
      refusal: res.stop_reason === 'refusal' ? { category: stopDetails?.category ?? null, explanation: stopDetails?.explanation ?? null } : undefined,
      model: res.model ?? model,
    };
  }

  // ------------------------------------------------------------------ OpenAI-compatible
  private async chatOpenAI(opts: ChatOptions): Promise<LLMResponse> {
    const { default: OpenAICtor } = await import('openai');
    const client = await this.openaiClient();
    const model = await this.model(opts.vision);
    const msgs: OpenAI.ChatCompletionMessageParam[] = [];
    if (opts.system) msgs.push({ role: 'system', content: opts.system });
    for (const m of opts.messages) {
      if (m.role === 'tool') {
        msgs.push({ role: 'tool', tool_call_id: m.toolCallId ?? '', content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content) });
      } else if (m.role === 'assistant') {
        if (m.raw && typeof m.raw === 'object') msgs.push(m.raw as OpenAI.ChatCompletionAssistantMessageParam);
        else
          msgs.push({
            role: 'assistant',
            content: typeof m.content === 'string' ? m.content : m.content.filter((p) => p.type === 'text').map((p) => (p as { text: string }).text).join('\n'),
            ...(m.toolCalls?.length ? { tool_calls: m.toolCalls.map((tc) => ({ id: tc.id, type: 'function' as const, function: { name: tc.name, arguments: tc.rawArguments } })) } : {}),
          });
      } else {
        msgs.push({
          role: 'user',
          content:
            typeof m.content === 'string'
              ? m.content
              : m.content.map((p): OpenAI.ChatCompletionContentPart => (p.type === 'text' ? { type: 'text', text: p.text } : { type: 'image_url', image_url: { url: `data:${p.mimeType};base64,${p.data}` } })),
        });
      }
    }
    const tools: OpenAI.ChatCompletionTool[] | undefined = opts.tools?.length && this.supportsTools ? opts.tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })) : undefined;
    const maxParam = this.provider.def.maxTokensParam ?? 'max_tokens';
    const wantJson = (opts.json || opts.jsonSchema) && JSON_OBJECT_OK.has(this.provider.def.id);
    const send = (withFormat: boolean) =>
      client.chat.completions.create({
        model,
        messages: msgs,
        ...(tools ? { tools, tool_choice: 'auto' as const } : {}),
        [maxParam]: opts.maxTokens ?? Number(process.env.DI_LLM_MAX_TOKENS ?? 8192),
        ...(withFormat ? { response_format: { type: 'json_object' as const } } : {}),
      } as OpenAI.ChatCompletionCreateParamsNonStreaming);
    let res: OpenAI.ChatCompletion;
    try {
      res = await send(Boolean(wantJson));
    } catch (err) {
      if (wantJson && err instanceof OpenAICtor.BadRequestError) res = await send(false);
      else throw err;
    }
    const choice = res.choices[0];
    const msg = choice?.message;
    const toolCalls: LLMToolCall[] = [];
    for (const tc of msg?.tool_calls ?? []) {
      if (tc.type !== 'function') continue;
      const parsed = parseArgs(tc.function.arguments);
      toolCalls.push({ id: tc.id, name: tc.function.name, arguments: parsed.value, rawArguments: tc.function.arguments ?? '{}', parseError: parsed.error });
    }
    const reasoning = (msg as unknown as { reasoning_content?: string } | undefined)?.reasoning_content;
    // Replay only portable fields (+ reasoning_content for providers that require it in tool loops).
    const raw: OpenAI.ChatCompletionAssistantMessageParam & { reasoning_content?: string } = {
      role: 'assistant',
      content: msg?.content ?? '',
      ...(msg?.tool_calls?.length ? { tool_calls: msg.tool_calls.filter((t) => t.type === 'function') as OpenAI.ChatCompletionMessageFunctionToolCall[] } : {}),
      ...(reasoning ? { reasoning_content: reasoning } : {}),
    };
    return {
      text: msg?.content ?? '',
      toolCalls,
      stopReason: choice?.finish_reason ?? 'stop',
      usage: { input: res.usage?.prompt_tokens, output: res.usage?.completion_tokens },
      assistant: { role: 'assistant', content: msg?.content ?? '', toolCalls, raw },
      refusal: msg?.refusal ? { explanation: msg.refusal } : undefined,
      model: res.model ?? model,
    };
  }

  /** Asks for a JSON object, validates it, and retries once with the parse/validation error. */
  async completeJson<T>(opts: { system: string; prompt: string; images?: LLMPart[]; schema?: Record<string, unknown>; validate: (v: unknown) => T | undefined; maxTokens?: number }): Promise<T | undefined> {
    const content: LLMPart[] = [{ type: 'text', text: `${opts.prompt}\n\nRespond with one JSON object only — no prose, no code fences.` }, ...(opts.images ?? [])];
    const messages: LLMMessage[] = [{ role: 'user', content }];
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await this.chat({ system: opts.system, messages, json: true, jsonSchema: opts.schema, vision: Boolean(opts.images?.length), maxTokens: opts.maxTokens });
      if (res.refusal) throw new Error(`Model declined (${res.refusal.category ?? 'policy'}): ${res.refusal.explanation ?? ''}`.trim());
      try {
        const value = opts.validate(extractJson(res.text));
        if (value !== undefined) return value;
        throw new Error('JSON did not match the expected shape');
      } catch (err) {
        messages.push(res.assistant, { role: 'user', content: `That was not usable: ${(err as Error).message}. Return only the corrected JSON object.` });
      }
    }
    return undefined;
  }
}
