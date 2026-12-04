/**
 * POST /api/generate: brief (or current design + instruction) in, a streamed design out.
 * DI's engine decides the direction and tokens, DI's skills shape the prompt, and the router tries the best
 * (key, model) first, rotating to the next on rate limits, empty quota, bad keys or outages, all within
 * one request. Server-sent events: plan, model, delta, rotate, done, error.
 */
import { after } from 'next/server';
import { planDesign, type StudioPlan } from '@/lib/engine/engine.mjs';
import brain from '@/lib/brain.json';
import { chooseStrategy, modelBonus, preferenceWeightsFrom, type FeedbackEvent } from '@/lib/engine/learning';
import { getLearning } from '@/lib/learned';
import { learningEnabled, sourceId, storeEvents } from '@/lib/learnStore';
import { allowFree, coolHouse, expectedChars, houseCandidates, markUsed, waitFor, type Task } from '@/lib/freePool';
import { buildCandidates, type Candidate, type KeyConfig } from '@/lib/providers';
import { ProviderError, streamChat, type ChatMessage, type StreamInfo } from '@/lib/llm';
import { buildSystemPrompt, extractHtml, stitch, injectTokens, kindById, refinePrompt, userPrompt } from '@/lib/prompt';
import { scoreDesign } from '@/lib/quality';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

interface Body {
  mode?: 'generate' | 'refine';
  brief: string;
  kind?: string;
  concept?: number; // 0..2
  brandColor?: string;
  theme?: 'light' | 'dark' | 'auto';
  keys: KeyConfig[];
  cooldown?: Record<string, number>;
  offset?: number; // spread parallel variants across keys and providers
  html?: string;
  instruction?: string;
  issues?: string[];
  arm?: string; // strategy used for the design being refined
  useFree?: boolean; // DI's built-in free model pool (default on)
  prefer?: string; // "provider:model" a visitor picked from the free models: tried first, the rest back it up
  only?: string; // "provider:model": test harness only (DI_TEST_PIN=1), no fallback
}

const MAX_ATTEMPTS = 10;
const BUDGET_MS = 285_000; // inside Vercel's 300 s limit, with room to send the result
const STALL_MS = Number(process.env.DI_STALL_MS ?? 45_000); // a model silent this long mid-reply is abandoned
const FIRST_TOKEN_MS = Number(process.env.DI_FIRST_TOKEN_MS ?? 90_000);
const MIN_QUALITY = 35; // below this a design counts as a failed attempt while time allows another

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((r) => {
    const t = setTimeout(r, ms);
    signal?.addEventListener('abort', () => (clearTimeout(t), r()), { once: true });
  });

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!body.brief || typeof body.brief !== 'string' || body.brief.length > 8000) return Response.json({ error: 'A brief of up to 8000 characters is required.' }, { status: 400 });
  if (!Array.isArray(body.keys)) body.keys = [];
  const hasOwnKeys = body.keys.some((k) => !k.disabled && (k.key || k.provider === 'custom'));
  const useFree = body.useFree !== false;
  if (!hasOwnKeys && !useFree) return Response.json({ error: 'Add an AI key in Settings, or turn on DI free models.' }, { status: 400 });
  if (!hasOwnKeys && !allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs. Add your own key (free from Gemini, Groq or OpenRouter) to keep going." }, { status: 429 });
  if (body.html && body.html.length > 400_000) return Response.json({ error: 'Design too large to refine.' }, { status: 413 });

  const kind = kindById(body.kind ?? 'landing');
  const { model: learned, strategies } = await getLearning();
  const strategy = body.mode === 'refine' && body.arm ? strategies.find((s) => s.id === body.arm) ?? null : chooseStrategy(strategies, learned, kind.id);
  const plan: StudioPlan = planDesign(body.brief, {
    prefs: preferenceWeightsFrom(learned) as never,
    mode: body.theme === 'light' || body.theme === 'dark' ? body.theme : undefined,
    brandColor: body.brandColor,
  });
  const concept = plan.concepts[Math.min(Math.max(body.concept ?? 0, 0), plan.concepts.length - 1)];
  const system = buildSystemPrompt(plan, concept, kind, { lessons: learned?.lessons, strategy: strategy?.text });
  const messages: ChatMessage[] = [
    { role: 'user', content: body.mode === 'refine' && body.html ? refinePrompt(body.html, body.instruction ?? '', body.issues) : userPrompt(body.brief, { brandColor: body.brandColor }) },
  ];

  const started = Date.now();
  const promptChars = system.length + messages.reduce((n, m) => n + m.content.length, 0);
  const mode = body.mode === 'refine' && body.html ? 'refine' : 'generate';
  const task: Task = { kind: kind.id, mode, promptChars, expectChars: expectedChars(kind.id, mode, body.html?.length), budgetMs: BUDGET_MS };
  const bonus = (p: string, m: string) => modelBonus(learned, `${p}:${m}`, kind.id);
  let candidates = buildCandidates(body.keys, body.cooldown, Date.now(), bonus);
  const modelEvents: FeedbackEvent[] = [];
  const today = new Date().toISOString();
  if (learningEnabled()) after(() => storeEvents(modelEvents).then(() => undefined));
  if (body.offset && candidates.length > 1) {
    const n = body.offset % candidates.length;
    candidates = [...candidates.slice(n), ...candidates.slice(0, n)];
  }
  // The visitor's own keys go first; DI's free pool backs them up (or carries the whole design when they have none).
  if (useFree) candidates = [...candidates, ...(await houseCandidates(bonus, task, body.offset ?? 0, body.only ?? body.prefer))];
  const pin = (sig: string | undefined) => (c: Candidate) => `${c.provider.id}:${c.model}` === sig;
  if (body.only && process.env.DI_TEST_PIN === '1') candidates = candidates.filter(pin(body.only));
  else if (body.prefer) candidates = [...candidates.filter(pin(body.prefer)), ...candidates.filter((c) => !pin(body.prefer)(c))];

  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      send('plan', {
        brandName: plan.brandName, industry: plan.industry, tone: plan.tone, kind: kind.id, width: kind.width, height: kind.height ?? null,
        concept: { id: concept.id, title: concept.title, archetype: concept.archetype, tagline: concept.tagline, fonts: concept.fonts, palette: concept.palette, mode: concept.mode, archetypeId: concept.archetypeId, fontPairingId: concept.fontPairingId, accentHue: concept.accentHue },
        concepts: plan.concepts.map((c) => ({ id: c.id, title: c.title, archetype: c.archetype, accent: c.palette.accent, canvas: c.palette.canvas, display: c.fonts.display })),
        skills: brain.topics[kind.brainTopic].skills.map((s) => s.name),
        css: concept.css,
        arm: strategy?.id ?? null,
      });
      const tried = new Set<string>();
      let attempts = 0;
      let carry = ''; // a good part-design from a model that failed mid-way: the next model finishes it
      const left = () => BUDGET_MS - (Date.now() - started);
      // Candidates are re-checked each round: pacing waits and cooldowns change while earlier ones run.
      while (attempts < MAX_ATTEMPTS && !req.signal.aborted) {
        const now = Date.now();
        const open = candidates.filter((c) => !tried.has(`${c.keyId}:${c.model}`) && !(c.provider.maxPrompt && promptChars > c.provider.maxPrompt));
        if (!open.length || left() < 25_000) break;
        // Take the best one that is ready now or within a few seconds; otherwise the one that frees up first.
        const ready = open.find((c) => waitFor(c, now) <= 8_000) ?? [...open].sort((a, b) => waitFor(a, now) - waitFor(b, now))[0];
        const c = ready;
        const sig = `${c.keyId}:${c.model}`;
        tried.add(sig);
        attempts++;
        const house = c.keyId.startsWith('house:');
        const wait = waitFor(c);
        if (wait > left() - 30_000) continue;
        if (wait > 0) await sleep(wait, req.signal);
        send('model', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, providerName: house ? `DI free · ${c.provider.name}` : c.provider.name, model: c.model, attempt: attempts, free: house, relay: carry.length > 0 });
        let text = carry;
        const t0 = Date.now();
        let calls = 0;
        let firstToken = 0;
        const info: StreamInfo = {};
        try {
          const cap = c.provider.maxOut ?? 16000;
          let maxTokens = kind.id === 'deck' || kind.id === 'landing' || kind.id === 'brand' || mode === 'refine' ? 20000 : 14000;
          const run = async (msgs: ChatMessage[]) => {
            if (waitFor(c) > 0) await sleep(waitFor(c), req.signal);
            markUsed(c);
            calls++;
            // Hard deadline for every call: the request must answer inside the platform's time limit.
            const signal = AbortSignal.any([req.signal, AbortSignal.timeout(Math.max(1000, left() - 5_000))]);
            for await (const delta of streamChat(c, system, msgs, { signal, maxTokens, info, firstTokenMs: Math.min(FIRST_TOKEN_MS, left() - 10_000), stallMs: STALL_MS })) {
              if (!firstToken) firstToken = Date.now() - t0;
              text += delta;
              send('delta', { t: delta });
            }
          };
          const cont = (sofar: string) => [
            {
              role: 'user' as const,
              content: `${messages[0].content.slice(0, 1500)}\n\nYou were writing the complete HTML document for this and your output was cut off. These are the last characters written so far:\n\n${sofar.slice(-3500)}\n\nContinue EXACTLY from the next character. Output only the remaining HTML, with no repetition, no markdown fences and no commentary, until </html>.`,
            },
          ];
          if (carry) {
            const before = text.length;
            await run(cont(carry));
            text = stitch(text.slice(0, before), text.slice(before));
          } else {
            try {
              await run(messages);
            } catch (e) {
              // Output limit too high for this model: retry once with a smaller budget (continuations finish the rest).
              if (!(e instanceof ProviderError && e.kind === 'context') || text) throw e;
              maxTokens = 4000;
              await run(messages);
            }
          }
          // Free tiers often cap output length: ask the same model to continue exactly where it stopped, as many
          // times as its cap needs and the time budget allows.
          const perCall = Math.min(maxTokens, cap) * 3.2;
          const maxCont = Math.min(12, Math.ceil((task.expectChars * 1.4) / perCall) + 1);
          for (let k = 0; k < maxCont && text.length > 300 && !/<\/html>\s*(```)?\s*$/i.test(text.trim()) && left() > 20_000; k++) {
            const before = text.length;
            await run(cont(text));
            text = stitch(text.slice(0, before), text.slice(before));
            if (text.length - before < 50) break;
          }
          const html = extractHtml(text);
          if (!/<\/(body|html)>/i.test(html) || html.length < 400) throw new ProviderError('model', 'The model stopped before finishing the design.');
          const q = scoreDesign(html, kind.id, task.expectChars);
          // A broken design is a failed attempt while there's time to get a better one from the next model.
          if (q.score < MIN_QUALITY && attempts < MAX_ATTEMPTS && left() > 90_000 && candidates.some((x) => !tried.has(`${x.keyId}:${x.model}`)))
            throw new ProviderError('model', `Low quality output (${q.score}/100): ${q.issues.slice(0, 2).join(' ')}`);
          modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: 'ok', ms: Date.now() - t0, job: kind.id, qa: q.score });
          send('done', { html: injectTokens(html, concept), provider: house ? `DI free · ${c.provider.id}` : c.provider.id, model: c.model, keyId: house ? 'house' : c.keyId, chars: html.length, free: house, quality: q.score, issues: q.issues.slice(0, 6), seconds: Math.round((Date.now() - started) / 1000), calls, ttft: firstToken, ms: Date.now() - t0 });
          controller.close();
          return;
        } catch (e) {
          if ((e as Error).name === 'AbortError' && req.signal.aborted) break;
          const err = e instanceof ProviderError ? e : new ProviderError('server', (e as Error).message);
          modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: err.kind, ms: Date.now() - t0, job: kind.id });
          const cooldownMs = err.kind === 'rate' ? err.retryAfterMs ?? 60_000 : err.kind === 'quota' ? err.retryAfterMs ?? 6 * 3600_000 : err.kind === 'auth' ? 24 * 3600_000 : err.kind === 'server' || err.kind === 'network' ? 30_000 : 0;
          if (house) coolHouse(err.kind === 'rate' || err.kind === 'model' || err.kind === 'context' ? `${c.keyId}|${c.model}` : c.keyId, err.kind === 'model' || err.kind === 'context' ? 10 * 60_000 : cooldownMs);
          // Keep a substantial, still-open document so the next model can finish it instead of starting over.
          const partial = extractHtml(text);
          const relay = !/^Low quality/.test(err.message) && text.length > 4000 && /<(!doctype|html)/i.test(text) && !/<\/html>/i.test(partial);
          carry = relay ? text : '';
          send('rotate', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, model: c.model, kind: err.kind, message: err.message.slice(0, 200), cooldownMs: house ? 0 : cooldownMs, partial: text.length > 0, keep: relay, free: house });
        }
      }
      send('error', { message: tried.size ? `Tried ${tried.size} model${tried.size > 1 ? 's' : ''} and none finished. The free models may be busy: try again in a minute, or add your own key for priority.` : 'No model is available right now. Try again in a minute.' });
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
}
