/**
 * One streaming client over three wire protocols, plus model discovery and failure classification so the
 * router can rotate to the next key or model the moment one runs out.
 * Keys arrive per request and are never stored or logged.
 */
import type { Candidate, Provider } from './providers';
import { pinnedFetch } from './netGuard';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type FailureKind = 'auth' | 'quota' | 'rate' | 'model' | 'context' | 'server' | 'network' | 'blocked';

export class ProviderError extends Error {
  constructor(public kind: FailureKind, message: string, public status?: number, public retryAfterMs?: number) {
    super(message);
  }
}

export function classify(status: number, body: string): FailureKind {
  const b = body.toLowerCase();
  // A gateway that lists a paid model next to its free ones refuses that one model, not the caller: the key (or a
  // keyless provider as a whole) is fine, so this must never bench every model behind it.
  if (/paid.?model|model.{0,40}(requires|needs).{0,30}(paid|credits|subscription|upgrade)|not (available|included) (on|in) (the )?free/.test(b)) return 'model';
  if (status === 401 || /invalid.{0,20}(api )?key|unauthor|authentication/.test(b)) return 'auth';
  if (status === 402 || /insufficient|quota|billing|credit|balance|payment/.test(b)) return 'quota';
  if (status === 429 || /rate.?limit|too many requests|resource.?exhausted/.test(b)) return /quota|daily|per.?day/.test(b) ? 'quota' : 'rate';
  if (status === 404 || /model.{0,40}(not found|does not exist|unsupported|not available)|no such model/.test(b)) return 'model';
  if (/context|too long|maximum.{0,20}tokens|prompt is too long/.test(b)) return 'context';
  if (status === 403) return /region|country|location/.test(b) ? 'blocked' : 'auth';
  return status >= 500 ? 'server' : 'model';
}

async function fail(res: Response): Promise<never> {
  const text = (await res.text().catch(() => '')).slice(0, 600);
  const ra = Number(res.headers.get('retry-after'));
  // Many free tiers say when to come back only in the body ("retry in 3600 seconds", "try again in 20s").
  const said = text.match(/(?:retry|try again)[^0-9]{0,20}(\d+(?:\.\d+)?)\s*(s|sec|second|m|min|minute|h|hour)/i);
  const unit = said ? (/^h/i.test(said[2]) ? 3600_000 : /^m/i.test(said[2]) ? 60_000 : 1000) : 0;
  const retryMs = Number.isFinite(ra) && ra > 0 ? ra * 1000 : said ? Number(said[1]) * unit : undefined;
  throw new ProviderError(classify(res.status, text), `${res.status}: ${text.replace(/\s+/g, ' ').slice(0, 240)}`, res.status, retryMs);
}

/** Models that refused to have reasoning switched off: next time DI asks them without the switch. */
const mustThink = new Set<string>();

export interface StreamInfo {
  finish?: string; // the provider's finish reason (length = cut off by the output cap)
  thinking?: number; // characters of hidden reasoning streamed
}

async function* sse(res: Response, signal?: AbortSignal): AsyncGenerator<string> {
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  let buf = '';
  while (true) {
    if (signal?.aborted) return;
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line.startsWith('data:')) {
        const data = line.slice(5).trim();
        if (data && data !== '[DONE]') yield data;
      }
    }
  }
}

/** Says who is calling. Some keyless gateways refuse requests without it. */
const USER_AGENT = 'DI-Studio (+https://github.com/ossamamehmood/Design-Intelligence)';

function openaiHeaders(c: Candidate): Record<string, string> {
  const h: Record<string, string> = { 'content-type': 'application/json', 'user-agent': USER_AGENT };
  if (c.key) h.authorization = `Bearer ${c.key}`;
  if (c.provider.id === 'openrouter') {
    h['HTTP-Referer'] = 'https://github.com/ossamamehmood/Design-Intelligence';
    h['X-Title'] = 'DI Studio';
  }
  return h;
}

/** Streams text deltas. Throws ProviderError before the first token so the router can fall through cleanly. */
export async function* streamChat(
  c: Candidate,
  system: string,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal; info?: StreamInfo; firstTokenMs?: number; stallMs?: number; maxThinking?: number } = {}
): AsyncGenerator<string> {
  // Watchdog: a model that goes quiet (or only thinks) is abandoned so the router can move on in time.
  const ctrl = new AbortController();
  const onAbort = () => ctrl.abort();
  opts.signal?.addEventListener('abort', onAbort, { once: true });
  let stalled: string | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const arm = (ms: number, why: string) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stalled = why;
      ctrl.abort();
    }, ms);
  };
  arm(opts.firstTokenMs ?? 90_000, 'no reply');
  const sig = c.provider.id + ':' + c.model;
  const think = !!c.provider.noThink && !mustThink.has(sig);
  // Text re-arms the stall timer; hidden reasoning doesn't: a model gets firstTokenMs to start writing, however
  // much it thinks first, so a model that only thinks is dropped in time for another to finish the design.
  let writing = false;
  const alive = (kind: 'text' | 'thinking') => {
    if (kind === 'thinking') return;
    writing = true;
    arm(opts.stallMs ?? 45_000, 'stopped mid-reply');
  };
  try {
    let gotText = false;
    try {
      for await (const t of streamOnce(c, system, messages, opts, ctrl.signal, think, alive)) {
        gotText = true;
        yield t;
      }
    } catch (e) {
      // The model insists on reasoning: remember, and ask again without the switch.
      if (think && !gotText && e instanceof ProviderError && e.status === 400 && /reason|think/i.test(e.message)) {
        mustThink.add(sig);
        arm(opts.firstTokenMs ?? 90_000, 'no reply');
        yield* streamOnce(c, system, messages, opts, ctrl.signal, false, alive);
      } else throw e;
    }
  } catch (e) {
    if (stalled && !opts.signal?.aborted) throw new ProviderError(writing ? 'server' : 'model', writing ? `The model ${stalled} for too long.` : (opts.info?.thinking ?? 0) > 0 ? 'The model kept thinking and never started writing.' : `The model gave ${stalled} for too long.`);
    // Our own deadline (not the visitor leaving): report it as a slow model so the router moves on.
    if (opts.signal?.aborted && (opts.signal.reason as Error | undefined)?.name === 'TimeoutError') throw new ProviderError('server', 'The model ran out of time.');
    throw e;
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onAbort);
  }
}

async function* streamOnce(
  c: Candidate,
  system: string,
  messages: ChatMessage[],
  opts: { maxTokens?: number; temperature?: number; info?: StreamInfo; maxThinking?: number },
  signal: AbortSignal,
  noThink: boolean,
  alive: (kind: 'text' | 'thinking') => void
): AsyncGenerator<string> {
  const maxTokens = Math.min(opts.maxTokens ?? 16000, c.provider.maxOut ?? 64000);
  const temperature = opts.temperature ?? 0.8;
  const base = c.baseUrl.replace(/\/$/, '');
  const info = opts.info ?? {};
  info.thinking = 0;
  info.finish = undefined;
  let res: Response;
  try {
    if (c.provider.wire === 'anthropic') {
      res = await pinnedFetch(`${base}/messages`, {
        method: 'POST',
        signal,
        headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: c.model, max_tokens: maxTokens, system, messages, stream: true }),
      });
    } else if (c.provider.wire === 'gemini') {
      res = await pinnedFetch(`${base}/models/${encodeURIComponent(c.model)}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': c.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: maxTokens, temperature },
        }),
      });
    } else {
      const body: Record<string, unknown> = { ...(noThink ? c.provider.noThink : {}), stream: true, messages: [{ role: 'system', content: system }, ...messages] };
      if (c.provider.id !== 'chat-at') body.model = c.model;
      // Reasoning models reject temperature and use max_completion_tokens.
      if (/^(o\d|gpt-5)/i.test(c.model.split('/').pop() ?? '') && c.provider.id === 'openai') body.max_completion_tokens = maxTokens;
      else {
        body.max_tokens = maxTokens;
        body.temperature = temperature;
      }
      res = await pinnedFetch(c.provider.chatUrl ?? `${base}/chat/completions`, { method: 'POST', signal, headers: openaiHeaders(c), body: JSON.stringify(body) });
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ProviderError('network', (e as Error).message);
  }
  if (!res.ok || !res.body) await fail(res);

  for await (const data of sse(res, signal)) {
    let j: any;
    try {
      j = JSON.parse(data);
    } catch {
      continue;
    }
    if (j.error) throw new ProviderError(classify(Number(j.error.code) || 500, JSON.stringify(j.error)), String(j.error.message ?? 'stream error'));
    let t: string | undefined;
    let r: string | undefined;
    if (c.provider.wire === 'anthropic') {
      t = j.type === 'content_block_delta' ? j.delta?.text : undefined;
      if (j.type === 'message_delta' && j.delta?.stop_reason) info.finish = j.delta.stop_reason === 'max_tokens' ? 'length' : j.delta.stop_reason;
    } else if (c.provider.wire === 'gemini') {
      const cand = j.candidates?.[0];
      t = cand?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? '' : p.text ?? '')).join('');
      if (cand?.finishReason) info.finish = cand.finishReason === 'MAX_TOKENS' ? 'length' : String(cand.finishReason).toLowerCase();
    } else {
      const ch = j.choices?.[0];
      t = ch?.delta?.content;
      r = ch?.delta?.reasoning ?? ch?.delta?.reasoning_content;
      if (ch?.finish_reason) info.finish = ch.finish_reason;
    }
    if (r) {
      info.thinking = (info.thinking ?? 0) + r.length;
      if (!t && info.thinking > (opts.maxThinking ?? 40_000)) throw new ProviderError('model', 'The model spent its whole budget thinking and wrote nothing.');
      alive('thinking');
    }
    if (t) {
      alive('text');
      yield t;
    }
  }
  if (signal.aborted) throw Object.assign(new Error('aborted'), { name: 'AbortError' });
}

/** Lists a key's models. Used to verify a key, identify ambiguous providers and rank models. */
export async function listModels(p: Provider, key: string, baseUrl?: string, signal?: AbortSignal): Promise<string[]> {
  return (await listModelsMeta(p, key, baseUrl, signal)).map((m) => m.id);
}

/** Model ids with whatever the provider says about them (free tier, context window). */
export async function listModelsMeta(p: Provider, key: string, baseUrl?: string, signal?: AbortSignal): Promise<Array<{ id: string; context?: number; meta: Record<string, unknown> }>> {
  const base = (p.id === 'custom' ? baseUrl ?? '' : p.baseUrl).replace(/\/$/, '');
  const ctx = (m: any) => Number(m.context_length ?? m.context_window ?? m.max_context_length ?? m.top_provider?.context_length ?? m.inputTokenLimit) || undefined;
  if (p.modelsUrl) {
    const r = await pinnedFetch(p.modelsUrl, { signal });
    if (!r.ok) await fail(r);
    const j: any = await r.json();
    const arr: any[] = Array.isArray(j) ? j : j.data ?? j.models ?? [];
    // Pollinations' anonymous list: only the models open to anonymous callers.
    return arr.filter((m) => !m.tier || m.tier === 'anonymous').map((m) => ({ id: String(m.id ?? m.name), context: ctx(m), meta: m }));
  }
  let res: Response;
  if (p.wire === 'anthropic') res = await pinnedFetch(`${base}/models?limit=100`, { signal, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } });
  else if (p.wire === 'gemini') res = await pinnedFetch(`${base}/models?pageSize=200`, { signal, headers: { 'x-goog-api-key': key } });
  else if (p.id === 'github') res = await pinnedFetch('https://models.github.ai/catalog/models', { signal, headers: { authorization: `Bearer ${key}`, accept: 'application/vnd.github+json' } });
  else res = await pinnedFetch(`${base}/models`, { signal, headers: { 'user-agent': USER_AGENT, ...(key ? { authorization: `Bearer ${key}` } : {}) } });
  if (!res.ok) await fail(res);
  const j: any = await res.json();
  if (p.wire === 'gemini')
    return (j.models ?? []).filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m: any) => ({ id: String(m.name).replace(/^models\//, ''), context: ctx(m), meta: m }));
  const arr: any[] = Array.isArray(j) ? j : j.data ?? j.models ?? [];
  return arr.map((m: any) => ({ id: String(m.id ?? m.name), context: ctx(m), meta: m }));
}
