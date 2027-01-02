/**
 * DI Composer, part 6: getting the content JSON fast and without failures. Two models from different providers
 * write it at the same time (hedged requests); the first usable answer wins and the others are cancelled. A model
 * that fails is replaced straight away by the next one. If nothing usable arrives in time, the best partial answer
 * (or DI's own content) is used, so a composed design never ends in an error.
 */
import { BUSY_AT, begin, coolHouse, end, inFlight, markUsed, reportFail, reportOk, waitFor } from '../freePool';
import { ProviderError, streamChat, type ChatMessage, type StreamInfo } from '../llm';
import type { Candidate } from '../providers';
import { parseJsonLoose } from './content';
import { coverage } from './index';

export interface RaceResult {
  raw: Record<string, unknown> | null;
  cov: number;
  /** cov, or with a judge, coverage blended with the judge's score: what the race kept the best answer by. */
  score?: number;
  winner?: Candidate;
  ms: number;
  tried: number;
}

export interface RaceHooks {
  start?: (c: Candidate, n: number) => void;
  fail?: (c: Candidate, err: ProviderError, ms: number) => void;
  ok?: (c: Candidate, cov: number, ms: number) => void;
}

export async function raceContent(
  candidates: Candidate[],
  kind: string,
  system: string,
  messages: ChatMessage[],
  opts: { signal: AbortSignal; deadlineMs: number; parallel?: number; maxTokens: number; good?: number; firstTokenMs?: number; softMs?: number; softCov?: number; widenMs?: number; maxParallel?: number; graceMs?: number; full?: number; judge?: (raw: Record<string, unknown> | null) => number; read?: (text: string) => { raw: Record<string, unknown> | null; cov: number } },
  hooks: RaceHooks = {}
): Promise<RaceResult> {
  const t0 = Date.now();
  const good = opts.good ?? 0.7;
  const base = opts.parallel ?? 2;
  // The race widens while nobody has won: one more model every widenMs, up to maxParallel.
  const widenMs = opts.widenMs ?? 8000;
  const maxParallel = Math.max(base, opts.maxParallel ?? 4);
  // Past softMs, a partial answer that covers softCov of the sections is good enough: DI fills the rest.
  const softMs = opts.softMs ?? Infinity;
  const softCov = opts.softCov ?? 0.5;
  // A fast answer that only just clears `good` leaves the rest to DI's generic copy. If another model is still
  // writing, wait up to graceMs for it and keep whichever answer covers more; a complete one ends the wait at once.
  const graceMs = opts.graceMs ?? 0;
  const full = opts.full ?? 0.95;
  let grace: ReturnType<typeof setTimeout> | undefined;
  let parallel = base;
  const all = new AbortController();
  const signal = AbortSignal.any([opts.signal, all.signal, AbortSignal.timeout(opts.deadlineMs)]);
  const queue = [...candidates];
  const busyProviders = new Set<string>();
  let active = 0;
  let tried = 0;
  let best: RaceResult = { raw: null, cov: 0, score: 0, ms: 0, tried: 0 };
  // How an answer is read: content JSON by default; other jobs (an edited fragment of a page) bring their own.
  const read = opts.read ?? ((text: string) => { const raw = parseJsonLoose(text); return { raw, cov: coverage(kind, raw) }; });
  // Best mode: answers are ranked by coverage and the judge's read of the copy, and a complete answer no longer
  // ends the race on its own while another model is still writing (the grace period decides).
  const judge = opts.judge;
  const rank = (raw: Record<string, unknown> | null, cov: number) => (judge && cov >= good ? cov * 0.55 + judge(raw) * 0.45 : cov * (judge ? 0.55 : 1));
  const keep = (raw: Record<string, unknown> | null, cov: number, c: Candidate) => {
    const sc = rank(raw, cov);
    if (sc > (best.score ?? best.cov)) best = { raw, cov, score: sc, winner: c, ms: 0, tried };
  };

  return new Promise<RaceResult>((resolve) => {
    let settled = false;
    const finish = (r: RaceResult) => {
      if (settled) return;
      settled = true;
      clearInterval(tick);
      clearTimeout(grace);
      all.abort();
      resolve({ ...r, ms: Date.now() - t0, tried });
    };
    signal.addEventListener('abort', () => finish(best), { once: true });

    // A model that failed for a passing reason (busy, an outage, a dropped connection) gets one more go once every
    // other model has been tried, if there's still time: a short outage never ends the race early.
    const again: Candidate[] = [];
    const retried = new Set<Candidate>();
    const refill = () => {
      if (queue.length || !again.length || opts.deadlineMs - (Date.now() - t0) < 25_000) return false;
      for (const c of again.splice(0)) {
        retried.add(c);
        queue.push(c);
      }
      return true;
    };

    const next = (): Candidate | undefined => {
      refill();
      const now = Date.now();
      const left = opts.deadlineMs - (now - t0);
      // Prefer a different provider from those already running, and one that is ready (or nearly) now.
      const ok = (c: Candidate) => waitFor(c, now) <= Math.min(4000, left - 15_000);
      // Quality order, but skip a model other visitors are already keeping busy while a free one is ready.
      const free = (c: Candidate) => ok(c) && inFlight(c) < BUSY_AT;
      const i = queue.findIndex((c) => free(c) && !busyProviders.has(c.provider.id));
      const j = i >= 0 ? i : (() => { const f = queue.findIndex(free); return f >= 0 ? f : queue.findIndex(ok); })();
      return j >= 0 ? queue.splice(j, 1)[0] : undefined;
    };

    const pump = () => {
      if (settled || grace) return;
      while (active < parallel) {
        const c = next();
        if (!c) break;
        active++;
        tried++;
        busyProviders.add(c.provider.id);
        void attempt(c).finally(() => {
          active--;
          busyProviders.delete(c.provider.id);
          if (!settled) {
            if (grace && active === 0) return finish(best);
            pump();
            if (active === 0 && !queue.some((x) => waitFor(x) < opts.deadlineMs - (Date.now() - t0) - 15_000) && !refill()) finish(best);
          }
        });
      }
      if (active === 0 && !settled) {
        // Nothing ready now: try again shortly if something frees up before the deadline, otherwise stop.
        const soonest = Math.min(...queue.map((c) => waitFor(c)), Infinity);
        if (soonest < opts.deadlineMs - (Date.now() - t0) - 15_000) setTimeout(pump, soonest + 50);
        else finish(best);
      }
    };

    const attempt = async (c: Candidate) => {
      const t = Date.now();
      hooks.start?.(c, tried);
      let text = '';
      begin(c);
      try {
        markUsed(c);
        const info: StreamInfo = {};
        const call = AbortSignal.any([signal, AbortSignal.timeout(Math.max(5000, opts.deadlineMs - (Date.now() - t0)))]);
        for await (const d of streamChat(c, system, messages, { signal: call, maxTokens: Math.min(opts.maxTokens, c.provider.maxOut ?? opts.maxTokens), temperature: 0.8, info, firstTokenMs: opts.firstTokenMs ?? 15_000, stallMs: 20_000 })) text += d;
        const { raw, cov } = read(text);
        keep(raw, cov, c);
        if (cov >= good) {
          reportOk(c);
          hooks.ok?.(c, cov, Date.now() - t);
          const left = opts.deadlineMs - (Date.now() - t0) - 5000;
          if ((!judge && best.cov >= full) || active <= 1 || graceMs <= 0 || left <= 0) return finish(best);
          grace ??= setTimeout(() => finish(best), Math.min(graceMs, left));
          return;
        }
        throw new ProviderError('model', raw ? `Incomplete content (${Math.round(cov * 100)}% of the sections).` : 'The model did not reply with JSON.');
      } catch (e) {
        if (settled) return;
        // A cut-off reply may still hold most of the content.
        if (text) {
          const r = read(text);
          keep(r.raw, r.cov, c);
        }
        const err = e instanceof ProviderError ? e : new ProviderError('server', (e as Error).message);
        if (c.keyId.startsWith('house:')) coolHouse(err.kind === 'rate' || err.kind === 'model' || err.kind === 'context' || ((err.kind === 'auth' || err.kind === 'quota') && !!c.provider.keyless) ? `${c.keyId}|${c.model}` : c.keyId, err.kind === 'model' ? 5 * 60_000 : err.kind === 'rate' ? err.retryAfterMs ?? 60_000 : err.kind === 'quota' ? err.retryAfterMs ?? 3600_000 : 30_000);
        reportFail(c, err.kind);
        if ((err.kind === 'server' || err.kind === 'network' || err.kind === 'rate') && !retried.has(c)) again.push(c);
        hooks.fail?.(c, err, Date.now() - t);
      } finally {
        end(c);
      }
    };

    const tick = setInterval(() => {
      if (settled) return;
      const el = Date.now() - t0;
      if (grace) return;
      if (el >= softMs && best.cov >= softCov) return finish(best);
      const want = Math.min(maxParallel, base + Math.floor(el / widenMs));
      if (want > parallel) {
        parallel = want;
        pump();
      }
    }, 500);
    pump();
  });
}
