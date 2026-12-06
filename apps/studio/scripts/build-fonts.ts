/**
 * Builds lib/fonts.json: every family DI's type pairings use, tagged by classification, mood, width, x-height,
 * variable axes, scripts, source and licence.
 *
 * Classification and mood come from Google's design MCP (describe_font). Width and x-height are measured: each
 * font is loaded in Chromium and its lowercase alphabet is measured at 100 px. Scripts come from the subsets
 * Google Fonts serves. When a lookup fails, the family keeps what the last build found.
 *
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/build-fonts.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { FONT_PAIRINGS } from '../../../src/design/typography/type-system.js';
import { describeFont } from '../lib/googleDesign';

const OUT = path.join(__dirname, '..', 'lib', 'fonts.json');

export interface CatalogueFont {
  family: string;
  classification: string; // serif, sans, display, mono, handwriting
  style: string; // Google's sub-class, like "Old Style Garalde" or "Geometric"
  mood: string[];
  width: 'condensed' | 'normal' | 'wide';
  widthRatio: number; // lowercase alphabet advance / (26 x font size)
  xHeight: number; // x-height / font size
  axes: string[];
  scripts: string[];
  weights: number[];
  roles: { display: string[]; body: string[] }; // pairing ids that use it
  source: 'google';
  fontsource: string; // the npm package @fontsource/<id> (or @fontsource-variable/<id>) for self-hosting
  licence: string;
}

async function main() {
  const prev: Record<string, CatalogueFont> = fs.existsSync(OUT) ? Object.fromEntries((JSON.parse(fs.readFileSync(OUT, 'utf8')).fonts as CatalogueFont[]).map((f) => [f.family, f])) : {};
  const fam = new Map<string, { weights: Set<number>; display: string[]; body: string[]; licence: string; category: string }>();
  for (const p of FONT_PAIRINGS) {
    for (const [role, f] of [['display', p.display], ['body', p.body], ['body', p.mono]] as const) {
      const e = fam.get(f.family) ?? { weights: new Set<number>(), display: [], body: [], licence: p.license, category: f.category };
      f.weights.forEach((w) => e.weights.add(w));
      if (role === 'display' && !e.display.includes(p.id)) e.display.push(p.id);
      if (role === 'body' && f !== p.mono && !e.body.includes(p.id)) e.body.push(p.id);
      fam.set(f.family, e);
    }
  }
  const families = [...fam.keys()].sort();
  console.log(`${families.length} families`);

  // Scripts from the subsets Google Fonts serves for each family.
  const scripts: Record<string, string[]> = {};
  await Promise.all(families.map(async (f) => {
    try {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}&display=swap`, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126 Safari/537.36' }, signal: AbortSignal.timeout(15_000) })).text();
      const subs = [...css.matchAll(/\/\*\s*([a-z-]+)\s*\*\//g)].map((m) => m[1]).filter((s) => !/^\[?\d/.test(s));
      if (subs.length) scripts[f] = [...new Set(subs)].sort();
    } catch { /* keep the last build's */ }
  }));

  // Width and x-height, measured in Chromium with the real fonts.
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const url = `https://fonts.googleapis.com/css2?${families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}`).join('&')}&display=block`;
  await page.setContent(`<html><head><link rel="stylesheet" href="${url}"></head><body></body></html>`, { waitUntil: 'networkidle' });
  const metrics: Record<string, { w: number; x: number; ok: boolean }> = await page.evaluate(async (fs: string[]) => {
    const out: Record<string, { w: number; x: number; ok: boolean }> = {};
    const c = document.createElement('canvas').getContext('2d')!;
    for (const f of fs) {
      try { await document.fonts.load(`100px "${f}"`); } catch { /* measured below either way */ }
      const ok = document.fonts.check(`100px "${f}"`);
      c.font = `100px "${f}", monospace`;
      const w = c.measureText('abcdefghijklmnopqrstuvwxyz').width / 2600;
      const x = c.measureText('x').actualBoundingBoxAscent / 100;
      out[f] = { w: Math.round(w * 1000) / 1000, x: Math.round(x * 1000) / 1000, ok };
    }
    return out;
  }, families);
  await browser.close();

  const fonts: CatalogueFont[] = [];
  for (const f of families) {
    const e = fam.get(f)!;
    const g = await describeFont(f);
    const old = prev[f];
    const classCat = g?.categories.find((c) => /^\/(Serif|Sans|Display|Handwriting|Monospace|Slab|Symbols)\//.test(c));
    const classification = classCat ? classCat.split('/')[1].toLowerCase().replace('monospace', 'mono').replace('slab', 'serif') : old?.classification ?? e.category;
    const m = metrics[f];
    const widthRatio = m?.ok ? m.w : old?.widthRatio ?? 0;
    fonts.push({
      family: f,
      classification,
      style: classCat?.split('/')[2] ?? old?.style ?? '',
      mood: g ? g.categories.filter((c) => c.startsWith('/Expressive/')).map((c) => c.split('/')[2].toLowerCase()) : old?.mood ?? [],
      width: widthRatio === 0 ? old?.width ?? 'normal' : e.category === 'mono' || classification === 'mono' ? 'normal' : widthRatio < 0.46 ? 'condensed' : widthRatio > 0.6 ? 'wide' : 'normal',
      widthRatio,
      xHeight: m?.ok ? m.x : old?.xHeight ?? 0,
      axes: g?.axes ?? old?.axes ?? [],
      scripts: scripts[f] ?? old?.scripts ?? ['latin'],
      weights: [...e.weights].sort((a, b) => a - b),
      roles: { display: e.display, body: e.body },
      source: 'google',
      fontsource: f.toLowerCase().replace(/\s+/g, '-'),
      licence: e.licence,
    });
    process.stdout.write(`${g ? '.' : 'x'}${m?.ok ? '' : '!'}`);
  }
  fs.writeFileSync(OUT, JSON.stringify({ note: 'Built by scripts/build-fonts.ts. Classification and mood from Google Fonts; width and x-height measured.', fonts }, null, 1) + '\n');
  console.log(`\nwrote ${fonts.length} fonts to lib/fonts.json`);
}

main().catch((e) => { console.error(e); process.exit(1); });
