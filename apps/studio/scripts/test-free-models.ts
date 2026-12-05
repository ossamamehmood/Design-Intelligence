/**
 * Tests every free model DI Studio can reach, for real: each one designs through the actual /api/generate route
 * (DI's prompt, its continuation and quality logic), and every finished design is rendered in Chromium and run
 * through the same audit the Studio preview uses. Nothing is marked as working unless it produced a design.
 *
 *   DI_TEST_PIN=1 npx next dev -p 3100        (the server must allow pinning one model per request)
 *   npx tsx scripts/test-free-models.ts --base http://localhost:3100 --kinds social,landing [--only kilo:model]
 *     [--write lib/free-models.json] [--shots /tmp/shots] [--out /tmp/results.json]
 *
 * Every design is also judged by DI's visual critic (a free vision model; lib/critic.ts). Quality is 30% the server
 * checks, 20% the rendered audit and 50% the critic, because only eyes catch "competent but generic".
 * Run with NODE_USE_ENV_PROXY=1 behind a proxy (the critic calls out) and NO_PROXY=localhost.
 *
 * Output: per model, did it finish, server quality, rendered audit score, combined quality, seconds, time to first
 * token, characters per second, how many calls it needed (continuations), and why it failed when it did.
 * With --write, the measurements become the pool's catalogue (lib/free-models.json), which ranks the models.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { withBridge } from '../lib/client/bridge';
import { critique, type Critique } from '../lib/critic';

const arg = (name: string, def = '') => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const BASE = arg('base', 'http://localhost:3100');
const KINDS = arg('kinds', 'social').split(',').filter(Boolean);
const ONLY = arg('only');
const PROVIDERS_ONLY = arg('providers').split(',').filter(Boolean);
const WRITE = arg('write');
const SHOTS = arg('shots');
const OUT = arg('out');
const LONG_MIN_QUALITY = Number(arg('long-min', '50')); // only models that did a short design well get the long test

const BRIEFS: Record<string, string> = {
  social: 'Instagram post for Brewlab, a specialty coffee roaster in Lahore, announcing a new Ethiopian single origin, Yirgacheffe Konga. Warm, crafted.',
  landing: 'Landing page for Tidewell, a tide and swell forecasting app for surfers in Cornwall. Sections: hero with live forecast card, how it works, spot alerts, pricing (free and 4 pounds a month), testimonials from local surfers, FAQ, footer.',
  dashboard: 'Analytics dashboard for Ledgerly, a bookkeeping app for small cafes: revenue, cost of goods, margin, top items, weekly trend.',
  poster: 'Poster for Night Market Karachi, a food and music night market on 14 March at Frere Hall, 6pm to midnight.',
};
// Pacing per provider, matching what the pool itself respects (per-IP limits on anonymous tiers).
const GAP: Record<string, number> = { ovh: 31_000, 'pollinations-open': 16_000, llm7: 5_000, kilo: 2_000, 'chat-at': 3_000 };

interface Run {
  model: string;
  kind: string;
  ok: boolean;
  seconds: number;
  ttft?: number;
  chars?: number;
  cps?: number;
  calls?: number;
  serverQuality?: number;
  audit?: number;
  critic?: number;
  worst?: string;
  quality?: number;
  issues?: string[];
  auditIssues?: string[];
  error?: string;
  delivered?: string;
}

/** One design, retried once after a rate limit: a busy model says nothing about how well it designs. */
async function design(model: string, kind: string): Promise<Run & { html?: string }> {
  const r = await designOnce(model, kind);
  if (r.ok || !/\b(rate|429)\b/i.test(r.error ?? '')) return r;
  await new Promise((res) => setTimeout(res, 35_000));
  return designOnce(model, kind);
}

async function designOnce(model: string, kind: string): Promise<Run & { html?: string }> {
  const t = Date.now();
  const res = await fetch(`${BASE}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ brief: BRIEFS[kind] ?? BRIEFS.social, kind, keys: [], useFree: true, only: model }),
    signal: AbortSignal.timeout(300_000),
  }).catch((e: Error) => e);
  if (res instanceof Error) return { model, kind, ok: false, seconds: Math.round((Date.now() - t) / 1000), error: res.message };
  const text = await res.text();
  const events = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  const done = events.find((x) => x.e === 'done')?.d;
  const fails = events.filter((x) => x.e === 'rotate').map((x) => `${x.d.kind}: ${String(x.d.message).slice(0, 160)}`);
  const seconds = Math.round((Date.now() - t) / 1000);
  if (!done) return { model, kind, ok: false, seconds, error: fails.join(' | ') || events.find((x) => x.e === 'error')?.d?.message || text.slice(0, 200) };
  // The composer always finishes: when every model call failed it ships DI's own fallback copy. That is not the
  // model's work, so it must not count as a pass (it used to, and slow or broken models ranked as fast and good).
  if (done.composed && (!done.provider || done.provider === 'DI' || done.model === 'composer' || /no change/.test(String(done.model))))
    return { model, kind, ok: false, seconds, error: `no content from the model (DI fallback used)${fails.length ? ': ' + fails.join(' | ') : ''}` };
  if (done.composed && typeof done.coverage === 'number' && done.coverage < 50)
    return { model, kind, ok: false, seconds, error: `model filled only ${done.coverage}% of the copy` };
  const streamSecs = Math.max(1, (done.ms - (done.ttft ?? 0)) / 1000);
  return {
    model,
    kind,
    ok: true,
    seconds,
    ttft: Math.round((done.ttft ?? 0) / 100) / 10,
    chars: done.chars,
    cps: Math.round(done.chars / streamSecs),
    calls: done.calls ?? 1,
    serverQuality: done.quality,
    issues: done.issues,
    delivered: `${done.provider}:${done.model}`,
    html: done.html,
  };
}

async function audit(browser: Browser, html: string, kind: string, shot?: string): Promise<{ score: number; issues: string[]; jpeg?: string }> {
  const width = { landing: 1440, dashboard: 1440, poster: 1240, social: 1080 }[kind] ?? 1440;
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  try {
    // Fonts come from Google Fonts, which the test sandbox may not reach: don't wait on them.
    await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
    await page.setContent(withBridge(html, 'http://localhost'), { waitUntil: 'load', timeout: 30_000 });
    await page.waitForTimeout(600);
    const r = await page.evaluate(
      () =>
        new Promise<{ score: number; issues: Array<{ msg: string }> }>((resolve) => {
          addEventListener('message', (e) => {
            const m = (e as MessageEvent).data;
            if (m?.__di && m.type === 'audit' && typeof m.score === 'number') resolve(m);
          });
          postMessage({ __di: 1, type: 'audit' }, '*');
          setTimeout(() => resolve({ score: -1, issues: [{ msg: 'audit timed out' }] }), 8000);
        })
    );
    await page.evaluate(() => document.documentElement.classList.add('di-still')); // motion in its finished state
    if (shot) await page.screenshot({ path: shot, fullPage: kind !== 'landing', clip: kind === 'landing' ? { x: 0, y: 0, width, height: 2400 } : undefined }).catch(() => page.screenshot({ path: shot }));
    // What the critic sees: the first screens, as a compact JPEG.
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 70, clip: { x: 0, y: 0, width, height: Math.min(tall, kind === 'landing' ? 2400 : 2000) } }).catch(() => null);
    return { score: r.score, issues: r.issues.map((i) => i.msg), jpeg: jpeg ? `data:image/jpeg;base64,${jpeg.toString('base64')}` : undefined };
  } finally {
    await page.close();
  }
}

async function main() {
  const list = (await (await fetch(`${BASE}/api/free?all=1`)).json()) as { providers: Array<{ provider: string; keyless: boolean; models: Array<{ id: string; context?: number }> }> };
  const byProvider = list.providers.map((p) => ({ provider: p.provider, models: p.models.map((m) => ({ ...m, sig: `${p.provider}:${m.id}` })).filter((m) => !ONLY || m.sig === ONLY) })).filter((p) => p.models.length && (!PROVIDERS_ONLY.length || PROVIDERS_ONLY.includes(p.provider)));
  const total = byProvider.reduce((n, p) => n + p.models.length, 0);
  console.log(`Testing ${total} free models on ${byProvider.length} providers, kinds: ${KINDS.join(', ')}`);
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch();
  const runs: Run[] = [];
  const context: Record<string, number | undefined> = {};

  // Providers in parallel; models of one provider one after another, paced like the pool paces them.
  await Promise.all(
    byProvider.map(async ({ provider, models }) => {
      for (const m of models) {
        context[m.sig] = m.context;
        for (const kind of KINDS) {
          if (kind !== KINDS[0]) {
            const first = runs.find((r) => r.model === m.sig && r.kind === KINDS[0]);
            if (!first?.ok || (first.quality ?? 0) < LONG_MIN_QUALITY) continue;
          }
          const r = await design(m.sig, kind);
          if (r.ok && r.html) {
            const shot = SHOTS ? path.join(SHOTS, `${kind}--${m.sig.replace(/[^a-z0-9.-]+/gi, '_')}.png`) : undefined;
            if (shot) fs.writeFileSync(shot.replace(/\.png$/, '.html'), r.html);
            const a = await audit(browser, r.html, kind, shot).catch((e: Error) => ({ score: -1, issues: [e.message] }));
            r.audit = a.score;
            r.auditIssues = a.issues;
            const crit: Critique | null = a.jpeg ? await critique(a.jpeg, { brief: BRIEFS[kind] }).catch(() => null) : null;
            r.critic = crit?.overall;
            r.worst = crit?.worst;
            const parts: Array<[number, number]> = [[r.serverQuality ?? 0, 0.3]];
            if (a.score >= 0) parts.push([a.score, 0.2]);
            if (crit) parts.push([crit.overall * 10, 0.5]);
            r.quality = Math.round(parts.reduce((s2, [v, w]) => s2 + v * w, 0) / parts.reduce((s2, [, w]) => s2 + w, 0));
          }
          delete r.html;
          runs.push(r);
          console.log(
            r.ok
              ? `  ok   ${kind.padEnd(9)} ${m.sig.padEnd(52)} q=${r.quality} (server ${r.serverQuality}, audit ${r.audit}, critic ${r.critic ?? '-'}/10${r.worst ? ` "${r.worst}"` : ''})  ${r.seconds}s  ttft ${r.ttft}s  ${r.cps} c/s  ${r.chars} chars  ${r.calls} call(s)`
              : `  FAIL ${kind.padEnd(9)} ${m.sig.padEnd(52)} ${r.seconds}s  ${String(r.error).slice(0, 220)}`
          );
          await new Promise((res) => setTimeout(res, GAP[provider] ?? 2000));
        }
      }
    })
  );
  await browser.close();

  // Per model: the measurements the pool ranks with.
  const models: Record<string, Record<string, unknown>> = {};
  for (const sig of [...new Set(runs.map((r) => r.model))]) {
    const rs = runs.filter((r) => r.model === sig);
    const ok = rs.filter((r) => r.ok);
    // Busy is not broken: a model that was only ever rate-limited or out of quota is left unmeasured, not failed.
    if (!ok.length && rs.every((r) => /^(rate|quota)\b|429|rate.?limit/i.test(String(r.error)))) {
      console.log(`  skip ${sig}: only rate-limited, not recorded`);
      continue;
    }
    const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : undefined);
    models[sig] = {
      ok: ok.length > 0,
      quality: mean(ok.map((r) => r.quality ?? 0)),
      cps: mean(ok.map((r) => r.cps ?? 0)),
      ttft: mean(ok.map((r) => r.ttft ?? 0)),
      maxChars: ok.length ? Math.max(...ok.map((r) => Math.round((r.chars ?? 0) / Math.max(1, r.calls ?? 1)))) : undefined,
      context: context[sig],
      kinds: Object.fromEntries(rs.map((r) => [r.kind, r.ok ? { quality: r.quality, seconds: r.seconds } : { error: String(r.error).slice(0, 160) }])),
      error: ok.length ? undefined : String(rs[0]?.error ?? '').slice(0, 200),
      testedAt: new Date().toISOString(),
    };
  }
  const passed = Object.values(models).filter((m) => m.ok).length;
  console.log(`\n${passed} of ${Object.keys(models).length} models produced a finished design.`);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), runs, models }, null, 2));
  if (WRITE) {
    const prev = fs.existsSync(WRITE) ? JSON.parse(fs.readFileSync(WRITE, 'utf8')) : { models: {} };
    fs.writeFileSync(WRITE, JSON.stringify({ updatedAt: new Date().toISOString(), models: { ...prev.models, ...models } }, null, 2) + '\n');
    console.log(`Wrote ${WRITE}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
