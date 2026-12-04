/**
 * One streaming client over three wire protocols, plus model discovery and failure classification so the
 * router can rotate to the next key or model the moment one runs out.
 * Keys arrive per request and are never stored or logged.
 */
import type { Candidate, Provider } from './providers';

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

function classify(status: number, body: string): FailureKind {
  const b = body.toLowerCase();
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
  throw new ProviderError(classify(res.status, text), `${res.status}: ${text.replace(/\s+/g, ' ').slice(0, 240)}`, res.status, Number.isFinite(ra) && ra > 0 ? ra * 1000 : undefined);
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

function openaiHeaders(c: Candidate): Record<string, string> {
  const h: Record<string, string> = { 'content-type': 'application/json' };
  if (c.key) h.authorization = `Bearer ${c.key}`;
  if (c.provider.id === 'openrouter') {
    h['HTTP-Referer'] = 'https://github.com/ossamamehmood/Design-Intelligence';
    h['X-Title'] = 'DI Studio';
  }
  return h;
}

/** Streams text deltas. Throws ProviderError before the first token so the router can fall through cleanly. */
export async function* streamChat(c: Candidate, system: string, messages: ChatMessage[], opts: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {}): AsyncGenerator<string> {
  const maxTokens = Math.min(opts.maxTokens ?? 16000, c.provider.maxOut ?? 64000);
  const temperature = opts.temperature ?? 0.8;
  const base = c.baseUrl.replace(/\/$/, '');
  let res: Response;
  try {
    if (c.provider.wire === 'anthropic') {
      res = await fetch(`${base}/messages`, {
        method: 'POST',
        signal: opts.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model: c.model, max_tokens: maxTokens, system, messages, stream: true }),
      });
    } else if (c.provider.wire === 'gemini') {
      res = await fetch(`${base}/models/${encodeURIComponent(c.model)}:streamGenerateContent?alt=sse`, {
        method: 'POST',
        signal: opts.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': c.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { maxOutputTokens: maxTokens, temperature },
        }),
      });
    } else {
      const body: Record<string, unknown> = { model: c.model, stream: true, messages: [{ role: 'system', content: system }, ...messages] };
      // Reasoning models reject temperature and use max_completion_tokens.
      if (/^(o\d|gpt-5)/i.test(c.model.split('/').pop() ?? '') && c.provider.id === 'openai') body.max_completion_tokens = maxTokens;
      else {
        body.max_tokens = maxTokens;
        body.temperature = temperature;
      }
      res = await fetch(c.provider.chatUrl ?? `${base}/chat/completions`, { method: 'POST', signal: opts.signal, headers: openaiHeaders(c), body: JSON.stringify(body) });
    }
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ProviderError('network', (e as Error).message);
  }
  if (!res.ok || !res.body) await fail(res);

  for await (const data of sse(res, opts.signal)) {
    let j: any;
    try {
      j = JSON.parse(data);
    } catch {
      continue;
    }
    if (j.error) throw new ProviderError(classify(Number(j.error.code) || 500, JSON.stringify(j.error)), String(j.error.message ?? 'stream error'));
    let t: string | undefined;
    if (c.provider.wire === 'anthropic') t = j.type === 'content_block_delta' ? j.delta?.text : undefined;
    else if (c.provider.wire === 'gemini') t = j.candidates?.[0]?.content?.parts?.map((p: { text?: string; thought?: boolean }) => (p.thought ? '' : p.text ?? '')).join('');
    else t = j.choices?.[0]?.delta?.content;
    if (t) yield t;
  }
}

/** Lists a key's models. Used to verify a key, identify ambiguous providers and rank models. */
export async function listModels(p: Provider, key: string, baseUrl?: string, signal?: AbortSignal): Promise<string[]> {
  const base = (p.id === 'custom' ? baseUrl ?? '' : p.baseUrl).replace(/\/$/, '');
  let res: Response;
  if (p.wire === 'anthropic') res = await fetch(`${base}/models?limit=100`, { signal, headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' } });
  else if (p.wire === 'gemini') res = await fetch(`${base}/models?pageSize=200`, { signal, headers: { 'x-goog-api-key': key } });
  else if (p.id === 'github') res = await fetch('https://models.github.ai/catalog/models', { signal, headers: { authorization: `Bearer ${key}`, accept: 'application/vnd.github+json' } });
  else if (p.keyless) return p.defaults;
  else res = await fetch(`${base}/models`, { signal, headers: key ? { authorization: `Bearer ${key}` } : {} });
  if (!res.ok) await fail(res);
  const j: any = await res.json();
  if (p.wire === 'gemini') return (j.models ?? []).filter((m: any) => (m.supportedGenerationMethods ?? []).includes('generateContent')).map((m: any) => String(m.name).replace(/^models\//, ''));
  if (Array.isArray(j)) return j.map((m: any) => String(m.id ?? m.name));
  return (j.data ?? j.models ?? []).map((m: any) => String(m.id ?? m.name));
}
