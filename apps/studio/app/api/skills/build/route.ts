/**
 * POST /api/skills/build: write a new skill from a goal, or improve one (pasted or a GitHub link), using DI's scanned
 * skill library and open-source skills on GitHub as references. Streams NDJSON: {type:"step"} lines while it works,
 * then one {type:"done"} with the skill and its check, or {type:"error"}.
 */
import { allowFree } from '@/lib/freePool';
import { sourceId } from '@/lib/learnStore';
import { providerUrlOk } from '@/lib/netGuard';
import type { KeyConfig } from '@/lib/providers';
import { BuildError, runSkillBuild, type BuildArgs } from '@/lib/skillRun';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 150;

export async function POST(req: Request) {
  let body: BuildArgs;
  try {
    body = (await req.json()) as BuildArgs;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);
  const keys = Array.isArray(body.keys) ? (await Promise.all(body.keys.map(async (k) => (k?.provider !== 'custom' || (await providerUrlOk(k.baseUrl)) ? k : null)))).filter((k): k is KeyConfig => Boolean(k)) : [];
  const args: BuildArgs = {
    goal: str(body.goal, 2000),
    skill: str(body.skill, 60_000),
    url: str(body.url, 500),
    references: Array.isArray(body.references) ? body.references.filter((r): r is string => typeof r === 'string').slice(0, 3) : [],
    github: body.github !== false,
    keys,
    useFree: body.useFree !== false,
  };
  if (!args.goal?.trim() && !args.skill?.trim() && !args.url?.trim()) return Response.json({ error: 'Say what the skill should teach, or give a skill to improve.' }, { status: 400 });
  const hasOwnKeys = keys.some((k) => !k.disabled && (k.key || k.sealed || k.provider === 'custom'));
  if (!hasOwnKeys && !allowFree(sourceId(req))) return Response.json({ error: "You've used today's free runs. Add your own key to keep going." }, { status: 429 });

  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      const send = (o: unknown) => {
        try {
          ctrl.enqueue(enc.encode(JSON.stringify(o) + '\n'));
        } catch {
          /* client went away */
        }
      };
      try {
        const r = await runSkillBuild(args, req.signal, (message) => send({ type: 'step', message }));
        send({ type: 'done', ...r });
      } catch (err) {
        const e = err as BuildError;
        send({ type: 'error', error: e.message || 'Something went wrong. Try again.', ...(e.report ? { report: e.report } : {}) });
      }
      ctrl.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
