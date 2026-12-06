/**
 * GET /api/health: is DI up? Answers at once from what this server knows: how many free models it can reach, on
 * how many providers, and which providers are resting after an outage (see the circuit breakers in lib/freePool).
 *
 * GET /api/health?deep=1 also asks a few free models on different providers for a one-word reply, at the same
 * time, and says which answered. One answer is enough for DI to design. Deep checks are cached for two minutes,
 * so this can't be used to spend the free quotas. The uptime workflow calls it every hour.
 */
import pkg from '../../../package.json';
import { breakerStates, houseCandidates, reportFail, reportOk, type Task } from '@/lib/freePool';
import { ProviderError, streamChat } from '@/lib/llm';
import { rankForDesign } from '@/lib/modelRank';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Ping = { provider: string; model: string; ok: boolean; ms: number; error?: string };
let lastDeep: { at: number; pings: Ping[] } | null = null;

const TASK: Task = { kind: 'social', mode: 'generate', promptChars: 400, expectChars: 200, budgetMs: 30_000, oneCall: true };

async function ping(signal: AbortSignal): Promise<Ping[]> {
  const ranked = rankForDesign(await houseCandidates(() => 0, TASK), 'social');
  // The best model of each of the first four providers.
  const picks = ranked.filter((c, i) => ranked.findIndex((x) => x.provider.id === c.provider.id) === i).slice(0, 4);
  return Promise.all(
    picks.map(async (c): Promise<Ping> => {
      const t0 = Date.now();
      let text = '';
      try {
        for await (const d of streamChat(c, 'Reply with the single word OK.', [{ role: 'user', content: 'Health check: reply OK.' }], { signal: AbortSignal.any([signal, AbortSignal.timeout(25_000)]), maxTokens: 20, firstTokenMs: 20_000, stallMs: 10_000 })) text += d;
        if (!text.trim()) throw new ProviderError('model', 'empty reply');
        reportOk(c);
        return { provider: c.provider.id, model: c.model, ok: true, ms: Date.now() - t0 };
      } catch (e) {
        const err = e instanceof ProviderError ? e : new ProviderError('network', (e as Error).message);
        reportFail(c, err.kind);
        return { provider: c.provider.id, model: c.model, ok: false, ms: Date.now() - t0, error: err.kind };
      }
    })
  );
}

export async function GET(req: Request) {
  const deep = new URL(req.url).searchParams.get('deep') === '1';
  const cands = await houseCandidates(() => 0, TASK).catch(() => []);
  const providers = [...new Set(cands.map((c) => c.provider.id))];
  let pings: Ping[] | undefined;
  if (deep) {
    if (!lastDeep || Date.now() - lastDeep.at > 120_000) lastDeep = { at: Date.now(), pings: await ping(req.signal).catch(() => []) };
    pings = lastDeep.pings;
  }
  const resting = breakerStates();
  const answered = pings?.filter((p) => p.ok).length;
  const status = !cands.length || (pings && !answered) ? 'down' : resting.length || (pings && answered! < pings.length) ? 'degraded' : 'up';
  return Response.json(
    { status, version: pkg.version, models: cands.length, providers, resting, ...(pings ? { pings, checkedAt: new Date(lastDeep!.at).toISOString() } : {}) },
    { status: status === 'down' ? 503 : 200, headers: { 'cache-control': 'no-store' } }
  );
}
