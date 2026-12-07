/**
 * DI's fixed eval set: the same briefs, every time, so a change to prompts, ranking or models can be measured
 * instead of eyeballed. Each brief goes through the real /api/generate route in Best mode (what a visitor gets),
 * is rendered in Chromium, audited like the Studio preview, and judged by DI's free visual critic.
 *
 *   npx next dev -p 3100        (or next start)
 *   NODE_USE_ENV_PROXY=1 NO_PROXY=localhost npx tsx scripts/eval-designs.ts --base http://localhost:3100 \
 *     [--runs 3] [--only social-launch,poster-gig] [--shots /tmp/eval] [--out /tmp/eval.json] [--baseline scripts/eval-baseline.json] [--save-baseline]
 *
 * Score per design: 25% the server checks, 25% the rendered audit, 50% the critic (out of 100). Runs are averaged,
 * because free models vary from run to run (screenshot-to-code's evals average three runs for the same reason).
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { audit } from './render-audit';
import { critique } from '../lib/critic';

const arg = (name: string, def = '') => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const BASE = arg('base', 'http://localhost:3100');
const RUNS = Math.max(1, Number(arg('runs', '1')));
const ONLY = arg('only').split(',').filter(Boolean);
const SHOTS = arg('shots');
const OUT = arg('out');
const BASELINE = arg('baseline', path.join(path.dirname(new URL(import.meta.url).pathname), 'eval-baseline.json'));
const NO_CRITIC = process.argv.includes('--no-critic');

/** Varied on purpose: formats, industries, tones, with and without hard facts. Never change a brief in place: add one. */
export const EVAL_SET: Array<{ id: string; kind: string; brief: string }> = [
  { id: 'social-launch', kind: 'social', brief: 'Instagram post for Halden Ceramics: handmade stoneware mugs, new autumn glaze collection, shop online.' },
  { id: 'social-event', kind: 'social', brief: 'Instagram post for Nightjar, a jazz bar in Lisbon, announcing Thursday late sessions with live trios. Moody, warm, a little playful.' },
  { id: 'social-saas', kind: 'social', brief: 'LinkedIn post for Ledgerly, bookkeeping for small cafes, announcing automatic receipt matching. Clear, confident, not corporate.' },
  { id: 'story-sale', kind: 'story', brief: 'Instagram story for Rove, an outdoor gear shop, for its end-of-season sale on tents and sleeping bags. Energetic.' },
  { id: 'poster-gig', kind: 'poster', brief: 'Gig poster for the band Salt Static playing The Lexington, London. Loud, graphic, risograph feel.' },
  { id: 'poster-talk', kind: 'poster', brief: 'Poster for a public lecture, "Cities After Cars", at the Bartlett School of Architecture. Intelligent, editorial.' },
  { id: 'landing-app', kind: 'landing', brief: 'Landing page for Tidewell, a tide and swell forecasting app for surfers in Cornwall: hero with a live forecast card, how it works, spot alerts, pricing (free and 4 pounds a month), FAQ.' },
  { id: 'landing-brand', kind: 'landing', brief: 'Landing page for Oreum, a small-batch Korean skincare brand built on fermented rice. Calm, premium, tactile.' },
  { id: 'app-ops', kind: 'app', brief: 'Web app screen for Relay, an on-call incident tool: incident list with severity, the open incident with timeline and responders, a status page draft. Calm under pressure.' },
  { id: 'dashboard-energy', kind: 'dashboard', brief: 'Dashboard for Kilowatt, a community battery co-op: stored energy now, today in and out, savings per household, a week chart and the battery list.' },
  { id: 'infographic-water', kind: 'infographic', brief: 'Infographic for Brightwater Trust on how a city loses drinking water: leaks in old pipes, evaporation from open reservoirs, illegal connections and metering errors, and the four fixes that save the most.' },
  { id: 'appstore-habit', kind: 'appstore', brief: 'App Store screenshots for Stride, a habit tracker that builds streaks around one small daily action, with reminders, a weekly review and a home-screen widget.' },
  { id: 'flyer-market', kind: 'flyer', brief: 'A5 flyer for the Saturday farmers market at Hollin Yard: local cheese, sourdough, seasonal veg and live folk music, 8am to 1pm every Saturday.' },
  { id: 'card-studio', kind: 'card', brief: 'Business card for Mara Okafor, architect at Okafor Field Studio. Front: the studio mark. Back: name, role, mara@okaforfield.com, okaforfield.com.' },
  { id: 'social-arabic', kind: 'social', brief: 'منشور انستغرام لمقهى ريحان في عمّان يعلن عن قائمة الإفطار الجديدة: فطائر الزعتر، الشكشوكة، والقهوة العربية. دافئ وبسيط.' },
  { id: 'poster-japanese', kind: 'poster', brief: '京都の小さな書店「月灯書房」の夜の朗読会のポスター。毎月第一金曜日、午後七時から。静かで上品に。' },
];

type Result = { id: string; kind: string; run: number; ok: boolean; seconds: number; model?: string; server?: number; audit?: number; critic?: number; score?: number; worst?: string; issues?: string[]; error?: string };

export async function generate(brief: string, kind: string, base = BASE): Promise<{ html?: string; done?: Record<string, unknown>; seconds: number; error?: string }> {
  const t = Date.now();
  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ brief, kind, keys: [], useFree: true, best: true }),
    signal: AbortSignal.timeout(300_000),
  }).catch((e: Error) => e);
  if (res instanceof Error) return { seconds: Math.round((Date.now() - t) / 1000), error: res.message };
  // The route streams: the headers come back at once, so time the whole body, not the fetch.
  const text = await res.text().catch(() => '');
  const seconds = Math.round((Date.now() - t) / 1000);
  const ev = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) }));
  const done = ev.find((x) => x.e === 'done')?.d;
  if (!done?.html) return { seconds, error: ev.find((x) => x.e === 'error')?.d?.message ?? 'no design' };
  return { html: done.html, done, seconds };
}

const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

async function main() {
  const set = EVAL_SET.filter((b) => !ONLY.length || ONLY.includes(b.id));
  const browser = await chromium.launch();
  const results: Result[] = [];
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  for (let run = 1; run <= RUNS; run++) {
    for (const b of set) {
      const g = await generate(b.brief, b.kind);
      if (!g.html) {
        results.push({ id: b.id, kind: b.kind, run, ok: false, seconds: g.seconds, error: g.error });
        console.log(`  FAIL ${b.id.padEnd(15)} run ${run}  ${g.seconds}s  ${g.error}`);
        continue;
      }
      const a = await audit(browser, g.html, b.kind, SHOTS ? path.join(SHOTS, `${b.id}-${run}.png`) : undefined);
      const c = !NO_CRITIC && a.jpeg ? await critique(a.jpeg, { brief: b.brief }).catch(() => null) : null;
      const server = Number(g.done?.quality ?? 0);
      const score = Math.round(0.25 * server + 0.25 * Math.max(0, a.score) + 0.5 * (c ? c.overall * 10 : (server + Math.max(0, a.score)) / 2));
      const r: Result = { id: b.id, kind: b.kind, run, ok: true, seconds: g.seconds, model: `${g.done?.provider}:${g.done?.model}`, server, audit: a.score, critic: c?.overall, score, worst: c?.worst, issues: a.issues.slice(0, 6) };
      results.push(r);
      console.log(`  ok   ${b.id.padEnd(15)} run ${run}  score ${String(score).padStart(3)}  (server ${server}, audit ${a.score}, critic ${c?.overall ?? '-'}/10)  ${g.seconds}s  ${r.model}${c?.worst ? `  · ${c.worst.slice(0, 80)}` : ''}`);
    }
  }
  await browser.close();

  const ok = results.filter((r) => r.ok);
  const summary = {
    at: new Date().toISOString(),
    runs: RUNS,
    designs: results.length,
    finished: ok.length,
    score: mean(ok.map((r) => r.score!)),
    critic: mean(ok.filter((r) => r.critic != null).map((r) => r.critic!)),
    audit: mean(ok.map((r) => r.audit!)),
    seconds: mean(ok.map((r) => r.seconds)),
    perBrief: Object.fromEntries(set.map((b) => [b.id, mean(ok.filter((r) => r.id === b.id).map((r) => r.score!))])),
  };
  console.log(`\nEval: ${summary.finished}/${summary.designs} finished · score ${summary.score} · critic ${summary.critic}/10 · audit ${summary.audit} · ${summary.seconds}s average`);
  if (fs.existsSync(BASELINE)) {
    const base = JSON.parse(fs.readFileSync(BASELINE, 'utf8'));
    const d = (a: number | null, b: number | null) => (a == null || b == null ? 'n/a' : `${a - b >= 0 ? '+' : ''}${Math.round((a - b) * 10) / 10}`);
    console.log(`vs baseline (${base.at?.slice(0, 10)}): score ${d(summary.score, base.score)} · critic ${d(summary.critic, base.critic)} · seconds ${d(summary.seconds, base.seconds)}`);
  }
  if (process.argv.includes('--save-baseline')) fs.writeFileSync(BASELINE, JSON.stringify(summary, null, 2) + '\n');
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ summary, results }, null, 2));
}

if (process.argv[1] && /eval-designs\.ts$/.test(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
