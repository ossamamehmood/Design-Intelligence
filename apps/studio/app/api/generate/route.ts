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
import { allowFree, coolHouse, houseCandidates } from '@/lib/freePool';
import { buildCandidates, type KeyConfig } from '@/lib/providers';
import { ProviderError, streamChat, type ChatMessage } from '@/lib/llm';
import { buildSystemPrompt, extractHtml, stitch, injectTokens, kindById, refinePrompt, userPrompt } from '@/lib/prompt';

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
  offset?: number; // spread parallel variants across keys
  html?: string;
  instruction?: string;
  issues?: string[];
  arm?: string; // strategy used for the design being refined
  useFree?: boolean; // DI's built-in free model pool (default on)
}

const MAX_ATTEMPTS = 10;
const MAX_CONTINUATIONS = 3;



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

  const bonus = (p: string, m: string) => modelBonus(learned, `${p}:${m}`);
  let candidates = buildCandidates(body.keys, body.cooldown, Date.now(), bonus);
  const modelEvents: FeedbackEvent[] = [];
  const today = new Date().toISOString();
  if (learningEnabled()) after(() => storeEvents(modelEvents).then(() => undefined));
  if (body.offset && candidates.length > 1) {
    const n = body.offset % candidates.length;
    candidates = [...candidates.slice(n), ...candidates.slice(0, n)];
  }
  // The visitor's own keys go first; DI's free pool backs them up (or carries the whole design when they have none).
  if (useFree) {
    let house = await houseCandidates(bonus);
    if (body.offset && house.length > 1) {
      const n = body.offset % Math.min(house.length, 4);
      house = [...house.slice(n), ...house.slice(0, n)];
    }
    candidates = [...candidates, ...house];
  }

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
      for (const c of candidates) {
        if (attempts >= MAX_ATTEMPTS || req.signal.aborted) break;
        const sig = `${c.keyId}:${c.model}`;
        if (tried.has(sig)) continue;
        // Skip models whose prompt budget is too small for this request (e.g. refining a long design).
        if (c.provider.maxPrompt && system.length + messages.reduce((n, m) => n + m.content.length, 0) > c.provider.maxPrompt) continue;
        tried.add(sig);
        attempts++;
        const house = c.keyId.startsWith('house:');
        send('model', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, providerName: house ? `DI free · ${c.provider.name}` : c.provider.name, model: c.model, attempt: attempts, free: house });
        let text = '';
        const started = Date.now();
        try {
          let maxTokens = kind.id === 'deck' || kind.id === 'landing' || kind.id === 'brand' ? 20000 : 14000;
          const run = async (msgs: ChatMessage[]) => {
            for await (const delta of streamChat(c, system, msgs, { signal: req.signal, maxTokens })) {
              text += delta;
              send('delta', { t: delta });
            }
          };
          try {
            await run(messages);
          } catch (e) {
            // Output limit too high for this model: retry once with a smaller budget (continuations finish the rest).
            if (!(e instanceof ProviderError && e.kind === 'context') || text) throw e;
            maxTokens = 4000;
            await run(messages);
          }
          // Free tiers often cap output length: ask the same model to continue exactly where it stopped.
          for (let k = 0; k < MAX_CONTINUATIONS && text.length > 300 && !/<\/html>\s*(```)?\s*$/i.test(text.trim()); k++) {
            const before = text.length;
            // Send only the tail of what was written so far: works within small prompt budgets and saves tokens.
            const tail = text.slice(-3500);
            await run([{ role: 'user', content: `${messages[0].content.slice(0, 1500)}\n\nYou were writing the complete HTML document for this and your output was cut off. These are the last characters you wrote:\n\n${tail}\n\nContinue EXACTLY from the next character. Output only the remaining HTML, with no repetition, no markdown fences and no commentary, until </html>.` }]);
            text = stitch(text.slice(0, before), text.slice(before));
            if (text.length - before < 50) break;
          }
          const html = extractHtml(text);
          if (!/<\/(body|html)>/i.test(html) || html.length < 400) throw new ProviderError('model', 'The model stopped before finishing the design.');
          modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: 'ok', ms: Date.now() - started, job: kind.id });
          send('done', { html: injectTokens(html, concept), provider: house ? `DI free · ${c.provider.id}` : c.provider.id, model: c.model, keyId: house ? 'house' : c.keyId, chars: html.length, free: house });
          controller.close();
          return;
        } catch (e) {
          if ((e as Error).name === 'AbortError') break;
          const err = e instanceof ProviderError ? e : new ProviderError('server', (e as Error).message);
          modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: err.kind, ms: Date.now() - started, job: kind.id });
          const cooldownMs = err.kind === 'rate' ? err.retryAfterMs ?? 60_000 : err.kind === 'quota' ? 6 * 3600_000 : err.kind === 'auth' ? 24 * 3600_000 : err.kind === 'server' || err.kind === 'network' ? 30_000 : 0;
          if (house) coolHouse(err.kind === 'rate' || err.kind === 'model' || err.kind === 'context' ? `${c.keyId}|${c.model}` : c.keyId, err.kind === 'model' || err.kind === 'context' ? 10 * 60_000 : cooldownMs);
          // A failure after streaming started still rotates: the client resets the preview on "rotate".
          send('rotate', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, model: c.model, kind: err.kind, message: err.message.slice(0, 200), cooldownMs: house ? 0 : cooldownMs, partial: text.length > 0, free: house });
        }
      }
      send('error', { message: tried.size ? `All ${tried.size} model${tried.size > 1 ? 's' : ''} failed. The free models may be busy: try again in a minute, or add your own key for priority.` : 'No model is available right now. Add a key in Settings.' });
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
}
