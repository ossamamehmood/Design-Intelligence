/**
 * POST /api/region: select and regenerate. One element of a finished design and what should change in, the new
 * element out (JSON). Two free models write it at once on different providers; the first usable answer wins.
 */
import { after } from 'next/server';
import { planDesign } from '@/lib/engine/engine.mjs';
import { getLearning } from '@/lib/learned';
import { modelBonus, type FeedbackEvent } from '@/lib/engine/learning';
import { learningEnabled, sourceId, storeEvents } from '@/lib/learnStore';
import { allowFree, houseCandidates, type Task } from '@/lib/freePool';
import { buildCandidates, type KeyConfig } from '@/lib/providers';
import { raceContent } from '@/lib/compose/race';
import { rankForDesign, recordRun } from '@/lib/modelRank';
import { providerUrlOk } from '@/lib/netGuard';
import { IMAGE_LOADER } from '@/lib/compose/kit';
import { PHOTO_CSS } from '@/lib/prompt';
import { forRegion, MAX_CSS, MAX_ELEMENT, readFragment, regionPhotos, regionPrompt, regionSystem, tokenNames } from '@/lib/region';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

interface Body {
  brief: string;
  kind?: string;
  concept?: number;
  brandColor?: string;
  theme?: 'light' | 'dark' | 'auto';
  keys?: KeyConfig[];
  cooldown?: Record<string, number>;
  useFree?: boolean;
  element: string;
  css?: string;
  outline?: string;
  instruction: string;
  photosReady?: boolean; // the page already has DI's photo loader
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (!body.brief || typeof body.brief !== 'string' || body.brief.length > 8000) return Response.json({ error: 'A brief of up to 8000 characters is required.' }, { status: 400 });
  if (typeof body.element !== 'string' || body.element.length < 3 || body.element.length > MAX_ELEMENT * 2) return Response.json({ error: 'Select a smaller part of the design (a section or less).' }, { status: 413 });
  if (typeof body.instruction !== 'string' || !body.instruction.trim() || body.instruction.length > 2000) return Response.json({ error: 'Say what should change.' }, { status: 400 });
  const keys = Array.isArray(body.keys) ? (await Promise.all(body.keys.map(async (k) => (k?.provider !== 'custom' || (await providerUrlOk(k.baseUrl)) ? k : null)))).filter((k): k is KeyConfig => Boolean(k)) : [];
  const hasOwnKeys = keys.some((k) => !k.disabled && (k.key || k.sealed || k.provider === 'custom'));
  const useFree = body.useFree !== false;
  if (!hasOwnKeys && !useFree) return Response.json({ error: 'Add an AI key in Settings, or turn on DI free models.' }, { status: 400 });
  if (!hasOwnKeys && !allowFree(sourceId(req))) return Response.json({ error: "You've used today's free designs. Add your own key to keep going." }, { status: 429 });

  const kind = typeof body.kind === 'string' ? body.kind.slice(0, 20) : 'landing';
  const plan = planDesign(body.brief, { mode: body.theme === 'light' || body.theme === 'dark' ? body.theme : undefined, brandColor: body.brandColor });
  const concept = plan.concepts[Math.min(Math.max(body.concept ?? 0, 0), plan.concepts.length - 1)];
  const css = typeof body.css === 'string' ? body.css.slice(0, MAX_CSS) : '';
  const element = forRegion(body.element);
  const system = regionSystem(plan, concept, tokenNames(`${concept.css} ${css}`));
  const messages = [{ role: 'user' as const, content: regionPrompt({ brief: body.brief, element, css, outline: typeof body.outline === 'string' ? body.outline : '', instruction: body.instruction.trim() }) }];

  const { model: learned } = await getLearning();
  const bonus = (p: string, m: string) => modelBonus(learned, `${p}:${m}`, kind);
  const promptChars = system.length + messages[0].content.length;
  const task: Task = { kind, mode: 'refine', promptChars, expectChars: Math.max(1500, Math.round(element.length * 1.4)), budgetMs: 90_000, oneCall: true };
  const own = buildCandidates(keys, body.cooldown, Date.now(), bonus);
  const house = useFree ? rankForDesign(await houseCandidates(bonus, task, 0), kind, bonus) : [];
  const candidates = [...own, ...house].filter((c) => !(c.provider.maxPrompt && promptChars > c.provider.maxPrompt));
  if (!candidates.length) return Response.json({ error: 'No model is available right now. Try again in a minute.' }, { status: 503 });

  const events: FeedbackEvent[] = [];
  const today = new Date().toISOString();
  if (learningEnabled()) after(() => storeEvents(events).then(() => undefined));
  const sig = (c: { provider: { id: string }; model: string }) => `${c.provider.id}:${c.model}`;
  const maxTokens = Math.min(16_000, Math.max(2500, Math.round(element.length / 2.2)));
  const r = await raceContent(candidates, kind, system, messages, {
    signal: req.signal,
    deadlineMs: 100_000,
    parallel: 2,
    maxParallel: 3,
    widenMs: 15_000,
    maxTokens,
    good: 0.9,
    firstTokenMs: 30_000,
    read: (text) => readFragment(text, element),
  }, {
    fail: (c, err, ms) => {
      events.push({ v: 1, ts: today, source: 'server', kind: 'model', model: sig(c).toLowerCase().slice(0, 80), outcome: err.kind, ms, job: kind });
      if (err.kind !== 'auth') recordRun(sig(c), kind, { ok: false, ms });
    },
    ok: (c, _cov, ms) => {
      events.push({ v: 1, ts: today, source: 'server', kind: 'model', model: sig(c).toLowerCase().slice(0, 80), outcome: 'ok', ms, job: kind });
      recordRun(sig(c), kind, { ok: true, ms });
    },
  });
  const frag = (r.raw as { html?: string } | null)?.html;
  if (!frag || r.cov < 0.9) return Response.json({ error: r.tried ? `Tried ${r.tried} model${r.tried > 1 ? 's' : ''} and none gave a usable answer. Try again, or select a smaller part.` : 'The models are busy. Try again in a minute.' }, { status: 503 });
  const html = regionPhotos(frag, body.element, concept);
  const needsPhotos = /data-di-src=/.test(html) && !body.photosReady;
  const w = r.winner;
  const houseWin = !!w?.keyId.startsWith('house:');
  return Response.json({
    html,
    ...(needsPhotos ? { head: PHOTO_CSS, tail: IMAGE_LOADER } : {}),
    provider: w ? (houseWin ? `DI free · ${w.provider.id}` : w.provider.id) : 'DI',
    model: w?.model ?? '',
    ms: r.ms,
    tried: r.tried,
  });
}
