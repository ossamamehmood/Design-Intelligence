/**
 * di-bench: DI's release gate. A fixed set of 30 briefs across 12 formats and every style family, run through the
 * real /api/generate route (Best mode), rendered in Chromium with fonts loaded, audited like the Studio preview and
 * judged by DI's free visual critic. Scores are kept per format, so a change that helps landing pages but breaks
 * posters is caught.
 *
 *   npx tsx scripts/di-bench.ts --base http://localhost:3100 [--against http://localhost:3200] [--runs 1]
 *       [--fix] [--set thin|skills] [--only poster,social] [--concurrency 3] [--label 2.7.0] [--shots DIR] [--save-baseline] [--margin 8]
 *
 * --against runs a second server (usually main) on the same briefs at the same moment, so model luck and rate
 * limits hit both sides alike: the fair way to compare two builds. Results go to bench/results/<label>.json. Without
 * --against, the run is compared to bench/baseline.json and the command fails (exit 1) when any format's mean drops
 * by more than --margin points or the overall mean drops at all beyond noise (half the margin).
 *
 * Score per design, as in the eval: 25% server checks, 25% rendered audit, 50% critic, out of 100. The rendered audit
 * now includes the visual hierarchy check (one focal point, at most three display sizes, a clear step between levels).
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser } from 'playwright';
import { audit } from './render-audit';
import { critique } from '../lib/critic';
import { generate } from './eval-designs';

const arg = (name: string, def = '') => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : def;
};
const FIX = process.argv.includes('--fix');

/** DI's automatic fix pass, as the Studio sends it: the serious layout issues the render found, nothing else. */
async function refine(base: string, brief: string, kind: string, html: string, issues: string[], content: unknown): Promise<{ html?: string }> {
  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ mode: 'refine', brief, kind, html, instruction: '', issues, content, keys: [], useFree: true }),
    signal: AbortSignal.timeout(240_000),
  }).catch(() => null);
  const text = res ? await res.text().catch(() => '') : '';
  const done = [...text.matchAll(/event: (\w+)\ndata: (.*)\n/g)].map((m) => ({ e: m[1], d: JSON.parse(m[2]) })).find((x) => x.e === 'done')?.d;
  return { html: done?.html };
}
const here = path.dirname(new URL(import.meta.url).pathname);
const BENCH_DIR = path.join(here, '..', 'bench');

/** Never change a brief in place (that breaks comparisons with older results): add a new one with a new id. */
export const BENCH: Array<{ id: string; kind: string; family: string; brief: string }> = [
  // Social posts
  { id: 'post-ceramics', kind: 'social', family: 'soft', brief: 'Instagram post for Halden Ceramics: handmade stoneware mugs, new autumn glaze collection, shop online.' },
  { id: 'post-jazz', kind: 'social', family: 'editorial', brief: 'Instagram post for Nightjar, a jazz bar in Lisbon, announcing Thursday late sessions with live trios. Moody, warm, a little playful.' },
  { id: 'post-saas', kind: 'social', family: 'structured', brief: 'LinkedIn post for Ledgerly, bookkeeping for small cafes, announcing automatic receipt matching. Clear, confident, not corporate.' },
  { id: 'post-y2k', kind: 'social', family: 'nostalgic', brief: 'Instagram post for Glitter Byte, a vintage electronics resale shop, dropping a batch of translucent 2000s handhelds. Y2K, chrome, acid colours.' },
  { id: 'post-bakery', kind: 'social', family: 'soft', brief: 'Instagram post for Crumb & Co, a neighbourhood bakery in Leeds, introducing a sourdough subscription. Hand-made, friendly, naive illustration feel.' },
  { id: 'post-gallery', kind: 'social', family: 'expressive', brief: 'Instagram post for Kunsthalle Nord announcing the opening of "Noise Fields", an exhibition of sound sculpture. Anti-design, raw, confident.' },
  // Stories
  { id: 'story-sale', kind: 'story', family: 'expressive', brief: 'Instagram story for Rove, an outdoor gear shop, for its end-of-season sale on tents and sleeping bags. Energetic.' },
  { id: 'story-spa', kind: 'story', family: 'luxe', brief: 'Instagram story for Aster Spa in Bath announcing evening thermal sessions. Quiet luxury, calm, generous space.' },
  { id: 'story-app', kind: 'story', family: 'luxe', brief: 'Instagram story for Lumen, a sleep tracking app, launching its new wind-down mode. Liquid glass, soft light, dark.' },
  // Posters
  { id: 'poster-gig', kind: 'poster', family: 'editorial', brief: 'Gig poster for the band Salt Static playing The Lexington, London. Loud, graphic, risograph feel.' },
  { id: 'poster-talk', kind: 'poster', family: 'editorial', brief: 'Poster for a public lecture, "Cities After Cars", at the Bartlett School of Architecture. Intelligent, editorial.' },
  { id: 'poster-deco', kind: 'poster', family: 'nostalgic', brief: 'Poster for the Gatsby Gala, a black-tie fundraiser for the Brighton Museum. Art Deco, gold and black, elegant.' },
  { id: 'poster-synth', kind: 'poster', family: 'nostalgic', brief: 'Poster for Night Drive, a synthwave club night in Manchester. Retrowave, neon horizon, chrome type.' },
  { id: 'poster-punk', kind: 'poster', family: 'nostalgic', brief: 'Poster for Spit & Sawdust, a punk all-dayer in Bristol with six bands. Cut-and-paste, photocopied, loud.' },
  // Thumbnails, covers, link previews
  { id: 'thumb-tech', kind: 'thumbnail', family: 'expressive', brief: 'YouTube thumbnail for a video called "I built a robot that waters my plants". Bold, curious, readable at a glance.' },
  { id: 'thumb-cook', kind: 'thumbnail', family: 'soft', brief: 'YouTube thumbnail for "Ramen from scratch in 30 minutes" on the Small Kitchen channel. Warm, appetising.' },
  { id: 'thumb-finance', kind: 'thumbnail', family: 'structured', brief: 'YouTube thumbnail for "Index funds explained simply" on the Plain Money channel. Calm, trustworthy, clear.' },
  { id: 'cover-podcast', kind: 'cover', family: 'expressive', brief: 'Podcast cover for "Night Shift", interviews with people who work while the city sleeps. Moody, graphic, nocturnal.' },
  { id: 'cover-album', kind: 'cover', family: 'luxe', brief: 'Album cover for "Aurora Lines", an ambient electronic record by Mira Holt. Aurora retro-futurism, soft gradients of light.' },
  { id: 'link-blog', kind: 'linkpreview', family: 'structured', brief: 'Link preview image for the Fieldnote blog post "How we cut our cloud bill by moving to one region". Clean, technical.' },
  // Pages and screens
  { id: 'landing-app', kind: 'landing', family: 'structured', brief: 'Landing page for Tidewell, a tide and swell forecasting app for surfers in Cornwall: hero with a live forecast card, how it works, spot alerts, pricing (free and 4 pounds a month), FAQ.' },
  { id: 'landing-brand', kind: 'landing', family: 'luxe', brief: 'Landing page for Oreum, a small-batch Korean skincare brand built on fermented rice. Calm, premium, tactile.' },
  { id: 'landing-bento', kind: 'landing', family: 'structured', brief: 'Landing page for Stackly, a calendar and task app for freelancers, showing its features as a bento grid. Crisp, modern, friendly.' },
  { id: 'landing-clay', kind: 'landing', family: 'soft', brief: 'Landing page for Pip, a pocket money app for kids and parents. Claymorphism, soft 3D shapes, playful but trustworthy.' },
  { id: 'deck-pitch', kind: 'deck', family: 'structured', brief: 'Pitch deck for Brewlab, a specialty coffee roaster in Lahore raising a seed round: problem, product, market, traction, team, ask.' },
  { id: 'deck-zine', kind: 'deck', family: 'editorial', brief: 'Deck for Riso Club, a community print studio, explaining its membership to the city arts council. Zine and risograph look.' },
  { id: 'app-habit', kind: 'app', family: 'structured', brief: 'Mobile app home screen for Sprout, a plant care app: today\'s watering list, plant health, reminders. Material 3 Expressive.' },
  { id: 'dash-energy', kind: 'dashboard', family: 'luxe', brief: 'Dashboard for Gridline, a home energy monitor: today\'s usage, solar generation, battery level, cost this month. Dark, precise.' },
  { id: 'email-launch', kind: 'email', family: 'editorial', brief: 'Launch email for Fold, a paper notebook brand, introducing its first dot-grid planner. Editorial, warm, simple.' },
  { id: 'logo-medieval', kind: 'logo', family: 'expressive', brief: 'Logo concepts for Ironwood Mead, a small meadery in Somerset. Future Medieval: blackletter energy, modern restraint.' },
];

type Row = { id: string; kind: string; family: string; side: string; run: number; ok: boolean; seconds: number; model?: string; server?: number; audit?: number; critic?: number; score?: number; worst?: string; issues?: string[]; fixed?: boolean; error?: string };

const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

async function one(browser: Browser, base: string, side: string, b: (typeof BENCH)[number], run: number, shots: string): Promise<Row> {
  const g = await generate(b.brief, b.kind, base);
  if (!g.html) return { id: b.id, kind: b.kind, family: b.family, side, run, ok: false, seconds: g.seconds, error: g.error };
  if (shots) fs.writeFileSync(path.join(shots, `${side}-${b.id}-${run}.html`), g.html);
  let a = await audit(browser, g.html, b.kind, shots ? path.join(shots, `${side}-${b.id}-${run}.png`) : undefined, { fonts: true });
  // --fix: what a person sees in the Studio. A design with a serious layout issue gets DI's automatic fix pass, kept
  // only if its layout check doesn't score lower (as the Studio does).
  let fixed: boolean | undefined;
  if (FIX && a.serious.length) {
    const f = await refine(base, b.brief, b.kind, g.html, a.serious, g.done?.content);
    const fa = f.html ? await audit(browser, f.html, b.kind, shots ? path.join(shots, `${side}-${b.id}-${run}.fix.png`) : undefined, { fonts: true }) : null;
    fixed = !!(fa && fa.score >= a.score);
    if (fixed) a = fa!;
  }
  const c = a.jpeg ? await critique(a.jpeg, { brief: b.brief }).catch(() => null) : null;
  const server = Number(g.done?.quality ?? 0);
  const score = Math.round(0.25 * server + 0.25 * Math.max(0, a.score) + 0.5 * (c ? c.overall * 10 : (server + Math.max(0, a.score)) / 2));
  return { id: b.id, kind: b.kind, family: b.family, side, run, ok: true, seconds: g.seconds, model: `${g.done?.provider}:${g.done?.model}`, server, audit: a.score, critic: c?.overall, score, worst: c?.worst, issues: a.issues.slice(0, 6), ...(fixed != null ? { fixed } : {}) };
}

export function summarise(rows: Row[]) {
  const ok = rows.filter((r) => r.ok);
  const group = (key: 'kind' | 'family') => Object.fromEntries([...new Set(rows.map((r) => r[key]))].sort().map((k) => [k, mean(ok.filter((r) => r[key] === k).map((r) => r.score!))]));
  return {
    designs: rows.length,
    finished: ok.length,
    score: mean(ok.map((r) => r.score!)),
    critic: mean(ok.filter((r) => r.critic != null).map((r) => r.critic!)),
    audit: mean(ok.map((r) => r.audit!)),
    seconds: mean(ok.map((r) => r.seconds)),
    byFormat: group('kind'),
    byFamily: group('family'),
  };
}

/** The gate: which formats dropped by more than the margin, and whether the overall mean fell beyond noise. */
export function gate(now: ReturnType<typeof summarise>, base: ReturnType<typeof summarise>, margin: number): string[] {
  const fails: string[] = [];
  for (const [k, v] of Object.entries(now.byFormat)) {
    const b = base.byFormat[k];
    if (v != null && b != null && v < b - margin) fails.push(`${k} fell ${Math.round((b - v) * 10) / 10} points (${b} to ${v})`);
  }
  if (now.score != null && base.score != null && now.score < base.score - margin / 2) fails.push(`overall fell ${Math.round((base.score - now.score) * 10) / 10} points (${base.score} to ${now.score})`);
  if (now.finished < now.designs) fails.push(`${now.designs - now.finished} of ${now.designs} designs did not finish`);
  return fails;
}

/** Briefs that ask for a skill by what they say (scroll and pointer motion, 3D, floor plans, a site to take after): --set skills. */
const SKILLED: typeof BENCH = [
  { id: 'skill-scroll', kind: 'landing', family: 'structured', brief: 'Launch page for Halo, a noise-cancelling headphone, with a scroll-driven story and a subtle parallax hero.' },
  { id: 'skill-3d', kind: 'landing', family: 'expressive', brief: 'Product site for Orbit, a modular desk lamp, with a 3D product viewer that shows each part as you scroll.' },
  { id: 'skill-plan', kind: 'landing', family: 'luxe', brief: 'Website for Casa Alba, three new villas in Comporta, with floor plans and the light in each room.' },
  { id: 'skill-like', kind: 'landing', family: 'structured', brief: 'Pricing page like Linear for Tidewell, a bookkeeping app for small agencies.' },
];

/** One-line briefs, the way people really type them: the case DI's creative director is for (--set thin). */
export const THIN: Array<{ id: string; kind: string; family: string; brief: string }> = [
  { id: 'thin-pricing', kind: 'landing', family: 'structured', brief: 'Pricing page for Tidewell, a bookkeeping app for small agencies.' },
  { id: 'thin-coffee', kind: 'landing', family: 'soft', brief: 'Landing page for a coffee subscription.' },
  { id: 'thin-notes', kind: 'landing', family: 'structured', brief: 'Website for an AI note taking app called Murmur.' },
  { id: 'thin-yoga', kind: 'landing', family: 'luxe', brief: 'Yoga studio website, Lisbon.' },
  { id: 'thin-solar', kind: 'dashboard', family: 'structured', brief: 'Dashboard for a solar farm operator.' },
  { id: 'thin-meditate', kind: 'mobile', family: 'soft', brief: 'Home screen of a meditation app.' },
];

async function main() {
  const BASE = arg('base', 'http://localhost:3100');
  const AGAINST = arg('against');
  const RUNS = Math.max(1, Number(arg('runs', '1')));
  const ONLY = arg('only').split(',').filter(Boolean);
  const CONC = Math.max(1, Number(arg('concurrency', '3')));
  const MARGIN = Number(arg('margin', '8'));
  const LABEL = arg('label', new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'));
  const SHOTS = arg('shots');
  if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

  const set = (arg('set') === 'thin' ? THIN : arg('set') === 'skills' ? SKILLED : BENCH).filter((b) => !ONLY.length || ONLY.includes(b.kind) || ONLY.includes(b.id) || ONLY.includes(b.family));
  const sides: Array<[string, string]> = [['build', BASE], ...(AGAINST ? ([['against', AGAINST]] as Array<[string, string]>) : [])];
  const jobs = Array.from({ length: RUNS }, (_, r) => set.map((b) => ({ b, run: r + 1 }))).flat();
  const browser = await chromium.launch();
  const rows: Row[] = [];
  let next = 0;
  const worker = async () => {
    for (let j = next++; j < jobs.length; j = next++) {
      const { b, run } = jobs[j];
      // Both sides of one brief start together, so they meet the same model weather.
      const got = await Promise.all(sides.map(([side, base]) => one(browser, base, side, b, run, SHOTS)));
      for (const r of got) {
        rows.push(r);
        console.log(r.ok ? `  ${r.side.padEnd(7)} ${r.id.padEnd(15)} ${String(r.score).padStart(3)}  (server ${r.server}, audit ${r.audit}, critic ${r.critic ?? '-'}/10)  ${r.seconds}s  ${r.model}${r.worst ? `  · ${r.worst.slice(0, 70)}` : ''}` : `  ${r.side.padEnd(7)} ${r.id.padEnd(15)} FAIL ${r.seconds}s ${r.error}`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONC, jobs.length) }, worker));
  await browser.close();

  const build = summarise(rows.filter((r) => r.side === 'build'));
  const against = AGAINST ? summarise(rows.filter((r) => r.side === 'against')) : undefined;
  const line = (n: string, s: ReturnType<typeof summarise>) => `${n}: ${s.finished}/${s.designs} · score ${s.score} · critic ${s.critic}/10 · audit ${s.audit} · ${s.seconds}s`;
  console.log(`\n${line('build', build)}`);
  if (against) console.log(line('against', against));
  console.log('\nBy format' + (against ? ' (build vs against)' : ''));
  for (const k of Object.keys(build.byFormat)) console.log(`  ${k.padEnd(12)} ${String(build.byFormat[k]).padStart(5)}${against ? `  ${String(against.byFormat[k]).padStart(5)}` : ''}`);

  fs.mkdirSync(path.join(BENCH_DIR, 'results'), { recursive: true });
  const out = path.join(BENCH_DIR, 'results', `${LABEL}.json`);
  fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), label: LABEL, runs: RUNS, build, against, rows }, null, 2) + '\n');
  console.log(`\nSaved ${path.relative(process.cwd(), out)}`);

  const basePath = path.join(BENCH_DIR, 'baseline.json');
  if (process.argv.includes('--save-baseline')) {
    fs.writeFileSync(basePath, JSON.stringify({ at: new Date().toISOString(), label: LABEL, ...build }, null, 2) + '\n');
    console.log('Saved as the baseline.');
    return;
  }
  const reference = against ?? (fs.existsSync(basePath) ? JSON.parse(fs.readFileSync(basePath, 'utf8')) : undefined);
  if (!reference) return;
  const fails = gate(build, reference, MARGIN);
  if (fails.length) {
    console.log(`\nGate FAILED (margin ${MARGIN}):\n  ${fails.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`\nGate passed (margin ${MARGIN}): no format fell by more than ${MARGIN} points.`);
}

if (process.argv[1] && /di-bench\.ts$/.test(process.argv[1])) main().catch((e) => { console.error(e); process.exit(1); });
