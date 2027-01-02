/**
 * POST /api/generate: brief (or current design + instruction) in, a streamed design out.
 * DI's engine decides the direction and tokens, DI's skills shape the prompt, and the router tries the best
 * (key, model) first, rotating to the next on rate limits, empty quota, bad keys or outages, all within
 * one request. Server-sent events: plan, model, delta, rotate, done, error.
 */
import { after } from 'next/server';
import { planDesign, type StudioPlan } from '@/lib/engine/engine.mjs';
import brain from '@/lib/brain.json';
import crypto from 'node:crypto';
import { blueprintOf, blueprintText, chooseStrategy, modelBonus, pickExemplar, preferenceWeightsFrom, type FeedbackEvent } from '@/lib/engine/learning';
import { READABLE_MIN } from '@/lib/layoutGuard';
import { getLearning } from '@/lib/learned';
import { learningEnabled, sourceId, storeEvents } from '@/lib/learnStore';
import { allowFree, coolHouse, expectedChars, houseCandidates, markUsed, reportFail, reportOk, waitFor, type Task } from '@/lib/freePool';
import { buildCandidates, type Candidate, type KeyConfig } from '@/lib/providers';
import { ProviderError, streamChat, type ChatMessage, type StreamInfo } from '@/lib/llm';
import { applyLang, detectLang, langByCode, languageBlock } from '@/lib/lang';
import { buildSystemPrompt, extractHtml, stitch, injectTokens, kindById, refinePrompt, userPrompt, finishAgentHtml, fluidKind, forModel, inventedFacts, GROUNDED } from '@/lib/prompt';
import { themeCss } from '@/lib/compose/theme';
import { pickReference } from '@/lib/refs';
import { judgeWords } from '@/lib/agentJudge';
import { dropBriefEcho } from '@/lib/contentMend';
import { applyPatches, isPatchReply } from '@/lib/patch';
import { EDITOR_SYSTEM, MIN_KEPT, keepTheme, kept as keptShare, tokenBlockOf, wantsRebuild } from '@/lib/refine';
import { GRAPHIC_KINDS } from '@/lib/blueprints';
import { direct, directionBlock, directorPrompt, needsDirection } from '@/lib/director';
import { isWeakModel, rankForDesign, recordRun } from '@/lib/modelRank';
import { resolveUserReference, userReferenceBlock, type UserReference } from '@/lib/userRef';
import { withReferenceTokens, describeTokens } from '@/lib/refTokens';
import { scoreDesign } from '@/lib/quality';
import { canCompose, compose, CONTENT_CHARS, contentSystemPrompt, contentUserPrompt, draft, readStyle, replans, restyle, type Content } from '@/lib/compose';
import { raceContent } from '@/lib/compose/race';
import { copyScore } from '@/lib/compose/judge';
import { providerUrlOk } from '@/lib/netGuard';
import { pickStyle, styleById, styleBlock } from '@/lib/styles';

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
  engine?: 'agent' | 'compose' | 'freeform';
  reference?: UserReference; // the user's own reference: a website URL, a DESIGN.md or an image // agent (default): the model designs the page itself; compose: DI's section library renders model-written content
  content?: Content; // the current design's content, for refining a composed design
  best?: boolean; // Best mode: one design, more models write it at once, and the judge keeps the sharpest copy
  look?: string; // a style from DI's hierarchy (lib/styles): its id, or 'none' to skip the one the brief names
  style?: unknown; // a fresh design's theme: fill (auto, solid, gradient), radius, font pairing
  lang?: string; // the language to write the design in (a code from lib/lang); else the one the brief names or is written in
  runnerUp?: boolean; // Best mode: also send another model's finished design after the first (default on; the MCP endpoint turns it off)
}

const MAX_ATTEMPTS = 16; // models tried per design, across both rounds
const BUDGET_MS = 285_000; // inside Vercel's 300 s limit, with room to send the result
const STALL_MS = Number(process.env.DI_STALL_MS ?? 45_000); // a model silent this long mid-reply is abandoned
const FIRST_TOKEN_MS = Number(process.env.DI_FIRST_TOKEN_MS ?? 90_000);
const MIN_QUALITY = 35; // below this a design counts as a failed attempt while time allows another
const GOOD_QUALITY = 88; // a raced design this good ends the race at once
const RACE_GRACE_MS = 20_000;
// When every design in so far is thin for its format (a deck of bare headings, say), a richer lane still writing is
// worth a longer wait: fast models often finish first with a sketch while a stronger one is mid-way through.
const THIN_GRACE_MS = 45_000;
const isThin = (q: { issues: string[] }) => q.issues.some((i) => /\bthin for this format\b/i.test(i));
const ALT_WAIT_MS = Number(process.env.DI_ALT_WAIT_MS ?? 60_000); // after the design is sent, how long a second model may still finish its own // after the first finished design, how long a slower one may still beat it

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
  // A visitor's custom endpoint is only called if it is a public address (see lib/netGuard).
  body.keys = (await Promise.all(body.keys.map(async (k) => (k?.provider !== 'custom' || (await providerUrlOk(k.baseUrl)) ? k : null)))).filter((k): k is KeyConfig => Boolean(k));
  const hasOwnKeys = body.keys.some((k) => !k.disabled && (k.key || k.sealed || k.provider === 'custom'));
  const useFree = body.useFree !== false;
  if (!hasOwnKeys && !useFree) return Response.json({ error: 'Add an AI key in Settings, or turn on DI free models.' }, { status: 400 });
  if (!hasOwnKeys && !allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs. Add your own key (free from Gemini, Groq or OpenRouter) to keep going." }, { status: 429 });
  if (body.html && body.html.length > 400_000) return Response.json({ error: 'Design too large to refine.' }, { status: 413 });

  const kind = kindById(body.kind ?? 'landing');
  const { model: learned, strategies } = await getLearning();
  const strategy = body.mode === 'refine' && body.arm ? strategies.find((s) => s.id === body.arm) ?? null : chooseStrategy(strategies, learned, kind.id);
  // The style: the one picked in the Studio, else one the brief names ("bento", "art deco"). It steers the engine
  // (starting archetype, light or dark, three ranked type pairings) and gives the designer its rules.
  const refiningAny = body.mode === 'refine' && !!(body.html || body.content);
  // The user's own reference (a site, a DESIGN.md, an image) is read first: its colours, fonts and light or dark page
  // become the design's tokens, and DI's own style and layout picks step aside for it.
  const mine = !refiningAny && body.engine !== 'compose' && body.reference ? await resolveUserReference(body.reference, req.signal) : null;
  const rt = mine?.tokens;
  const look = mine || body.look === 'none' || refiningAny ? null : styleById(body.look) ?? pickStyle(body.brief);
  const prefs = preferenceWeightsFrom(learned) as { archetypes?: Record<string, number> } | undefined;
  const plan: StudioPlan = planDesign(body.brief, {
    prefs: (look ? { fontPairings: {}, ...prefs, archetypes: { ...prefs?.archetypes, [look.base]: Math.max(prefs?.archetypes?.[look.base] ?? 0, 0) + 4 } } : prefs) as never,
    mode: body.theme === 'light' || body.theme === 'dark' ? body.theme : rt?.mode ?? look?.mode,
    brandColor: body.brandColor ?? rt?.accent,
    fontPairingId: readStyle(body.style)?.font,
    fontPairingIds: look?.pairings,
  });
  const picked = plan.concepts[Math.min(Math.max(body.concept ?? 0, 0), plan.concepts.length - 1)];
  const concept = rt ? withReferenceTokens(picked, rt) : picked;
  const refining = body.mode === 'refine' && !!(body.html || body.content);
  // Composed jobs: the model writes a small content JSON and DI's section library designs it (fast, reliable).
  // The agent designs every page itself. DI's composer only renders older composed designs (a refine of one) or when
  // asked for by name. An agent design carries { agent: true, style } as its content, so its theme survives refines.
  const agentContent = !!(body.content as { agent?: unknown } | undefined)?.agent;
  const composing = canCompose(kind.id) && (refining ? !!body.content && !agentContent : body.engine === 'compose');
  // The agent designs from a DESIGN.md reference: the one the brief names, or one DI matches to this direction.
  // The user's own reference (a site, a DESIGN.md, an image) wins over DI's library.
  const ref = composing || refining || mine ? null : pickReference(body.brief, plan, concept, body.concept ?? 0, kind.id);
  // DI's design memory: a fresh design may get the blueprint of one of the best designs DI has made in this format
  // (how it was built, never what it said). How often is decided by the memory's own on/off test.
  const memory = composing || refining || mine ? null : pickExemplar(learned, kind.id, concept.archetypeId);
  const bpid = composing || refining ? undefined : memory?.id ?? 'off';
  // This design's id: later signals about it (the critic, an export, a rating) find it by this.
  const did = crypto.randomBytes(6).toString('hex');
  // The language: the one picked in the Studio, else the one the brief names or is written in.
  const lang = langByCode(body.lang) ?? detectLang(body.brief);
  // A refine of a designed page edits it: no new direction, no design brief, and the page keeps its own theme.
  const editing = refining && !!body.html && !composing;
  const ownTheme = editing ? tokenBlockOf(body.html!) : null;
  const system = composing ? contentSystemPrompt(kind.id, plan, concept) : editing ? [EDITOR_SYSTEM, languageBlock(lang)].filter(Boolean).join('\n\n') : buildSystemPrompt(plan, concept, kind, { lessons: learned?.lessons, strategy: strategy?.text, blueprint: memory ? blueprintText(memory) : undefined, style: look ? styleBlock(look) : undefined, language: languageBlock(lang), brief: body.brief }, mine ? { block: userReferenceBlock(mine) } : ref);
  const patchBase = refining && body.html && !composing ? forModel(body.html) : undefined;
  const messages: ChatMessage[] = [
    {
      role: 'user',
      content: composing
        ? refining
          ? `${contentUserPrompt(body.brief)}\n\nCURRENT CONTENT (JSON):\n${JSON.stringify(body.content).slice(0, 30_000)}\n\nCHANGE REQUESTED: ${body.instruction || 'Make the copy sharper, more specific and more persuasive.'}${body.issues?.length ? `\nAlso address: ${body.issues.slice(0, 6).join(' ')}` : ''}\n\nReply with the complete updated JSON in the same shape. Keep everything the request does not touch. If the request is about colour, light/dark, a gradient or corner shape, also include "style": {"mode": "light" or "dark", "accent": "#RRGGBB", "fill": "solid" or "gradient", "accent2": "#RRGGBB" (gradient end), "radius": "sharp", "soft" or "round"} with only the keys that change.`
          : contentUserPrompt(body.brief)
        : refining && body.html
          ? refinePrompt(patchBase!, body.instruction ?? '', body.issues)
          : userPrompt(body.brief, { brandColor: body.brandColor, notes: GROUNDED.has(kind.id) ? 'People publish this as it is, so state only facts the brief gives: no offer, discount, free trial or session, price, date, year, opening hours, address, phone, email, statistic, rating or testimonial unless the brief says it.' : '' }),
    },
  ];

  const started = Date.now();
  const promptChars = system.length + messages.reduce((n, m) => n + m.content.length, 0);
  const mode = refining ? 'refine' : 'generate';
  const task: Task = { kind: kind.id, mode, promptChars, expectChars: composing ? CONTENT_CHARS[kind.id] ?? 3000 : expectedChars(kind.id, mode, body.html?.length), budgetMs: composing ? 60_000 : BUDGET_MS, oneCall: composing };
  const bonus = (p: string, m: string) => modelBonus(learned, `${p}:${m}`, kind.id);
  let candidates = buildCandidates(body.keys, body.cooldown, Date.now(), bonus);
  const modelEvents: FeedbackEvent[] = [];
  // What a scored design teaches: which strategy and blueprint made it (agent designs only: composed copy has none).
  const scored = composing ? {} : { arm: strategy?.id, ...(bpid ? { bpid } : {}), archetype: concept.archetypeId, fontPairing: concept.fontPairingId, ...(look ? { look: look.id } : {}) };
  const today = new Date().toISOString();
  if (learningEnabled()) after(() => storeEvents(modelEvents).then(() => undefined));
  if (body.offset && candidates.length > 1) {
    const n = body.offset % candidates.length;
    candidates = [...candidates.slice(n), ...candidates.slice(0, n)];
  }
  // The visitor's own keys go first; DI's free pool backs them up (or carries the whole design when they have none).
  if (useFree) candidates = [...candidates, ...(await houseCandidates(bonus, task, body.offset ?? 0, body.only ?? body.prefer))];
  // Agent jobs: DI's free pool leads with the models that design whole pages best and fastest right now: a prior
  // from DI's own runs, the daily measurements, live results on this server and what DI learned from everyone
  // (lib/modelRank). Explore rotates the leaders so three directions don't all queue on one model.
  if (!composing) {
    const own = candidates.filter((c) => !c.keyId.startsWith('house:'));
    const house = rankForDesign(candidates.filter((c) => c.keyId.startsWith('house:')), kind.id, bonus);
    const k = Math.min(4, house.length);
    const n = body.offset && k ? body.offset % k : 0;
    candidates = [...own, ...house.slice(n, k), ...house.slice(0, n), ...house.slice(k)];
  }
  const pin = (sig: string | undefined) => (c: Candidate) => `${c.provider.id}:${c.model}` === sig;
  if (body.only && process.env.DI_TEST_PIN === '1') candidates = candidates.filter(pin(body.only));
  else if (body.prefer) candidates = [...candidates.filter(pin(body.prefer)), ...candidates.filter((c) => !pin(body.prefer)(c))];

  async function composeFlow(send: (event: string, data: unknown) => void) {
    const big = kind.id === 'landing' || kind.id === 'deck';
    // Best mode only for a fresh design: a refine is one change, the fastest good answer is the right one.
    const best = !!body.best && !refining;
    // Instant first paint: the full design from DI's own content, replaced as soon as a model's copy arrives.
    const base = refining ? body.content : undefined;
    if (!refining) send('draft', { html: compose(kind.id, plan, concept, body.brief, null, undefined, readStyle(body.style)).html });
    const r = await raceContent(candidates, kind.id, system, messages, { signal: req.signal, deadlineMs: Math.min(70_000, BUDGET_MS - (Date.now() - started) - 10_000), parallel: best ? 3 : 2, maxTokens: big ? 7000 : 2500, softMs: big ? (best ? 28_000 : 20_000) : 12_000, graceMs: big ? (best ? 12_000 : 7000) : best ? 6000 : 3000, judge: best ? (raw) => copyScore(raw, body.brief) : undefined }, {
      start: (c, n) => {
        const house = c.keyId.startsWith('house:');
        send('model', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, providerName: house ? `DI free · ${c.provider.name}` : c.provider.name, model: c.model, attempt: n, free: house });
      },
      fail: (c, err, ms) => {
        const house = c.keyId.startsWith('house:');
        modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: err.kind, ms, job: kind.id });
        const cooldownMs = err.kind === 'rate' ? err.retryAfterMs ?? 60_000 : err.kind === 'quota' ? err.retryAfterMs ?? 6 * 3600_000 : err.kind === 'auth' ? 24 * 3600_000 : 0;
        send('rotate', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, model: c.model, kind: err.kind, message: err.message.slice(0, 200), cooldownMs: house ? 0 : cooldownMs, partial: false, keep: true, free: house });
      },
      ok: (c, cov, ms) => modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: 'ok', ms, job: kind.id, qa: Math.round(cov * 100) }),
    });
    // A colour or light/dark change re-plans the tokens; everything else is content. The style is stored in the
    // content, so a later refine ("tighten the copy") keeps the dark mode the user asked for earlier.
    let pl = plan;
    let cc = concept;
    // Models like to volunteer a new accent with a dark-mode switch: only take the keys the request is about.
    const asked = readStyle(r.raw?.style);
    const ask = `${body.instruction ?? ''}`;
    if (asked?.mode && !/\b(dark|light|night|white|black|mode|theme|invert)\b/i.test(ask)) delete asked.mode;
    if (asked?.accent && !/colou?r|accent|palette|brand|hue|tone|#[0-9a-f]{3}|\b(red|orange|amber|yellow|lime|green|teal|cyan|blue|indigo|violet|purple|pink|rose|gold|brown|warm|cool|vibrant|muted)\b/i.test(ask)) delete asked.accent;
    if (asked?.font) delete asked.font;
    if (asked?.fill && !/gradient|solid|flat|fill|ombre|fade/i.test(ask)) delete asked.fill;
    if (asked?.radius && !/round|sharp|corner|radius|square|pill|soft/i.test(ask)) delete asked.radius;
    if (asked?.accent2 && !/gradient/i.test(ask)) delete asked.accent2;
    const style = refining ? { ...readStyle((body.content as { style?: unknown } | undefined)?.style), ...asked } : readStyle(body.style);
    if (replans(style)) ({ plan: pl, concept: cc } = restyle(body.brief, concept, body.concept ?? 0, style!, { prefs: preferenceWeightsFrom(learned) as never, brandColor: body.brandColor }));
    // On a refine the user's instruction can add facts ("price is Rs 1,850"), so a post may state them too.
    const facts = refining && body.instruction ? `${body.brief}\n${body.instruction}` : body.brief;
    const out = compose(kind.id, pl, cc, facts, r.raw, base, style && Object.keys(style).length ? style : null);
    const q = scoreDesign(out.html, kind.id);
    const w = r.winner;
    const house = !!w?.keyId.startsWith('house:');
    send('done', {
      did,
      html: out.html,
      content: out.content,
      provider: w ? (house ? `DI free · ${w.provider.id}` : w.provider.id) : 'DI',
      model: w ? w.model : refining ? 'no change (models busy)' : 'composer',
      keyId: w ? (house ? 'house' : w.keyId) : 'house',
      chars: out.html.length,
      free: house || !w,
      quality: q.score,
      issues: q.issues.slice(0, 6),
      coverage: Math.round(r.cov * 100),
      seconds: Math.round((Date.now() - started) / 1000),
      ms: r.ms,
      tried: r.tried,
      composed: true,
    });
  }

  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // After the design is sent, only a runner-up ('alternate') may follow; a reader that went away is ignored.
      let sealed = false;
      const send = (event: string, data: unknown) => {
        if (sealed && event !== 'alternate') return;
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          /* the reader cancelled */
        }
      };
      send('plan', {
        brandName: plan.brandName, industry: plan.industry, tone: plan.tone, kind: kind.id, width: kind.width, height: kind.height ?? null,
        concept: { id: concept.id, title: concept.title, archetype: concept.archetype, tagline: concept.tagline, fonts: concept.fonts, palette: concept.palette, mode: concept.mode, archetypeId: concept.archetypeId, fontPairingId: concept.fontPairingId, accentHue: concept.accentHue },
        concepts: plan.concepts.map((c) => ({ id: c.id, title: c.title, archetype: c.archetype, accent: c.palette.accent, canvas: c.palette.canvas, display: c.fonts.display })),
        skills: brain.topics[kind.brainTopic].skills.map((s) => s.name),
        css: concept.css,
        arm: strategy?.id ?? null,
      });
      // The creative director turns a short brief into a plan the designer builds around (lib/director). It only
      // adds: when no model answers in time, the design starts from the plain brief.
      if (!composing && !refining && process.env.DI_DIRECTOR !== '0' && needsDirection(body.brief, kind.id)) {
        const d = await direct(candidates, directorPrompt(kind.id, body.brief, { brand: plan.brandName, industry: plan.industry, tone: [plan.tone].flat().join(', '), archetype: concept.archetype, mode: concept.mode, grounded: GROUNDED.has(kind.id) }), { signal: req.signal, parallel: body.best ? 3 : 2 });
        if (d) {
          messages[0] = { ...messages[0], content: messages[0].content + directionBlock(d.text) };
          send('direct', { plan: d.text });
        }
      }
      if (composing) {
        await composeFlow(send);
        controller.close();
        return;
      }
      const tried = new Set<string>();
      let attempts = 0;
      let carry = ''; // a good part-design from a model that failed mid-way: the next model finishes it
      const left = () => BUDGET_MS - (Date.now() - started);
      // One design asked for (Best): two models from different providers race, the first to write streams live,
      // and DI keeps the better design. Explore (three directions) and refines run one model at a time.
      // Canvas designs are short and live or die on one idea, so three models race for them; pages race two.
      const lanes = body.best && !refining ? (GRAPHIC_KINDS.has(kind.id) ? 3 : 2) : 1;
      type Lane = { c: Candidate; sig: string; text: string; ctrl: AbortController };
      const running = new Map<string, Lane>();
      let leader: string | null = null;
      let kept = false; // the client kept a failed lane's part-design (a relay): the next lane continues it
      const results: Array<{ lane: Lane; html: string; q: ReturnType<typeof scoreDesign>; calls: number; ttft: number; ms: number }> = [];
      let firstResultAt = 0;
      const grace = () => (results.length && results.every((r) => isThin(r.q)) ? THIN_GRACE_MS : RACE_GRACE_MS);
      const enough = () => results.some((r) => r.q.score >= GOOD_QUALITY) || (results.length > 0 && (running.size === 0 || Date.now() - firstResultAt > grace()));
      // The visible stream follows one lane; when it fails, the next running lane takes over from what it has.
      const lead = (sig: string | null) => {
        leader = sig;
        const l = sig ? running.get(sig) : null;
        if (l?.text) send('delta', { t: l.text });
      };

      const attempt = async (lane: Lane) => {
        const { c, sig } = lane;
        const house = c.keyId.startsWith('house:');
        const t0 = Date.now();
        let calls = 0;
        let firstToken = 0;
        const info: StreamInfo = {};
        try {
          const wait = waitFor(c);
          if (wait > left() - 30_000) throw new ProviderError('rate', 'Busy for longer than this design can wait.');
          if (wait > 0) await sleep(wait, AbortSignal.any([req.signal, lane.ctrl.signal]));
          const cap = c.provider.maxOut ?? 16000;
          let maxTokens = kind.id === 'deck' || kind.id === 'landing' || kind.id === 'brand' || mode === 'refine' ? 20000 : 14000;
          const run = async (msgs: ChatMessage[]) => {
            if (waitFor(c) > 0) await sleep(waitFor(c), AbortSignal.any([req.signal, lane.ctrl.signal]));
            markUsed(c);
            calls++;
            // Hard deadline for every call: the request must answer inside the platform's time limit.
            const signal = AbortSignal.any([req.signal, lane.ctrl.signal, AbortSignal.timeout(Math.max(1000, left() - 5_000))]);
            for await (const delta of streamChat(c, system, msgs, { signal, maxTokens, info, firstTokenMs: Math.min(FIRST_TOKEN_MS, left() - 10_000), stallMs: STALL_MS })) {
              if (!firstToken) firstToken = Date.now() - t0;
              lane.text += delta;
              if (leader === null) lead(sig);
              else if (leader === sig) send('delta', { t: delta });
            }
          };
          const cont = (sofar: string) => [
            {
              role: 'user' as const,
              content: `${messages[0].content.slice(0, 1500)}\n\nYou were writing the complete HTML document for this and your output was cut off. These are the last characters written so far:\n\n${sofar.slice(-3500)}\n\nContinue EXACTLY from the next character. Output only the remaining HTML, with no repetition, no markdown fences and no commentary, until </html>.`,
            },
          ];
          if (lane.text) {
            const before = lane.text.length;
            await run(cont(lane.text));
            lane.text = stitch(lane.text.slice(0, before), lane.text.slice(before));
          } else {
            try {
              await run(messages);
            } catch (e) {
              // Output limit too high for this model: retry once with a smaller budget (continuations finish the rest).
              if (!(e instanceof ProviderError && e.kind === 'context') || lane.text) throw e;
              maxTokens = 4000;
              await run(messages);
            }
          }
          // Free tiers often cap output length: ask the same model to continue exactly where it stopped, as many
          // times as its cap needs and the time budget allows.
          const perCall = Math.min(maxTokens, cap) * 3.2;
          const maxCont = Math.min(12, Math.ceil((task.expectChars * 1.4) / perCall) + 1);
          for (let k = 0; k < maxCont && lane.text.length > 300 && !isPatchReply(lane.text) && !/<\/html>\s*(```)?\s*$/i.test(lane.text.trim()) && left() > 20_000; k++) {
            const before = lane.text.length;
            await run(cont(lane.text));
            lane.text = stitch(lane.text.slice(0, before), lane.text.slice(before));
            if (lane.text.length - before < 50) break;
          }
          // A refine may answer with edit blocks; they apply to the page the model was shown.
          const patched = refining && patchBase && isPatchReply(lane.text) ? applyPatches(patchBase, lane.text) : null;
          if (patched && !patched.applied) throw new ProviderError('model', 'None of the model\'s edits matched the design.');
          const html = patched ? extractHtml(patched.html) : extractHtml(lane.text);
          if (editing && !wantsRebuild(body.instruction ?? '')) {
            // Most edits failing, or most of the page gone, means the model did not edit: ask the next one.
            if (patched && patched.failed > patched.applied) throw new ProviderError('model', "Most of the model's edits did not match the design.");
            if (keptShare(patchBase!, html) < MIN_KEPT) throw new ProviderError('model', 'The model rewrote the page instead of editing it.');
          }
          if (!/<\/(body|html)>/i.test(html) || html.length < 400) throw new ProviderError('model', 'The model stopped before finishing the design.');
          const q = scoreDesign(html, kind.id, task.expectChars);
          const words = judgeWords(html, body.brief, plan.brandName);
          q.score = Math.max(0, q.score - words.penalty);
          q.issues = [...words.issues, ...q.issues];
          // A broken design is a failed attempt while there's time to get a better one from the next model.
          if (q.score < MIN_QUALITY && attempts < MAX_ATTEMPTS && left() > 90_000 && candidates.some((x) => !tried.has(`${x.keyId}:${x.model}`))) {
            // A weak design is a finished run with a low score, not a broken model: the ranking learns from the
            // score, and the model stays available (a cooldown here benched DI's best designer after one off result).
            recordRun(`${c.provider.id}:${c.model}`, kind.id, { ok: true, q: q.score, ms: Date.now() - t0 });
            modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: 'ok', ms: Date.now() - t0, job: kind.id, qa: q.score, ...scored });
            throw new ProviderError('model', `Low quality output (${q.score}/100): ${q.issues.slice(0, 2).join(' ')}`);
          }
          modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: 'ok', ms: Date.now() - t0, job: kind.id, qa: q.score, ...scored });
          recordRun(`${c.provider.id}:${c.model}`, kind.id, { ok: true, q: q.score, ms: Date.now() - t0 });
          reportOk(c);
          results.push({ lane, html, q, calls, ttft: firstToken, ms: Date.now() - t0 });
          if (!firstResultAt) firstResultAt = Date.now();
        } catch (e) {
          if ((e as Error).name === 'AbortError' && (req.signal.aborted || lane.ctrl.signal.aborted)) return;
          const err = e instanceof ProviderError ? e : new ProviderError('server', (e as Error).message);
          const weak = /^Low quality/.test(err.message);
          if (!weak) modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'model', model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), outcome: err.kind, ms: Date.now() - t0, job: kind.id });
          if (err.kind !== 'auth' && !weak) recordRun(`${c.provider.id}:${c.model}`, kind.id, { ok: false, ms: Date.now() - t0 });
          if (!weak) reportFail(c, err.kind);
          // Passing trouble (busy, an outage, a dropped connection): this model may get a second go later.
          if (!weak && (err.kind === 'server' || err.kind === 'network' || err.kind === 'rate')) passing.add(sig);
          const cooldownMs = err.kind === 'rate' ? err.retryAfterMs ?? 60_000 : err.kind === 'quota' ? err.retryAfterMs ?? 6 * 3600_000 : err.kind === 'auth' ? 24 * 3600_000 : err.kind === 'server' || err.kind === 'network' ? 30_000 : 0;
          // A keyless provider has no key to be wrong: an auth refusal there is about one model, so only it rests.
          // A keyless gateway lists paid and free models side by side: "payment required" or "sign in" is about that
          // one model. Benching the whole provider for it took every other free model there offline for hours.
          const keylessRefusal = !!c.provider.keyless && (err.kind === 'auth' || err.kind === 'quota');
          const perModel = err.kind === 'rate' || err.kind === 'model' || err.kind === 'context' || keylessRefusal;
          // A model that thought for the whole first-token wait and wrote nothing will do it again on the next page:
          // it rests an hour, not ten minutes, so it stops costing every design a minute and a half.
          const thinker = /kept thinking|whole budget thinking/.test(err.message);
          if (house && !weak) coolHouse(perModel ? `${c.keyId}|${c.model}` : c.keyId, thinker ? 60 * 60_000 : err.kind === 'model' || err.kind === 'context' ? 10 * 60_000 : keylessRefusal ? err.retryAfterMs ?? 15 * 60_000 : cooldownMs);
          // Keep a substantial, still-open document so the next model can finish it instead of starting over.
          const partial = extractHtml(lane.text);
          const relay = !weak && lane.text.length > 4000 && /<(!doctype|html)/i.test(lane.text) && !/<\/html>/i.test(partial);
          if (relay && lane.text.length > carry.length) carry = lane.text;
          const wasLeader = leader === sig;
          kept = wasLeader && relay && running.size <= 1;
          send('rotate', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, model: c.model, kind: err.kind, message: err.message.slice(0, 200), cooldownMs: house ? 0 : cooldownMs, partial: lane.text.length > 0, keep: kept, free: house });
          running.delete(sig);
          if (wasLeader && !kept) lead([...running.values()].find((l) => l.text)?.sig ?? null);
          else if (wasLeader) leader = null;
          return;
        }
        running.delete(sig);
        if (leader === sig) lead([...running.values()].find((l) => l.text)?.sig ?? null);
      };

      // Picks the next model: ready now (or soon), and on a provider no running lane is using.
      const passing = new Set<string>();
      let called = 0; // models actually asked (`tried` also counts ones skipped because they are resting)
      let secondRound = false;
      const next = (): Lane | null => {
        while (attempts < MAX_ATTEMPTS && !req.signal.aborted && left() >= 25_000) {
          const now = Date.now();
          const busy = new Set([...running.values()].map((l) => l.c.provider.id));
          let open = candidates.filter((c) => !tried.has(`${c.keyId}:${c.model}`) && !(c.provider.maxPrompt && promptChars > c.provider.maxPrompt));
          // Every model tried and time left: give the ones that only hit passing trouble one more go.
          if (!open.length && !secondRound && passing.size && left() > 60_000) {
            secondRound = true;
            for (const sig of passing) tried.delete(sig);
            open = candidates.filter((c) => passing.has(`${c.keyId}:${c.model}`));
          }
          if (!open.length) return null;
          // Free models that measure far below the rest only run when no stronger one is left to try.
          const strong = open.filter((c) => !c.keyId.startsWith('house:') || !isWeakModel(c.provider.id, c.model, kind.id));
          if (strong.length) open = strong;
          const pool = open.filter((c) => !busy.has(c.provider.id));
          const from = pool.length ? pool : open;
          const c = from.find((x) => waitFor(x, now) <= 8_000) ?? [...from].sort((a, b) => waitFor(a, now) - waitFor(b, now))[0];
          const sig = `${c.keyId}:${c.model}`;
          tried.add(sig);
          attempts++;
          if (waitFor(c, now) > left() - 30_000) continue;
          const house = c.keyId.startsWith('house:');
          const lane: Lane = { c, sig, text: running.size === 0 && carry ? carry : '', ctrl: new AbortController() };
          if (lane.text) carry = '';
          send('model', { keyId: house ? 'house' : c.keyId, provider: c.provider.id, providerName: house ? `DI free · ${c.provider.name}` : c.provider.name, model: c.model, attempt: attempts, free: house, relay: lane.text.length > 0 });
          called++;
          return lane;
        }
        return null;
      };

      const inflight = new Set<Promise<void>>();
      while (!req.signal.aborted && !enough()) {
        while (running.size < lanes && results.length === 0) {
          const lane = next();
          if (!lane) break;
          running.set(lane.sig, lane);
          if (lane.text && leader === null) {
            // A relay: the client still shows the part-design when it kept it, so only new text follows.
            if (kept) leader = lane.sig;
            else lead(lane.sig);
            kept = false;
          }
          const p: Promise<void> = attempt(lane).finally(() => inflight.delete(p));
          inflight.add(p);
        }
        if (!inflight.size) break;
        // Wake when a lane ends, or when the grace for a slower, possibly better design runs out.
        await Promise.race([...inflight, ...(firstResultAt ? [sleep(Math.max(0, grace() - (Date.now() - firstResultAt)) + 10)] : [])]);
      }
      // Best mode: a slower lane still writing may become the runner-up the Studio's vision critic compares.
      const awaitAlternate = body.best && body.runnerUp !== false && !refining && inflight.size > 0 && !req.signal.aborted;
      if (!awaitAlternate) for (const l of running.values()) l.ctrl.abort();

      // Between raced designs, one that makes up offers or facts loses to one that doesn't.
      const facts = refining && body.instruction ? `${body.brief}\n${body.instruction}` : body.brief;
      const madeUp = new Map(results.map((r) => [r, GROUNDED.has(kind.id) ? inventedFacts(r.html, facts) : []]));
      const best = results.sort((a, b) => b.q.score - 10 * madeUp.get(b)!.length - (a.q.score - 10 * madeUp.get(a)!.length))[0];
      if (best) {
        const { lane, html, q } = best;
        const c = lane.c;
        const house = c.keyId.startsWith('house:');
        // DI's tokens (with the theme the user picked) go under the design, then the safety net and photos.
        const style = refining ? readStyle((body.content as { style?: unknown } | undefined)?.style) : readStyle(body.style);
        const themed = { ...concept, css: `${concept.css}\n${themeCss(concept, style ?? {})}` };
        const invented = madeUp.get(best)!;
        const issues = [...(invented.length ? [`States things the brief never gave (${invented.join(', ')}). Remove every made-up offer, price, date, time, opening hours, address, contact, statistic, rating and customer quote, and say true things from the brief instead (sample data inside a drawn product screen stays, wrapped in data-di-sample).`] : []), ...q.issues].slice(0, 6);
        // A design this good, with nothing made up, joins the candidates for DI's design memory (its blueprint only).
        if (q.score >= 85 && !invented.length) modelEvents.push({ v: 1, ts: today, source: 'server', kind: 'exemplar', did, job: kind.id, qa: q.score, model: `${c.provider.id}:${c.model}`.toLowerCase().slice(0, 80), arm: strategy?.id, archetype: concept.archetypeId, fontPairing: concept.fontPairingId, bp: blueprintOf(html) });
        send('done', { did, html: applyLang(finishAgentHtml(ownTheme ? keepTheme(html, ownTheme) : injectTokens(dropBriefEcho(html, body.brief), themed), concept, fluidKind(kind), READABLE_MIN[kind.id]), lang), content: { agent: true, ...(style ? { style } : {}) }, fix: invented.length ? [issues[0]] : [], reference: mine ? { name: mine.name, named: true, via: mine.via, read: rt ? describeTokens(rt) || undefined : undefined, seen: mine.seen } : ref ? { name: ref.card.name, named: ref.named } : null, referenceNote: body.reference && !mine ? "DI couldn't read your reference, so it designed from its own library." : undefined, provider: house ? `DI free · ${c.provider.id}` : c.provider.id, model: c.model, keyId: house ? 'house' : c.keyId, chars: html.length, free: house, quality: q.score, issues, seconds: Math.round((Date.now() - started) / 1000), calls: best.calls, ttft: best.ttft, ms: best.ms, raced: results.length > 1 ? results.map((r) => ({ model: r.lane.c.model, quality: r.q.score })) : undefined, alternate: awaitAlternate || (body.runnerUp !== false && results.length > 1) });
        sealed = true;
        // The runner-up: another model's finished design, sent after the first so nobody waits for it. The Studio
        // screenshots both, and its vision critic keeps the one that looks better. A slower lane gets a short window.
        const runnerUp = async () => {
          if (awaitAlternate) await Promise.race([Promise.all([...inflight]), sleep(Math.min(ALT_WAIT_MS, Math.max(0, left() - 8000)), req.signal)]);
          for (const l of running.values()) l.ctrl.abort();
          const alt = results
            .filter((r) => r !== best && r.q.score >= MIN_QUALITY + 25 && !(GROUNDED.has(kind.id) && inventedFacts(r.html, facts).length))
            .sort((a, b) => b.q.score - a.q.score)[0];
          if (!alt || req.signal.aborted || body.runnerUp === false) return;
          const ac = alt.lane.c;
          const ah = ac.keyId.startsWith('house:');
          send('alternate', { html: applyLang(finishAgentHtml(injectTokens(dropBriefEcho(alt.html, body.brief), themed), concept, fluidKind(kind), READABLE_MIN[kind.id]), lang), content: { agent: true, ...(style ? { style } : {}) }, provider: ah ? `DI free · ${ac.provider.id}` : ac.provider.id, model: ac.model, keyId: ah ? 'house' : ac.keyId, quality: alt.q.score, seconds: Math.round((Date.now() - started) / 1000) });
        };
        await runnerUp().catch(() => {});
        try {
          controller.close();
        } catch {
          /* already closed */
        }
        return;
      }
      // Every model failed: rather than leave the user with nothing, DI's composer lays out the brief (marked as such).
      if (!refining && body.engine !== 'freeform' && canCompose(kind.id) && !req.signal.aborted) {
        const out = compose(kind.id, plan, concept, body.brief, null, undefined, readStyle(body.style));
        send('done', { html: out.html, content: out.content, provider: 'DI', model: 'composer (free models busy)', keyId: 'house', chars: out.html.length, free: true, quality: scoreDesign(out.html, kind.id).score, issues: [], seconds: Math.round((Date.now() - started) / 1000), composed: true, called, ...(body.only && !called ? { skipped: candidates.length ? `resting for ${Math.ceil(Math.min(...candidates.map((c) => waitFor(c))) / 1000)} s` : 'not offered to this request' } : {}) });
        controller.close();
        return;
      }
      send('error', { message: tried.size ? `Tried ${tried.size} model${tried.size > 1 ? 's' : ''} and none finished. The free models may be busy: try again in a minute, or add your own key for priority.` : 'No model is available right now. Try again in a minute.' });
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store, no-transform', 'x-accel-buffering': 'no' } });
}
