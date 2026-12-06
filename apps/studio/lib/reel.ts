/**
 * Reels and promo videos: a 15 to 30 second film cut from a finished design (a landing page, a poster, an app
 * screen), with kinetic type, music and an optional voice-over.
 *
 * A free model writes the storyboard; DI checks it the way an editor would (is the hook fast, is every line on
 * screen long enough to read, does the voice fit its scene, does it end on a call to action) and fixes what it
 * can before a single frame is drawn. The mix is measured with the broadcast loudness method (ITU-R BS.1770) and
 * set to the level social apps play at, so a reel is never too quiet next to the one before it.
 *
 * Everything here is pure and shared by the server (storyboard), the browser (render and mix) and the tests.
 */

export type ReelAspect = '9:16' | '16:9' | '1:1';
export type SceneKind = 'hook' | 'shot' | 'feature' | 'stat' | 'cta';

export interface ReelScene {
  kind: SceneKind;
  /** The big line on screen. */
  head: string;
  /** A smaller second line, or empty. */
  sub: string;
  /** Seconds on screen. */
  dur: number;
  /** What the voice says over this scene, or empty for none. */
  voice: string;
}

export interface ReelPlan {
  aspect: ReelAspect;
  brand: string;
  /** Mood words for the music, e.g. "warm lo-fi, soft piano". */
  music: string;
  bpm: number;
  scenes: ReelScene[];
}

/** What DI reads off a finished design to brief the storyboard. */
export interface DesignFacts {
  brand: string;
  headline: string;
  lines: string[];
  cta: string;
  palette: { bg: string; fg: string; accent: string };
  fonts: { display: string; body: string };
}

export const REEL_SIZE: Record<ReelAspect, { w: number; h: number }> = {
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
  '1:1': { w: 1080, h: 1080 },
};

/** Target length and limits, in seconds. */
export const REEL = { min: 15, max: 30, sceneMin: 1.4, sceneMax: 5.5, hookMax: 3, ctaMin: 2.5, fade: 0.35 } as const;
/** Social apps normalise to about -14 LUFS; anything quieter sounds weak next to the reel before it. */
export const LOUDNESS = { target: -14, tolerance: 1.5, peakMax: -1 } as const;

/** Reading speed for a line that appears and must be read: about 3 words a second, plus time to find it. */
const READ_WPS = 3;
const READ_LEAD = 0.8;
/** A calm voice-over speaks about 2.6 words a second. */
export const SPEAK_WPS = 2.6;

export const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
const clean = (s: unknown, max: number) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Seconds a scene needs so its words can be read (and spoken, when there is a voice line). */
export function needs(s: Pick<ReelScene, 'head' | 'sub' | 'voice'>, voiceSecs?: number): number {
  const read = READ_LEAD + (words(s.head) + words(s.sub)) / READ_WPS;
  const speak = s.voice ? (voiceSecs ?? words(s.voice) / SPEAK_WPS) + 0.4 : 0;
  return Math.max(REEL.sceneMin, read, speak);
}

export const totalOf = (p: Pick<ReelPlan, 'scenes'>) => round1(p.scenes.reduce((a, s) => a + s.dur, 0));

// ---------- the storyboard prompt ----------

export const REEL_SYSTEM = `You are a senior video editor cutting a 15 to 30 second social promo from a finished design.
Answer with JSON only: {"music":"3 to 6 mood words for the soundtrack","bpm":number 70-128,"scenes":[{"kind":"hook|shot|feature|stat|cta","head":"...","sub":"...","dur":seconds,"voice":"..."}]}
Rules:
- 5 to 8 scenes. The first is a "hook": 2 to 6 words that stop the scroll, on screen at most 3 seconds.
- The last is a "cta": the action to take, 2 to 5 words, at least 2.5 seconds.
- "head" at most 8 words, "sub" at most 10 words or empty. Plain words, no hashtags, no emoji, no quotation marks.
- Give each scene enough time to read: about 1 second plus 1 second for every 3 words on screen.
- "voice" is what a calm narrator says over the scene, at most 12 words, or empty; on the hook at most 5 words. Never read the screen word for word.
- No stock promo phrases ("like never before", "the future of", "seamless", "effortless", "unlock", "elevate"): say what it does, in the design's own voice.
- Use only facts from the design. Never invent prices, numbers, dates, web addresses or customer names. A "stat" scene only when the design states that number.
- Vary the rhythm: quick cuts at the start, a longer beat for the main idea.`;

export function reelPrompt(facts: DesignFacts, brief: string, seconds: number, voice: boolean): string {
  return [
    `Brand: ${facts.brand}`,
    `Brief: ${clean(brief, 400) || '(none)'}`,
    `Headline on the design: ${facts.headline}`,
    facts.lines.length ? `Other lines on the design:\n- ${facts.lines.slice(0, 14).join('\n- ')}` : '',
    facts.cta ? `Its call to action: ${facts.cta}` : '',
    `Length: about ${seconds} seconds in total.`,
    voice ? 'Write a voice line for most scenes.' : 'No voice-over: leave every "voice" empty.',
  ]
    .filter(Boolean)
    .join('\n');
}

// ---------- reading a storyboard ----------

const KINDS: SceneKind[] = ['hook', 'shot', 'feature', 'stat', 'cta'];

/** Reads a model's storyboard; null when it is not one. Text is cleaned, kinds and numbers are clamped. */
export function parseReel(text: string, facts: Pick<DesignFacts, 'brand'>, aspect: ReelAspect): ReelPlan | null {
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  let raw: { music?: unknown; bpm?: unknown; scenes?: unknown };
  try {
    raw = JSON.parse(m[0]);
  } catch {
    return null;
  }
  if (!Array.isArray(raw.scenes)) return null;
  const scenes: ReelScene[] = raw.scenes
    .slice(0, 12)
    .map((s: Record<string, unknown>) => ({
      kind: (KINDS.includes(s?.kind as SceneKind) ? s.kind : 'shot') as SceneKind,
      head: clean(s?.head, 90).replace(/["“”#]/g, ''),
      sub: clean(s?.sub, 110).replace(/["“”#]/g, ''),
      dur: Number.isFinite(Number(s?.dur)) ? Math.min(10, Math.max(0.3, Number(s.dur))) : 2.5,
      voice: clean(s?.voice, 160).replace(/["“”]/g, ''),
    }))
    .filter((s) => s.head);
  if (scenes.length < 2) return null;
  const bpm = Number(raw.bpm);
  return { aspect, brand: clean(facts.brand, 60), music: clean(raw.music, 80) || 'modern, warm, confident', bpm: Number.isFinite(bpm) ? Math.min(140, Math.max(60, Math.round(bpm))) : 100, scenes };
}

/** A storyboard DI writes itself from the design's own lines, for when every free model is busy. */
export function fallbackReel(facts: DesignFacts, aspect: ReelAspect, voice: boolean): ReelPlan {
  const short = (s: string, n: number) => s.split(/\s+/).slice(0, n).join(' ');
  const lines = facts.lines.filter((l) => words(l) >= 2 && words(l) <= 12).slice(0, 4);
  const scenes: ReelScene[] = [
    { kind: 'hook', head: short(facts.headline, 6), sub: '', dur: 2.4, voice: '' },
    ...lines.map((l, i): ReelScene => ({ kind: i === 0 ? 'shot' : 'feature', head: short(l, 8), sub: '', dur: 3, voice: voice && i < 2 ? short(l, 12) : '' })),
    { kind: 'cta', head: short(facts.cta || `Meet ${facts.brand}`, 5), sub: facts.brand, dur: 3, voice: voice ? short(facts.cta || `Meet ${facts.brand}`, 8) : '' },
  ];
  return { aspect, brand: facts.brand, music: 'modern, warm, confident', bpm: 100, scenes };
}

// ---------- the critic ----------

/** Filler that marks a promo as machine-written; a reel says what the thing does instead. */
const CLICHE = /\b(like never before|experience the (future|power|magic)|the future of|redefin(e|es|ing)|revolutioni[sz]\w*|game-?chang\w*|next level|cutting-edge|state-of-the-art|seamless(ly)?|effortless(ly)?|with ease|unlock(s|ing)?|elevate(s|d)?|empower(s|ing)?|supercharge\w*|transform(s|ing)? the way|imagine a world|discover the (innovation|future|power)|innovation|unleash\w*|look no further|take it to the next)\b/i;
export const isCliche = (s: string) => CLICHE.test(s);

export interface ReelIssue {
  sev: 'serious' | 'moderate' | 'minor';
  rule: string;
  msg: string;
  scene?: number;
}

export interface Loudness {
  /** Integrated loudness, LUFS. */
  lufs: number;
  /** Highest sample, dBFS. */
  peak: number;
}

/**
 * The reel critic: pacing, time to read, voice fit, hook and ending, and (once mixed) loudness.
 * `voiceSecs[i]` is the real length of scene i's voice clip when it is known.
 */
export function checkReel(p: ReelPlan, opts: { loudness?: Loudness | null; voiceSecs?: Array<number | undefined> } = {}): { score: number; issues: ReelIssue[]; seconds: number } {
  const issues: ReelIssue[] = [];
  const add = (sev: ReelIssue['sev'], rule: string, msg: string, scene?: number) => issues.push({ sev, rule, msg, scene });
  const total = totalOf(p);
  if (total < REEL.min - 3 || total > REEL.max + 5) add('serious', 'reel-length', `The reel runs ${total} s; promos work at ${REEL.min} to ${REEL.max} s.`);
  else if (total < REEL.min || total > REEL.max) add('moderate', 'reel-length', `The reel runs ${total} s; aim for ${REEL.min} to ${REEL.max} s.`);

  const first = p.scenes[0];
  if (first && (first.dur > REEL.hookMax + 0.05 || words(first.head) > 6)) add('moderate', 'reel-hook', `The opening takes ${first.dur} s with ${words(first.head)} words; a hook lands in under ${REEL.hookMax} s with a few words.`, 0);
  const last = p.scenes[p.scenes.length - 1];
  if (last && last.kind !== 'cta') add('moderate', 'reel-cta', 'The reel does not end on a call to action.', p.scenes.length - 1);
  else if (last && last.dur < REEL.ctaMin - 0.05) add('moderate', 'reel-cta', `The call to action is on screen ${last.dur} s; give it at least ${REEL.ctaMin} s.`, p.scenes.length - 1);

  p.scenes.forEach((s, i) => {
    const n = i + 1;
    const read = READ_LEAD + (words(s.head) + words(s.sub)) / READ_WPS;
    if (s.dur < 1) add('serious', 'reel-flash', `Scene ${n} is on screen only ${s.dur} s, too short to register.`, i);
    if (s.dur < read * 0.75) add('serious', 'reel-read', `Scene ${n} needs about ${round1(read)} s to read but shows for ${s.dur} s.`, i);
    else if (s.dur < read - 0.05) add('moderate', 'reel-read', `Scene ${n} is a little fast to read (${s.dur} s of ${round1(read)} s).`, i);
    if (s.dur > REEL.sceneMax + 0.05 && s.kind !== 'cta') add('minor', 'reel-drag', `Scene ${n} holds for ${s.dur} s; past ${REEL.sceneMax} s a still scene drags.`, i);
    if (isCliche(s.head) || isCliche(s.sub) || isCliche(s.voice)) add('moderate', 'reel-cliche', `Scene ${n} uses stock promo phrasing; say what the product actually does.`, i);
    if (words(s.head) > 8) add('moderate', 'reel-wordy', `Scene ${n}'s headline has ${words(s.head)} words; keep it to 8 or fewer.`, i);
    if (s.voice) {
      const speak = opts.voiceSecs?.[i] ?? words(s.voice) / SPEAK_WPS;
      if (speak > s.dur + 0.05) add(speak > s.dur + 0.8 ? 'serious' : 'moderate', 'reel-voice', `Scene ${n}'s voice takes ${round1(speak)} s but the scene lasts ${s.dur} s.`, i);
    }
  });

  if (p.scenes.length > 4) {
    const d = p.scenes.map((s) => s.dur);
    if (Math.max(...d) - Math.min(...d) < 0.3) add('minor', 'reel-rhythm', 'Every scene is the same length; vary the rhythm so it feels edited, not timed.');
  }

  const L = opts.loudness;
  if (L) {
    if (!Number.isFinite(L.lufs) || L.lufs < -40) add('moderate', 'reel-silent', 'The soundtrack is silent.');
    else if (Math.abs(L.lufs - LOUDNESS.target) > LOUDNESS.tolerance) add('moderate', 'reel-loudness', `The mix plays at ${round1(L.lufs)} LUFS; social apps play at about ${LOUDNESS.target} LUFS.`);
    if (L.peak > LOUDNESS.peakMax + 0.05) add('serious', 'reel-clip', `The mix peaks at ${round1(L.peak)} dBFS and will distort; keep peaks under ${LOUDNESS.peakMax} dBFS.`);
  }

  const cost = { serious: 25, moderate: 10, minor: 3 };
  const score = Math.max(0, 100 - issues.reduce((a, x) => a + cost[x.sev], 0));
  return { score, issues, seconds: total };
}

/**
 * Fixes the storyboard's timing so every line can be read and every voice line fits, the hook stays quick, the
 * call to action holds, and the whole thing lands inside 15 to 30 seconds. Words are only trimmed when a line is
 * far too long; nothing new is written.
 */
export function fixReel(p: ReelPlan, voiceSecs?: Array<number | undefined>): ReelPlan {
  // Long lines are only shortened at a natural break; a stock-phrase voice line is dropped (silence beats filler).
  let scenes = p.scenes.map((s, i) => ({ ...s, head: i === 0 ? hookCut(s.head) : naturalCut(s.head, 8), voice: isCliche(s.voice) ? '' : s.voice }));
  // The hook is one line on screen (DI draws no second line there).
  if (scenes[0]?.kind === 'hook' && scenes[0].sub) scenes[0] = { ...scenes[0], sub: '' };
  // A hook is a visual hit: a voice line that can't land inside it is dropped, and the music carries the opening.
  if (scenes[0]?.kind === 'hook' && scenes[0].voice && (voiceSecs?.[0] ?? words(scenes[0].voice) / SPEAK_WPS) + 0.4 > REEL.hookMax) scenes[0] = { ...scenes[0], voice: '' };
  // Ends on a call to action.
  const lastI = scenes.length - 1;
  if (scenes[lastI].kind !== 'cta') scenes[lastI] = { ...scenes[lastI], kind: 'cta' };
  const fit = (s: ReelScene, i: number): number => {
    let d = Math.max(s.dur, needs(s, voiceSecs?.[i]));
    if (i === 0 && s.kind === 'hook') d = Math.min(Math.max(d, 1.6), Math.max(REEL.hookMax, needs(s, voiceSecs?.[i])));
    if (i === scenes.length - 1) d = Math.max(d, REEL.ctaMin);
    if (s.kind !== 'cta') d = Math.min(d, Math.max(REEL.sceneMax, needs(s, voiceSecs?.[i])));
    return round1(d);
  };
  scenes = scenes.map((s, i) => ({ ...s, dur: fit(s, i) }));

  // Too long: drop the middle scenes that add least (no voice, fewest words), then shave slack.
  const sum = () => scenes.reduce((a, s) => a + s.dur, 0);
  while (sum() > REEL.max && scenes.length > 3) {
    let drop = -1;
    let weight = Infinity;
    for (let i = 1; i < scenes.length - 1; i++) {
      const w = (scenes[i].voice ? 10 : 0) + words(scenes[i].head) + (scenes[i].kind === 'stat' ? 3 : 0);
      if (w < weight) [weight, drop] = [w, i];
    }
    if (drop < 0) break;
    scenes.splice(drop, 1);
  }
  if (sum() > REEL.max) {
    const slack = scenes.map((s, i) => s.dur - needs(s, voiceSecs?.[i]));
    const over = sum() - REEL.max;
    const room = slack.reduce((a, x) => a + Math.max(0, x), 0);
    if (room > 0) scenes = scenes.map((s, i) => ({ ...s, dur: round1(s.dur - (Math.max(0, slack[i]) / room) * Math.min(over, room)) }));
  }
  // Too short: stretch the scenes after the hook, a little more on the main idea than on the rest.
  if (sum() < REEL.min) {
    const short = REEL.min - sum();
    const body: number[] = scenes.map((_, i) => (i === 0 ? 0 : i === 1 ? 1.5 : 1));
    const w = body.reduce((a, b) => a + b, 0);
    scenes = scenes.map((s, i) => ({ ...s, dur: round1(s.dur + (short * body[i]) / w + (i === scenes.length - 1 ? 0.05 : 0)) }));
  }
  // Same-length scenes read as a slideshow: nudge alternate scenes so the cut has a rhythm.
  if (scenes.length > 4 && Math.max(...scenes.map((s) => s.dur)) - Math.min(...scenes.map((s) => s.dur)) < 0.3) {
    scenes = scenes.map((s, i) => (i > 0 && i < scenes.length - 1 ? { ...s, dur: round1(s.dur + (i % 2 ? 0.4 : -0.2)) } : s));
  }
  return { ...p, scenes };
}

/** A line of at most `max` words, cut only where the sentence breaks naturally; unchanged when it has no break. */
export function naturalCut(line: string, max: number): string {
  const w = line.split(/\s+/);
  if (w.length <= max) return line;
  for (let i = max; i >= 3; i--) if (/[,:;.!?—–]$/.test(w[i - 1])) return w.slice(0, i).join(' ').replace(/[,:;—–]+$/, '');
  return line;
}

/** A hook of at most 6 words, cut at a natural break ("Pottery classes for people who..." → "Pottery classes"). */
export function hookCut(head: string): string {
  const w = head.split(/\s+/);
  if (w.length <= 6) return head;
  const brk = w.findIndex((x, i) => i >= 2 && i <= 6 && (/^(for|who|that|which|with|when|where|because|so|and|but|to|in|on|at|by|from)$/i.test(x) || /[,:;.!?—–-]$/.test(w[i - 1])));
  return w.slice(0, brk > 0 ? brk : 5).join(' ').replace(/[,:;—–-]+$/, '');
}

/** When each scene starts, in seconds. */
export function sceneStarts(p: Pick<ReelPlan, 'scenes'>): number[] {
  const out: number[] = [];
  let t = 0;
  for (const s of p.scenes) {
    out.push(t);
    t += s.dur;
  }
  return out;
}

// ---------- reading a design ----------

const strip = (s: string) =>
  s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The lines a storyboard may use: the headline, section titles, short copy and the call to action. */
export function designFacts(html: string, brandHint?: string): DesignFacts {
  const body = html.replace(/<(script|style|svg|noscript)\b[\s\S]*?<\/\1>/gi, ' ');
  const all = (re: RegExp) => [...body.matchAll(re)].map((m) => strip(m[1])).filter(Boolean);
  const h1 = all(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi);
  const heads = all(/<h[2-3]\b[^>]*>([\s\S]*?)<\/h[2-3]>/gi);
  const paras = all(/<p\b[^>]*>([\s\S]*?)<\/p>/gi).filter((t) => words(t) >= 4 && words(t) <= 24);
  const buttons = all(/<(?:a|button)\b[^>]*>([\s\S]*?)<\/(?:a|button)>/gi).filter((t) => words(t) >= 1 && words(t) <= 5 && !/^(skip|menu|close|open menu|toggle|back to top)\b/i.test(t));
  const title = strip(body.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const brand = clean(brandHint || title.split(/[|·—–-]/)[0] || h1[0] || 'Your brand', 60);
  const cta = buttons.find((b) => /start|get|try|book|join|buy|shop|order|download|sign|reserve|explore|discover|learn|see|visit|apply|contact|join/i.test(b)) ?? buttons[0] ?? '';
  const seen = new Set<string>();
  const lines = [...heads, ...paras].filter((l) => {
    const k = l.toLowerCase();
    if (seen.has(k) || k === (h1[0] ?? '').toLowerCase()) return false;
    seen.add(k);
    return true;
  });
  const sat = (h: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    return Math.max(r, g, b) - Math.min(r, g, b);
  };
  const v = (name: string) => html.match(new RegExp(`--${name}\\s*:\\s*(#[0-9a-f]{3,8})`, 'i'))?.[1];
  const hexes = [...html.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0].toLowerCase());
  const fam = [...html.matchAll(/family=([A-Za-z+]+)/g)].map((m) => m[1].replace(/\+/g, ' '));
  return {
    brand,
    headline: clean(h1[0] ?? heads[0] ?? brand, 120),
    lines: lines.map((l) => clean(l, 140)).slice(0, 20),
    cta: clean(cta, 40),
    palette: (() => {
      const bg = v('bg') ?? v('background') ?? hexes[0] ?? '#0b0b10';
      const named = v('accent') ?? v('primary') ?? v('brand');
      // The named accent when it is a real colour, else the most saturated colour the design uses.
      const vivid = [...new Set(hexes)].filter((h) => sat(h) > 0.25).sort((x, y) => sat(y) - sat(x))[0];
      const accent = named && sat(named.length === 4 ? `#${named.slice(1).split('').map((ch) => ch + ch).join('')}` : named) > 0.2 && named.toLowerCase() !== bg.toLowerCase() ? named : vivid ?? named ?? '#5a5cff';
      return { bg, fg: v('fg') ?? v('text') ?? v('ink') ?? '#ffffff', accent };
    })(),
    fonts: { display: fam[0] ?? 'Inter', body: fam[1] ?? fam[0] ?? 'Inter' },
  };
}

// ---------- loudness (ITU-R BS.1770-4) ----------

type Biquad = { b: [number, number, number]; a: [number, number] };

/** The two K-weighting filters for any sample rate (the same coefficients as libebur128 and pyloudnorm). */
export function kWeighting(rate: number): [Biquad, Biquad] {
  let f0 = 1681.974450955533;
  const G = 3.999843853973347;
  let Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / rate);
  const Vh = 10 ** (G / 20);
  const Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf: Biquad = { b: [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0], a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] };
  f0 = 38.13547087602444;
  Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / rate);
  a0 = 1 + K / Q + K * K;
  const hp: Biquad = { b: [1, -2, 1], a: [(2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0] };
  return [shelf, hp];
}

function filter(x: Float32Array, f: Biquad): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const [b0, b1, b2] = f.b;
  const [a1, a2] = f.a;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i];
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}

/** Integrated loudness (gated, 400 ms blocks, 75 % overlap) and the sample peak of a mix. */
export function measureLoudness(channels: Float32Array[], rate: number): Loudness {
  let peak = 0;
  for (const c of channels) for (let i = 0; i < c.length; i++) peak = Math.max(peak, Math.abs(c[i]));
  const [shelf, hp] = kWeighting(rate);
  const weighted = channels.map((c) => filter(filter(c, shelf), hp));
  const block = Math.round(rate * 0.4);
  const step = Math.round(block / 4);
  const len = channels[0]?.length ?? 0;
  const z: number[] = [];
  for (let s = 0; s + block <= len; s += step) {
    let sum = 0;
    for (const w of weighted) {
      let ms = 0;
      for (let i = s; i < s + block; i++) ms += w[i] * w[i];
      sum += ms / block;
    }
    z.push(sum);
  }
  const L = (ms: number) => -0.691 + 10 * Math.log10(ms);
  const abs = z.filter((ms) => ms > 0 && L(ms) > -70);
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -Infinity;
  if (!abs.length) return { lufs: -Infinity, peak: peakDb };
  const rel = L(mean(abs)) - 10;
  const gated = abs.filter((ms) => L(ms) > rel);
  return { lufs: L(mean(gated.length ? gated : abs)), peak: peakDb };
}

/** The gain (linear) that brings a mix to the target loudness without its peak passing the ceiling. */
export function loudnessGain(m: Loudness): number {
  if (!Number.isFinite(m.lufs)) return 1;
  const toTarget = LOUDNESS.target - m.lufs;
  const toCeiling = Number.isFinite(m.peak) ? LOUDNESS.peakMax - 0.2 - m.peak : toTarget;
  return 10 ** (Math.min(toTarget, toCeiling) / 20);
}

/**
 * A lookahead peak limiter: gain dips just before a peak and recovers smoothly after it, so no sample passes the
 * ceiling (dBFS) and nothing audibly clicks. Works in place on every channel together.
 */
export function limitPeaks(channels: Float32Array[], rate: number, ceilingDb: number): void {
  const ceil = 10 ** (ceilingDb / 20);
  const len = channels[0]?.length ?? 0;
  const look = Math.max(1, Math.round(rate * 0.005));
  const release = Math.exp(-1 / (rate * 0.08));
  // The gain each sample needs on its own.
  const need = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let p = 0;
    for (const c of channels) p = Math.max(p, Math.abs(c[i]));
    need[i] = p > ceil ? ceil / p : 1;
  }
  // Lowest need over the next `look` samples (so the gain is already down when the peak arrives), then smoothed.
  const ahead = new Float32Array(len);
  const dq: number[] = [];
  for (let i = len - 1; i >= 0; i--) {
    while (dq.length && need[dq[dq.length - 1]] >= need[i]) dq.pop();
    dq.push(i);
    while (dq[0] > i + look) dq.shift();
    ahead[i] = need[dq[0]];
  }
  let g = 1;
  for (let i = 0; i < len; i++) {
    g = ahead[i] < g ? ahead[i] : ahead[i] + (g - ahead[i]) * release;
    if (g > ahead[i]) g = Math.min(g, 1);
    const gi = Math.min(g, ahead[i] < 1 ? Math.max(ahead[i], g) : g);
    for (const c of channels) {
      c[i] *= gi;
      if (c[i] > ceil) c[i] = ceil;
      else if (c[i] < -ceil) c[i] = -ceil;
    }
  }
}

/** Brings a mix to the target loudness with its peaks held under the ceiling; returns the final measurement. */
export function masterMix(channels: Float32Array[], rate: number): Loudness {
  const before = measureLoudness(channels, rate);
  if (!Number.isFinite(before.lufs)) return before;
  for (let pass = 0; pass < 3; pass++) {
    const m = measureLoudness(channels, rate);
    const g = 10 ** ((LOUDNESS.target - m.lufs) / 20);
    if (Math.abs(LOUDNESS.target - m.lufs) < 0.3 && m.peak <= LOUDNESS.peakMax) break;
    for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= g;
    limitPeaks(channels, rate, LOUDNESS.peakMax - 0.3);
  }
  return measureLoudness(channels, rate);
}
