/**
 * Every export in the Studio's Export menu, tested end to end in a real browser.
 *
 *   npx tsx scripts/export-e2e.ts [--url http://localhost:3999]   (default: builds nothing, starts `next start`)
 *
 * 1. Makes three real designs with the real /api/generate handler and a local mock model (no network): an agent
 *    landing page, a composed social post and a composed pitch deck (slides).
 * 2. Opens each one in the Studio (production build) and clicks every item in the Export menu.
 * 3. Checks every file: images decode at twice the design's size (one per slide for decks), the PDF and the
 *    PowerPoint have one page per slide, the Photoshop and Illustrator scripts and the React component parse, the
 *    SVG is well-formed, every JSON file parses, and every clipboard export puts the right thing on the clipboard.
 * Exits 1 if any export fails, with a table of what passed.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import JSZip from 'jszip';
import { transformSync } from 'esbuild';
import { chromium, type Page } from 'playwright';
import { startMock } from '../tests/mock-provider';

process.env.DI_LEARNING = 'off';
process.env.DI_FREE_KEYLESS = 'off';
process.env.DI_TEST_PIN = '1';
process.env.DI_ALLOW_PRIVATE_PROVIDERS = '1';

const ROOT = path.resolve(__dirname, '..');
const arg = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
const PORT = 3999;
let base = arg('--url') ?? '';
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'di-exports-'));

// ------------------------------------------------------------------------------------------ the designs

type Ev = { e: string; d: Record<string, unknown> };
async function design(brief: string, kind: string, model: string, extra: Record<string, unknown> = {}) {
  const mock = await startMock();
  try {
    const { POST } = await import('../app/api/generate/route');
    const keys = [{ id: 'c0', provider: 'custom', baseUrl: mock.url, key: 'test', pinnedModel: model }];
    const res = await POST(new Request('http://localhost/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ brief, kind, keys, useFree: false, only: `custom:${model}`, ...extra }) }));
    const text = await res.text();
    const evs: Ev[] = text.split('\n\n').filter(Boolean).map((c) => ({ e: c.match(/^event: (.+)$/m)?.[1] ?? '', d: JSON.parse(c.match(/^data: (.*)$/m)?.[1] ?? '{}') }));
    const plan = evs.find((x) => x.e === 'plan')?.d;
    const done = evs.find((x) => x.e === 'done')?.d;
    if (!plan || !done?.html) throw new Error(`no design for ${kind}: ${text.slice(0, 300)}`);
    return { plan, done };
  } finally {
    await mock.close();
  }
}

async function projects() {
  const make = async (id: string, title: string, brief: string, kind: string, model: string, extra: Record<string, unknown> = {}) => {
    const { plan, done } = await design(brief, kind, model, extra);
    return { id, title, brief, kind, concept: 0, theme: 'auto', plan, versions: [{ id: `${id}-v1`, at: Date.now(), html: done.html as string, note: 'Direction A', model: `custom · ${model}`, content: done.content }], updatedAt: Date.now() };
  };
  return [
    await make('p-landing', 'Export test landing', 'Landing page for Brewlab, a specialty coffee roaster in Lahore. Warm, editorial.', 'landing', 'ok'),
    await make('p-social', 'Export test social', 'Instagram post for Brewlab, a specialty coffee roaster in Lahore', 'social', 'json', { engine: 'compose' }),
    // The model replies in prose, so DI's composer lays the deck out from its own content: still 8 real slides.
    await make('p-deck', 'Export test deck', 'Pitch deck for Brewlab, a specialty coffee roaster in Lahore raising a seed round', 'deck', 'prose', { engine: 'compose' }),
  ];
}

// ------------------------------------------------------------------------------------------ file checks

const pngSize = (b: Buffer) => (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ? { w: b.readUInt32BE(16), h: b.readUInt32BE(20) } : null);
function jpegSize(b: Buffer) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i < b.length - 9; ) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    const len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
/** ExtendScript: plain ES3 JavaScript plus preprocessor lines (#target, #include) that only Adobe apps read. */
const parses = (code: string) => {
  if (!/^#target (photoshop|illustrator)/m.test(code)) throw new Error('no #target line');
  new vm.Script(code.replace(/^#(target|include|targetengine)\b.*$/gm, '')); // throws on a syntax error
  return true;
};
function tsxParses(code: string) {
  transformSync(code, { loader: 'tsx', jsx: 'preserve' }); // throws on a syntax error
  return /export default function/.test(code);
}

/** Duration and codec of an MP4: reads mvhd and looks for an avc1 sample entry. */
function mp4Info(b: Buffer): { seconds: number } | null {
  if (b.subarray(4, 8).toString('latin1') !== 'ftyp' || b.indexOf('avc1', 0, 'latin1') < 0) return null;
  const m = b.indexOf('mvhd', 0, 'latin1');
  if (m < 0) return null;
  const v = b[m + 4];
  const scale = v === 1 ? b.readUInt32BE(m + 24) : b.readUInt32BE(m + 16);
  const dur = v === 1 ? Number(b.readBigUInt64BE(m + 28)) : b.readUInt32BE(m + 20);
  return scale ? { seconds: dur / scale } : null;
}

// ------------------------------------------------------------------------------------------ the browser

type Row = { design: string; export: string; ok: boolean; note: string };
const rows: Row[] = [];

async function openProject(page: Page, title: string) {
  await page.goto(`${base}/studio`, { waitUntil: 'networkidle' });
  await page.getByRole('tab', { name: 'History' }).click();
  await page.getByRole('button', { name: new RegExp(title) }).first().click();
  // The preview renders the design; give fonts and layout a moment.
  await page.locator('iframe').first().waitFor({ state: 'attached', timeout: 20_000 });
  await page.waitForTimeout(2500);
}

async function clickExport(page: Page, label: RegExp) {
  await page.getByRole('button', { name: 'Export', exact: true }).click();
  await page.getByRole('menuitem', { name: label }).click();
}

async function downloads(page: Page, label: RegExp, n: number, timeout = 90_000): Promise<Buffer[]> {
  const files: Buffer[] = [];
  const got = new Promise<void>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`only ${files.length} of ${n} file(s) arrived`)), timeout);
    page.on('download', async (d) => {
      const p = path.join(OUT, `${Date.now()}-${d.suggestedFilename()}`);
      await d.saveAs(p);
      files.push(fs.readFileSync(p));
      if (files.length >= n) {
        clearTimeout(t);
        resolve();
      }
    });
  });
  await clickExport(page, label);
  try {
    await got;
  } finally {
    page.removeAllListeners('download');
  }
  return files;
}

async function clipboard(page: Page, label: RegExp): Promise<string> {
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await clickExport(page, label);
  for (let i = 0; i < 60; i++) {
    const t = await page.evaluate(() => navigator.clipboard.readText());
    if (t) return t;
    await page.waitForTimeout(500);
  }
  throw new Error('nothing reached the clipboard');
}

async function check(design: string, name: string, fn: () => Promise<string>) {
  try {
    rows.push({ design, export: name, ok: true, note: await fn() });
  } catch (e) {
    rows.push({ design, export: name, ok: false, note: (e as Error).message.slice(0, 160) });
  }
}

async function testDesign(page: Page, p: Awaited<ReturnType<typeof projects>>[number]) {
  await openProject(page, p.title);
  const plan = p.plan as { width: number; height: number | null };
  const slides = (p.versions[0].html.match(/class="[^"]*\bdi-slide\b/g) ?? []).length;
  const pages = slides || 1;
  const d = p.title.replace('Export test ', '');
  const size = (s: { w: number; h: number } | null, what: string) => {
    if (!s) throw new Error(`not a valid ${what}`);
    if (Math.abs(s.w - plan.width * 2) > 4) throw new Error(`${what} is ${s.w} px wide, expected ${plan.width * 2}`);
    return `${s.w}×${s.h}`;
  };

  await check(d, 'PNG', async () => {
    const f = await downloads(page, /^PNG/, pages);
    return `${f.length} file(s), ${f.map((b) => size(pngSize(b), 'PNG')).join(', ')}`;
  });
  await check(d, 'JPEG', async () => {
    const f = await downloads(page, /^JPEG/, pages);
    return `${f.length} file(s), ${f.map((b) => size(jpegSize(b), 'JPEG')).join(', ')}`;
  });
  await check(d, 'PDF', async () => {
    const [f] = await downloads(page, /^PDF/, 1);
    const s = f.toString('latin1');
    if (!s.startsWith('%PDF-')) throw new Error('not a PDF');
    const n = (s.match(/\/Type\s*\/Page\b/g) ?? []).length;
    if (n !== pages) throw new Error(`${n} pages, expected ${pages}`);
    return `${n} page(s), ${Math.round(f.length / 1024)} KB`;
  });
  await check(d, 'PowerPoint', async () => {
    const [f] = await downloads(page, /PowerPoint/, 1);
    const zip = await JSZip.loadAsync(f);
    const n = Object.keys(zip.files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).length;
    if (n !== pages) throw new Error(`${n} slides, expected ${pages}`);
    const xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    if (!/<a:t>/.test(xml)) throw new Error('slide 1 has no editable text');
    return `${n} slide(s), editable text`;
  });
  await check(d, 'SVG', async () => {
    const [f] = await downloads(page, /^SVG file/, 1);
    const svg = f.toString('utf8');
    const err = await page.evaluate((s) => new DOMParser().parseFromString(s, 'image/svg+xml').querySelector('parsererror')?.textContent ?? '', svg);
    if (err) throw new Error(`malformed SVG: ${err.slice(0, 80)}`);
    return `${Math.round(svg.length / 1024)} KB, well-formed, ${(svg.match(/<text\b/g) ?? []).length} text layers`;
  });
  await check(d, 'Figma file', async () => {
    const [f] = await downloads(page, /DI Figma plugin/, 1);
    const j = JSON.parse(f.toString('utf8'));
    return `valid JSON (${Object.keys(j).slice(0, 4).join(', ')})`;
  });
  await check(d, 'Figma paste', async () => {
    const t = await clipboard(page, /paste in Figma/);
    if (!/^\s*<svg\b/.test(t)) throw new Error('clipboard does not hold an SVG');
    return `${Math.round(t.length / 1024)} KB of SVG on the clipboard`;
  });
  for (const app of ['Photoshop', 'Illustrator']) {
    await check(d, `${app} script`, async () => {
      const [f] = await downloads(page, new RegExp(`^${app} script`), 1);
      parses(f.toString('utf8'));
      return `parses, ${Math.round(f.length / 1024)} KB`;
    });
    await check(d, `Copy ${app}`, async () => {
      const t = await clipboard(page, new RegExp(`^Copy ${app}`));
      parses(t);
      return 'parses';
    });
  }
  await check(d, 'HTML file', async () => {
    const [f] = await downloads(page, /^HTML file/, 1);
    if (!/<html[\s>]/i.test(f.toString('utf8'))) throw new Error('no <html>');
    return `${Math.round(f.length / 1024)} KB`;
  });
  await check(d, 'Copy HTML', async () => {
    const t = await clipboard(page, /^Copy HTML/);
    if (!/<html[\s>]/i.test(t)) throw new Error('no <html> on the clipboard');
    return 'on the clipboard';
  });
  await check(d, 'React', async () => {
    const [f] = await downloads(page, /React component/, 1);
    if (!tsxParses(f.toString('utf8'))) throw new Error('no default export');
    return 'parses as TSX';
  });
  await check(d, 'CSS variables', async () => {
    const [f] = await downloads(page, /CSS variables/, 1);
    const s = f.toString('utf8');
    if (!/--[\w-]+\s*:/.test(s)) throw new Error('no custom properties');
    return `${(s.match(/--[\w-]+\s*:/g) ?? []).length} variables`;
  });
  await check(d, 'Tokens JSON', async () => {
    const [f] = await downloads(page, /JSON \(DTCG\)/, 1);
    const j = JSON.parse(f.toString('utf8'));
    return `valid DTCG JSON (${Object.keys(j).length} groups)`;
  });
  await check(d, 'Tailwind', async () => {
    const [f] = await downloads(page, /Tailwind/, 1);
    if (!/@theme/.test(f.toString('utf8'))) throw new Error('no @theme block');
    return '@theme block';
  });
  await check(d, 'DESIGN.md', async () => {
    const [f] = await downloads(page, /DESIGN\.md/, 1);
    if (f.length < 300 || !/^#/m.test(f.toString('utf8'))) throw new Error('empty');
    return `${Math.round(f.length / 1024)} KB`;
  });

  // Motion: video only where the design moves (headless Chromium has WebCodecs H.264 on localhost).
  const moves = /@keyframes|animation\s*:/.test(p.versions[0].html);
  if (moves && !slides) {
    await check(d, 'Video (.mp4)', async () => {
      const [f] = await downloads(page, /^Video/, 1, 180_000);
      const box = mp4Info(f);
      if (!box) throw new Error('not an MP4 with an H.264 track');
      if (box.seconds < 3 || box.seconds > 12.5) throw new Error(`${box.seconds} s long`);
      return `${Math.round(f.length / 1024)} KB, ${box.seconds.toFixed(1)} s, H.264`;
    });
  }
  await check(d, 'HyperFrames', async () => {
    const [f] = await downloads(page, /HyperFrames/, 1);
    const zip = await JSZip.loadAsync(f);
    const index = await zip.file('index.html')?.async('string');
    if (!index || !/data-composition-id="main"/.test(index) || !/window\.__timelines/.test(index)) throw new Error('no timed root in index.html');
    for (const need of ['hyperframes.json', 'meta.json', 'package.json']) if (!zip.file(need)) throw new Error(`no ${need}`);
    return `${Object.keys(zip.files).length} files`;
  });
  await check(d, 'Lottie', async () => {
    const files = await downloads(page, /^Lottie/, 2);
    const json = files.find((b) => b[0] === 0x7b);
    const dot = files.find((b) => b[0] === 0x50 && b[1] === 0x4b);
    if (!json || !dot) throw new Error('expected a .json and a .lottie');
    const anim = JSON.parse(json.toString('utf8'));
    if (!anim.layers?.length || !anim.fr || !anim.op) throw new Error('not a Lottie');
    const zip = await JSZip.loadAsync(dot);
    const man = JSON.parse((await zip.file('manifest.json')?.async('string')) ?? '{}');
    if (man.version !== '2' || !zip.file(`a/${man.animations?.[0]?.id}.json`)) throw new Error('bad dotLottie');
    return `${anim.layers.length} layers, ${(anim.op / anim.fr).toFixed(1)} s`;
  });
}

// ------------------------------------------------------------------------------------------ run

let server: ChildProcess | null = null;
async function startServer() {
  if (base) return;
  base = `http://localhost:${PORT}`;
  if (!fs.existsSync(path.join(ROOT, '.next', 'BUILD_ID'))) throw new Error('Build the Studio first: npm run build');
  server = spawn(path.join(ROOT, 'node_modules', '.bin', 'next'), ['start', '-p', String(PORT)], { cwd: ROOT, stdio: 'ignore', env: { ...process.env, DI_LEARNING: 'off' } });
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${base}/studio`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('the Studio did not start');
}

async function main() {
  const list = await projects();
  await startServer();
  const browser = await chromium.launch(process.env.DI_CHROME ? { executablePath: process.env.DI_CHROME } : {});
  try {
    const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript((data) => {
      try {
        if (!localStorage.getItem('di.projects.v1')) localStorage.setItem('di.projects.v1', data);
        localStorage.setItem('di.settings.v1', JSON.stringify({ critique: false, sound: false }));
      } catch {
        /* the design preview is a sandboxed frame with no storage */
      }
    }, JSON.stringify(list));
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.warn(`[page error] ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 4).join('\n')}`));
    for (const p of list) await testDesign(page, p);
  } finally {
    await browser.close();
    server?.kill();
  }

  const w = Math.max(...rows.map((r) => r.export.length));
  for (const r of rows) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.design.padEnd(8)} ${r.export.padEnd(w)}  ${r.note}`);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(`\n${rows.length - failed} of ${rows.length} exports passed. Files: ${OUT}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  server?.kill();
  process.exit(1);
});

