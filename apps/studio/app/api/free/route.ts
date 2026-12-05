/**
 * GET /api/free → which free providers DI's built-in pool has (never the keys) and the models it found.
 * GET /api/free?probe=1 → also sends a tiny test prompt through the best model of every pool key and reports
 * status and latency: a health check for the free pool. Probing runs at most once a minute per instance.
 * GET /api/free?probe=design → runs one real design (a social post) through /api/generate on the free pool only
 * and reports which models were tried, which one delivered, how long it took and basic quality checks.
 * Add &model=provider:model to start with one model, &kind= and &brief= to change the job.
 * GET /api/free?kind=landing → the order DI would try free models in for that job, with expected seconds.
 * GET /api/free?roles=1 → which models do which job right now (design, refine, vision, photo) and which free tiers
 * the site could still switch on.
 */
import { streamChat, ProviderError } from '@/lib/llm';
import { roleMap } from '@/lib/roles';
import { allFreeModels, estimateSeconds, expectedChars, houseCandidates, measuredFor, poolSummary, type Task } from '@/lib/freePool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

let lastProbe = 0;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const probeKind = url.searchParams.get('probe');
  const probe = probeKind === '1';
  if (probeKind === 'design') {
    if (Date.now() - lastProbe < 60_000) return Response.json({ error: 'Probed less than a minute ago. Try again shortly.' }, { status: 429 });
    lastProbe = Date.now();
    const t = Date.now();
    const res = await fetch(new URL('/api/generate', url.origin), {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: req.headers.get('cookie') ?? '', 'x-vercel-protection-bypass': req.headers.get('x-vercel-protection-bypass') ?? '' },
      body: JSON.stringify({ brief: url.searchParams.get('brief') ?? 'Instagram post for Brewlab, a specialty coffee roaster in Lahore, announcing a new Ethiopian single origin. Warm, crafted.', kind: url.searchParams.get('kind') ?? 'social', keys: [], useFree: true, prefer: url.searchParams.get('model') ?? undefined }),
    });
    const text = await res.text();
    const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
    const done = events.find((x) => x.e === 'done')?.d as { html?: string; provider?: string; model?: string } | undefined;
    const html = done?.html ?? '';
    if (url.searchParams.get('raw') === '1' && html) return new Response(html, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return Response.json({
      ok: Boolean(html),
      seconds: Math.round((Date.now() - t) / 1000),
      tried: events.filter((x) => x.e === 'model').map((x) => `${x.d.provider}:${x.d.model}`),
      failures: events.filter((x) => x.e === 'rotate').map((x) => `${x.d.provider}:${x.d.model} ${x.d.kind}: ${String(x.d.message).slice(0, 300)}`),
      delivered: done ? `${done.provider}:${done.model}` : null,
      error: events.find((x) => x.e === 'error')?.d?.message ?? (res.ok ? null : text.slice(0, 200)),
      quality: (done as { quality?: number } | undefined)?.quality ?? null,
      issues: (done as { issues?: string[] } | undefined)?.issues ?? [],
      checks: html ? { chars: html.length, complete: /<\/html>/i.test(html), usesTokens: /var\(--color-/.test(html), lorem: /lorem ipsum/i.test(html), emoji: /[\u{1F300}-\u{1FAFF}]/u.test(html) } : null,
      preview: html.slice(0, 1500),
    });
  }
  if (url.searchParams.get('roles') === '1') return Response.json(await roleMap());
  if (url.searchParams.get('all') === '1') return Response.json({ providers: await allFreeModels() });
  const kind = url.searchParams.get('kind') ?? 'social';
  const task: Task = { kind, mode: 'generate', promptChars: 9000, expectChars: expectedChars(kind, 'generate'), budgetMs: 285_000 };
  const candidates = await houseCandidates(() => 0, task);
  const summary = poolSummary();
  if (!probe)
    return Response.json({
      ...summary,
      kind,
      candidates: candidates.map((c) => ({ model: `${c.provider.id}:${c.model}`, score: Math.round(c.score), seconds: Math.round(estimateSeconds(c.provider, c.model, task)), measured: measuredFor(c.provider.id, c.model) ?? null })),
    });
  if (Date.now() - lastProbe < 60_000) return Response.json({ error: 'Probed less than a minute ago. Try again shortly.' }, { status: 429 });
  lastProbe = Date.now();
  const firstPerKey = [...new Map(candidates.map((c) => [c.keyId, c])).values()];
  const results = await Promise.all(
    firstPerKey.map(async (c) => {
      const t = Date.now();
      let out = '';
      try {
        const ctrl = AbortSignal.timeout(40_000);
        for await (const d of streamChat(c, 'Reply with exactly: OK', [{ role: 'user', content: 'Say OK' }], { maxTokens: 20, signal: ctrl, temperature: 0 })) out += d;
        return { key: c.keyId, model: `${c.provider.id}:${c.model}`, ok: /ok/i.test(out), ms: Date.now() - t, reply: out.slice(0, 40) };
      } catch (e) {
        return { key: c.keyId, model: `${c.provider.id}:${c.model}`, ok: false, ms: Date.now() - t, error: e instanceof ProviderError ? `${e.kind}: ${e.message.slice(0, 120)}` : String((e as Error).message).slice(0, 120) };
      }
    })
  );
  return Response.json({ ...summary, results });
}
