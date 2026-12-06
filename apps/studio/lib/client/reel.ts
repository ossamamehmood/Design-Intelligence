/**
 * Reels in the browser: draws the storyboard frame by frame on a canvas (the design itself, kinetic type in the
 * design's own fonts and colours), builds the soundtrack (a voice line per scene over a music bed, ducked under
 * the voice, mastered to -14 LUFS) and encodes both into one MP4.
 *
 * Every frame is a pure function of time, so the video never drops frames however slow the machine, and every
 * line is measured before it is drawn, so nothing is ever cut off at the frame edge.
 */
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { codecFor } from './video';
import { masterMix, REEL, REEL_SIZE, sceneStarts, totalOf, type DesignFacts, type Loudness, type ReelPlan, type ReelScene } from '../reel';

export interface ReelAssets {
  /** The whole design, top to bottom, at 1x. */
  page: ImageBitmap;
  facts: DesignFacts;
}

// ---------- drawing ----------

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const easeOut = (x: number) => 1 - (1 - clamp(x)) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
  const n = parseInt(f, 16);
  return Number.isFinite(n) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : [0, 0, 0];
}
const lum = (hex: string) => {
  const c = hexRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const rgba = (hex: string, a: number) => `rgba(${hexRgb(hex).join(',')},${a})`;

/** Colours that always read: the design's text colour when it contrasts with its background, else white or ink. */
export function reelColours(f: DesignFacts) {
  const bg = f.palette.bg;
  const dark = lum(bg) < 0.35;
  const fg = contrast(f.palette.fg, bg) >= 4.5 ? f.palette.fg : dark ? '#ffffff' : '#111111';
  const accent = contrast(f.palette.accent, bg) >= 2 ? f.palette.accent : dark ? '#8be9fd' : '#3b3bff';
  const onAccent = contrast('#ffffff', accent) >= contrast('#111111', accent) ? '#ffffff' : '#111111';
  return { bg, fg, accent, onAccent, dark };
}

/** Wraps text to the width, shrinking the size until it fits in `maxLines`; returns the lines and the size used. */
export function fitText(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, text: string, font: (px: number) => string, maxW: number, size: number, maxLines: number, minSize = 18): { lines: string[]; size: number } {
  for (let px = size; px >= minSize; px = Math.floor(px * 0.92)) {
    ctx.font = font(px);
    const lines: string[] = [];
    let line = '';
    let ok = true;
    for (const w of text.split(/\s+/)) {
      const next = line ? `${line} ${w}` : w;
      if (ctx.measureText(next).width <= maxW) line = next;
      else {
        if (!line || ctx.measureText(w).width > maxW) {
          ok = false;
          break;
        }
        lines.push(line);
        line = w;
      }
    }
    if (line) lines.push(line);
    if (ok && lines.length <= maxLines) return { lines, size: px };
  }
  ctx.font = font(minSize);
  return { lines: [text], size: minSize };
}

function roundRect(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Where in the page each scene looks: the story walks down the design, the hook and the ending sit at the top. */
function pageY(i: number, n: number, page: ImageBitmap, viewH: number) {
  const room = Math.max(0, page.height - viewH);
  if (i === 0 || i === n - 1) return 0;
  return room * ((i - 0.5) / Math.max(1, n - 2));
}

/**
 * The design shown in a rounded window, zoomed in enough to read and panning slowly down through its part of the
 * page. `zoom` 1 shows the full width; 1.35 shows about three quarters of it, from the content's left margin.
 */
function drawWindow(ctx: Ctx, a: ReelAssets, x: number, y: number, w: number, h: number, srcY: number, pan: number, radius: number, shadow: string, zoom = 1) {
  const srcW = a.page.width / zoom;
  const srcX = Math.min(a.page.width * 0.07, a.page.width - srcW); // keep the content's left margin in view
  const s = w / srcW;
  const viewH = h / s;
  const top = clamp(srcY + pan * viewH * 0.22, 0, Math.max(0, a.page.height - viewH));
  ctx.save();
  ctx.shadowColor = shadow;
  ctx.shadowBlur = w * 0.08;
  ctx.shadowOffsetY = w * 0.03;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = '#000';
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(a.page, srcX, top, srcW, Math.min(viewH, a.page.height - top), x, y, w, Math.min(h, (a.page.height - top) * s));
  // A fine light edge, like glass.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1.5, w * 0.002);
  roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.stroke();
  ctx.restore();
}

/** Words that rise into place one after another. `t` is seconds since the line started. */
function drawLines(ctx: Ctx, lines: string[], font: string, size: number, x: number, y: number, align: CanvasTextAlign, colour: string, t: number, outT: number, lineGap = 1.08) {
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  let k = 0;
  lines.forEach((line, li) => {
    const words = line.split(' ');
    const full = ctx.measureText(line).width;
    let cx = align === 'center' ? x - full / 2 : align === 'right' ? x - full : x;
    const by = y + size * (0.86 + li * lineGap);
    for (const w of words) {
      const p = easeOut((t - k * 0.07) / 0.5);
      const out = 1 - easeInOut(clamp(outT / 0.3));
      ctx.globalAlpha = p * out;
      ctx.fillStyle = colour;
      ctx.fillText(w, cx, by + (1 - p) * size * 0.45 - (1 - out) * size * 0.2);
      cx += ctx.measureText(`${w} `).width;
      k++;
    }
  });
  ctx.globalAlpha = 1;
  return lines.length * size * lineGap;
}

/** Draws the reel at time t (seconds) onto a canvas of the reel's size. */
export function drawReel(ctx: Ctx, plan: ReelPlan, a: ReelAssets, t: number): void {
  const { w: W, h: H } = REEL_SIZE[plan.aspect];
  const c = reelColours(a.facts);
  const tall = H > W;
  const starts = sceneStarts(plan);
  const total = totalOf(plan);
  let i = starts.findIndex((s, k) => t < s + plan.scenes[k].dur);
  if (i < 0) i = plan.scenes.length - 1;
  const display = (px: number) => `700 ${px}px "${a.facts.fonts.display}", "Inter", system-ui, sans-serif`;
  const body = (px: number) => `400 ${px}px "${a.facts.fonts.body}", "Inter", system-ui, sans-serif`;

  // Background: the design's own colour with a slow glow of its accent drifting across.
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);
  const gx = W * (0.3 + 0.4 * Math.sin((t / Math.max(total, 1)) * Math.PI * 2));
  const glow = ctx.createRadialGradient(gx, H * 0.35, 0, gx, H * 0.35, Math.max(W, H) * 0.7);
  glow.addColorStop(0, rgba(c.accent, c.dark ? 0.28 : 0.16));
  glow.addColorStop(1, rgba(c.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const drawScene = (k: number, alpha: number) => {
    const s: ReelScene = plan.scenes[k];
    const local = t - starts[k];
    const left = starts[k] + s.dur - t;
    const pan = clamp(local / s.dur);
    const n = plan.scenes.length;
    const pad = Math.round(Math.min(W, H) * 0.075);
    ctx.save();
    ctx.globalAlpha = alpha;
    const fade = k === n - 1 ? 99 : left; // the ending holds
    if (s.kind === 'hook') {
      // The design fills the frame, dimmed, and the hook lands over it.
      const s1 = 1.08 - 0.06 * easeOut(local / s.dur);
      const iw = W * s1;
      const ih = (a.page.height * iw) / a.page.width;
      ctx.drawImage(a.page, 0, 0, a.page.width, Math.min(a.page.height, (H / ih) * a.page.height), (W - iw) / 2, 0, iw, Math.min(ih, H));
      const veil = ctx.createLinearGradient(0, 0, 0, H);
      veil.addColorStop(0, rgba(c.bg, 0.5));
      veil.addColorStop(0.35, rgba(c.bg, 0.86));
      veil.addColorStop(0.65, rgba(c.bg, 0.86));
      veil.addColorStop(1, rgba(c.bg, 0.96));
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, W, H);
      const ft = fitText(ctx, s.head, display, W - pad * 2, Math.round(W * (tall ? 0.13 : 0.075)), 3);
      const blockH = ft.lines.length * ft.size * 1.08;
      drawLines(ctx, ft.lines, display(ft.size), ft.size, W / 2, (H - blockH) / 2, 'center', c.fg, local, -fade + 0.3);
    } else if (s.kind === 'cta') {
      // The design's first screen, large and faint behind the ending, drifting up.
      ctx.save();
      ctx.globalAlpha = alpha * 0.16;
      const bw = W * 1.3;
      const bh = (a.page.height * bw) / a.page.width;
      ctx.drawImage(a.page, 0, 0, a.page.width, Math.min(a.page.height, (a.page.width * H) / bw), (W - bw) / 2, H * 0.08 - local * H * 0.012, bw, Math.min(bh, H));
      ctx.restore();
      const vg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
      vg.addColorStop(0, rgba(c.bg, 0.55));
      vg.addColorStop(1, rgba(c.bg, 0.95));
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      const brand = fitText(ctx, plan.brand, display, W - pad * 2, Math.round(W * (tall ? 0.07 : 0.04)), 1);
      const head = fitText(ctx, s.head, display, W - pad * 2, Math.round(W * (tall ? 0.1 : 0.06)), 2);
      const sub = s.sub && s.sub !== plan.brand ? fitText(ctx, s.sub, body, W - pad * 2, Math.round(W * (tall ? 0.04 : 0.022)), 2) : null;
      const pill = { h: Math.round(head.size * 1.25) };
      const gap = Math.round(head.size * 0.45);
      const blockH = brand.size * 1.1 + gap + head.lines.length * head.size * 1.08 + (sub ? gap * 0.6 + sub.lines.length * sub.size * 1.3 : 0) + gap * 1.4 + pill.h;
      let y = (H - blockH) / 2;
      drawLines(ctx, brand.lines, display(brand.size), brand.size, W / 2, y, 'center', c.accent, local, -1);
      y += brand.size * 1.1 + gap;
      y += drawLines(ctx, head.lines, display(head.size), head.size, W / 2, y, 'center', c.fg, local - 0.15, -1);
      if (sub) {
        y += gap * 0.6;
        y += drawLines(ctx, sub.lines, body(sub.size), sub.size, W / 2, y, 'center', rgba(c.fg, 0.75), local - 0.3, -1, 1.3);
      }
      y += gap * 1.4;
      // A button that springs in, labelled with the action (not a made-up address).
      const label = s.head.split(/\s+/).length <= 4 ? s.head : a.facts.cta || s.head.split(/\s+/).slice(0, 3).join(' ');
      ctx.font = display(Math.round(pill.h * 0.42));
      const pw = Math.min(W - pad * 2, ctx.measureText(label).width + pill.h * 1.2);
      const pop = easeOut((local - 0.5) / 0.45);
      const sc = 0.85 + 0.15 * pop + 0.02 * Math.sin(Math.max(0, local - 1) * 3);
      ctx.save();
      ctx.globalAlpha = alpha * pop;
      ctx.translate(W / 2, y + pill.h / 2);
      ctx.scale(sc, sc);
      roundRect(ctx, -pw / 2, -pill.h / 2, pw, pill.h, pill.h / 2);
      ctx.fillStyle = c.accent;
      ctx.fill();
      ctx.fillStyle = c.onAccent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 2);
      ctx.restore();
    } else {
      // A headline and the design in a window; the stat scene puts the number first and the design behind it.
      const stat = s.kind === 'stat';
      const textW = tall ? W - pad * 2 : W * 0.42 - pad;
      const head = fitText(ctx, s.head, display, textW, Math.round(tall ? W * (stat ? 0.13 : 0.085) : W * (stat ? 0.07 : 0.045)), stat ? 2 : 3);
      const sub = s.sub ? fitText(ctx, s.sub, body, textW, Math.round(tall ? W * 0.038 : W * 0.019), 2) : null;
      const rise = easeOut(local / 0.55);
      if (tall) {
        const headH = head.lines.length * head.size * 1.08 + (sub ? head.size * 0.3 + sub.lines.length * sub.size * 1.3 : 0);
        const textTop = pad * 2.2;
        const winTop = textTop + headH + pad * 0.9;
        const winW = W * (stat ? 0.7 : 0.86);
        const winH = Math.max(H * 0.3, H - winTop - pad * 1.4);
        const wy = winTop + (1 - rise) * H * 0.05;
        ctx.globalAlpha = alpha * (stat ? 0.5 : 1) * rise;
        drawWindow(ctx, a, (W - winW) / 2, wy, winW, winH, pageY(k, n, a.page, winH / (winW / (a.page.width / 1.35))), pan, W * 0.04, 'rgba(0,0,0,0.4)', 1.35);
        ctx.globalAlpha = alpha;
        let y = textTop;
        y += drawLines(ctx, head.lines, display(head.size), head.size, pad, y, 'left', stat ? c.accent : c.fg, local, -fade + 0.3);
        if (sub) drawLines(ctx, sub.lines, body(sub.size), sub.size, pad, y + head.size * 0.3, 'left', rgba(c.fg, 0.75), local - 0.2, -fade + 0.3, 1.3);
      } else {
        const winW = W * 0.5;
        const winH = H * 0.72;
        const wx = W - pad - winW + (1 - rise) * W * 0.04;
        ctx.globalAlpha = alpha * (stat ? 0.55 : 1) * rise;
        drawWindow(ctx, a, wx, (H - winH) / 2, winW, winH, pageY(k, n, a.page, winH / (winW / (a.page.width / 1.15))), pan, W * 0.012, 'rgba(0,0,0,0.4)', 1.15);
        ctx.globalAlpha = alpha;
        const blockH = head.lines.length * head.size * 1.08 + (sub ? head.size * 0.3 + sub.lines.length * sub.size * 1.3 : 0);
        let y = (H - blockH) / 2;
        y += drawLines(ctx, head.lines, display(head.size), head.size, pad, y, 'left', stat ? c.accent : c.fg, local, -fade + 0.3);
        if (sub) drawLines(ctx, sub.lines, body(sub.size), sub.size, pad, y + head.size * 0.3, 'left', rgba(c.fg, 0.75), local - 0.2, -fade + 0.3, 1.3);
      }
    }
    ctx.restore();
  };

  // Cross-dissolve into each scene over its first moments.
  const local = t - starts[i];
  if (i > 0 && local < REEL.fade) {
    drawScene(i - 1, 1 - easeInOut(local / REEL.fade));
    drawScene(i, easeInOut(local / REEL.fade));
  } else drawScene(i, 1);

  // A thin progress line, the only chrome.
  ctx.fillStyle = rgba(c.fg, 0.18);
  ctx.fillRect(0, 0, W, Math.max(4, H * 0.003));
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, 0, W * clamp(t / total), Math.max(4, H * 0.003));
}

// ---------- sound ----------

const RATE = 48000;

/** A seeded noise source, so the score is the same every time. */
function noise(ac: BaseAudioContext, secs: number, seed = 7): AudioBuffer {
  const b = ac.createBuffer(1, Math.round(secs * ac.sampleRate), ac.sampleRate);
  const d = b.getChannelData(0);
  let x = seed;
  for (let i = 0; i < d.length; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    d[i] = (x / 4294967296) * 2 - 1;
  }
  return b;
}

const NOTE = (n: number) => 440 * 2 ** ((n - 69) / 12);

/**
 * DI's own score, for when the music model is busy: a warm chord bed in the brand's mood, a soft pulse once the
 * hook has landed, a rising whoosh into every cut and a low hit on the call to action. Sound follows the picture.
 */
export function scoreInto(ac: OfflineAudioContext, out: AudioNode, plan: ReelPlan): void {
  const total = totalOf(plan);
  const starts = sceneStarts(plan);
  const bright = /bright|upbeat|energetic|fun|pop|happy|bold|sport/i.test(plan.music);
  const beat = 60 / plan.bpm;
  const root = bright ? 60 : 57; // C major-ish or A minor-ish
  const prog = bright ? [[0, 4, 7, 11], [7, 11, 14, 17], [9, 12, 16, 19], [5, 9, 12, 16]] : [[0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 9], [3, 7, 10, 14]];
  const bar = beat * 4;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.Q.value = 0.4;
  const pad = ac.createGain();
  pad.gain.value = 0.16;
  pad.connect(lp).connect(out);
  for (let b = 0, at = 0; at < total + 0.5; b++, at += bar * 2) {
    const chord = prog[b % prog.length];
    for (const iv of chord) {
      for (const det of [-6, 6]) {
        const o = ac.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = NOTE(root + iv);
        o.detune.value = det;
        const g = ac.createGain();
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(0.09, at + 0.6);
        g.gain.setValueAtTime(0.09, at + bar * 2 - 0.4);
        g.gain.linearRampToValueAtTime(0, at + bar * 2 + 0.2);
        o.connect(g).connect(pad);
        o.start(at);
        o.stop(at + bar * 2 + 0.3);
      }
    }
    // Bass on the root.
    const bo = ac.createOscillator();
    bo.type = 'sine';
    bo.frequency.value = NOTE(root + chord[0] - 24);
    const bg = ac.createGain();
    bg.gain.setValueAtTime(0, at);
    bg.gain.linearRampToValueAtTime(0.35, at + 0.05);
    bg.gain.setValueAtTime(0.35, at + bar * 2 - 0.2);
    bg.gain.linearRampToValueAtTime(0, at + bar * 2);
    bo.connect(bg).connect(out);
    bo.start(at);
    bo.stop(at + bar * 2 + 0.05);
  }
  // A soft pulse after the hook, so the body of the reel moves.
  const pulseFrom = starts[1] ?? 2;
  for (let at = pulseFrom; at < total - 0.2; at += beat) {
    const o = ac.createOscillator();
    o.frequency.setValueAtTime(120, at);
    o.frequency.exponentialRampToValueAtTime(45, at + 0.18);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.55, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + 0.3);
  }
  const hiss = noise(ac, 1.2);
  // A short rising whoosh into every cut.
  starts.slice(1).forEach((s) => {
    const src = ac.createBufferSource();
    src.buffer = hiss;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(600, s - 0.5);
    bp.frequency.exponentialRampToValueAtTime(5000, s);
    const g = ac.createGain();
    g.gain.setValueAtTime(0, s - 0.5);
    g.gain.linearRampToValueAtTime(0.12, s - 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, s + 0.15);
    src.connect(bp).connect(g).connect(out);
    src.start(Math.max(0, s - 0.5));
    src.stop(s + 0.2);
  });
  // A low hit as the call to action lands.
  const end = starts[starts.length - 1];
  const o = ac.createOscillator();
  o.frequency.setValueAtTime(90, end + 0.5);
  o.frequency.exponentialRampToValueAtTime(38, end + 1.4);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.8, end + 0.5);
  g.gain.exponentialRampToValueAtTime(0.001, end + 1.6);
  o.connect(g).connect(out);
  o.start(end + 0.5);
  o.stop(end + 1.7);
}

export interface Soundtrack {
  channels: Float32Array[];
  rate: number;
  loudness: Loudness;
  music: 'model' | 'DI score';
  voices: number;
}

/**
 * The whole soundtrack: the music (the model's bed, else DI's score), each voice line at its scene, the music
 * ducked under every voice, faded out at the end, then mastered to the social loudness target.
 */
export async function mixReel(plan: ReelPlan, music: AudioBuffer | null, voices: Array<AudioBuffer | null>): Promise<Soundtrack> {
  const total = totalOf(plan);
  const len = Math.ceil((total + 0.2) * RATE);
  const ac = new OfflineAudioContext(2, len, RATE);
  const starts = sceneStarts(plan);
  const bed = ac.createGain();
  bed.gain.value = 1;
  bed.connect(ac.destination);
  if (music) {
    const src = ac.createBufferSource();
    src.buffer = music;
    src.loop = music.duration < total;
    src.connect(bed);
    src.start(0);
  } else scoreInto(ac, bed, plan);
  // Duck the music under each voice line, and fade it out over the last second and a half.
  const duck = 0.32;
  voices.forEach((v, k) => {
    if (!v) return;
    const at = starts[k] + 0.25;
    bed.gain.setTargetAtTime(duck, Math.max(0, at - 0.15), 0.06);
    bed.gain.setTargetAtTime(1, at + v.duration + 0.05, 0.2);
    const src = ac.createBufferSource();
    src.buffer = v;
    const vg = ac.createGain();
    vg.gain.value = 1.6;
    src.connect(vg).connect(ac.destination);
    src.start(at);
  });
  bed.gain.setTargetAtTime(0, Math.max(0, total - 1.5), 0.4);
  const out = await ac.startRendering();
  const channels = [Float32Array.from(out.getChannelData(0)), Float32Array.from(out.getChannelData(1))];
  const loudness = masterMix(channels, RATE);
  return { channels, rate: RATE, loudness, music: music ? 'model' : 'DI score', voices: voices.filter(Boolean).length };
}

/** Decodes an audio file (WAV, MP3, FLAC) into a buffer at the reel's rate; null when it can't be read. */
export async function decodeAudio(bytes: ArrayBuffer): Promise<AudioBuffer | null> {
  try {
    const ac = new OfflineAudioContext(2, RATE, RATE);
    return await ac.decodeAudioData(bytes.slice(0));
  } catch {
    return null;
  }
}

// ---------- encoding ----------

/** The audio codec this browser can encode into MP4: AAC where it can, Opus otherwise. */
async function audioCodec(rate: number): Promise<{ codec: 'aac' | 'opus'; config: AudioEncoderConfig } | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const tries: Array<{ codec: 'aac' | 'opus'; config: AudioEncoderConfig }> = [
    { codec: 'aac', config: { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: 160_000 } },
    { codec: 'opus', config: { codec: 'opus', sampleRate: rate, numberOfChannels: 2, bitrate: 128_000 } },
  ];
  for (const t of tries) {
    try {
      if ((await AudioEncoder.isConfigSupported(t.config)).supported) return t;
    } catch {
      /* next */
    }
  }
  return null;
}

/** Encodes the reel: every frame drawn by `draw`, the soundtrack alongside. Returns the MP4 and the audio codec used. */
export async function encodeReel(plan: ReelPlan, draw: (ctx: OffscreenCanvasRenderingContext2D, t: number) => void, sound: Soundtrack | null, onProgress?: (p: number) => void, fps = 30): Promise<{ video: Blob; audio: string }> {
  const { w, h } = REEL_SIZE[plan.aspect];
  const total = totalOf(plan);
  const ac = sound ? await audioCodec(sound.rate) : null;
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: w, height: h, frameRate: fps },
    ...(ac ? { audio: { codec: ac.codec, numberOfChannels: 2, sampleRate: sound!.rate } } : {}),
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });
  let failed: Error | null = null;
  const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (failed = e as Error) });
  venc.configure({ codec: codecFor(w, h), width: w, height: h, bitrate: Math.min(12e6, w * h * fps * 0.12), framerate: fps, avc: { format: 'avc' } });
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d')!;
  const frames = Math.round(total * fps);
  for (let i = 0; i < frames; i++) {
    if (failed) throw failed;
    draw(ctx, i / fps);
    const f = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
    venc.encode(f, { keyFrame: i % (fps * 2) === 0 });
    f.close();
    if (venc.encodeQueueSize > 8) await new Promise((r) => setTimeout(r, 5));
    onProgress?.((i + 1) / frames);
  }
  await venc.flush();
  if (ac && sound) {
    const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (failed = e as Error) });
    aenc.configure(ac.config);
    const block = 1024;
    const n = Math.min(sound.channels[0].length, Math.round(total * sound.rate));
    for (let s = 0; s < n; s += block) {
      const len = Math.min(block, n - s);
      const planar = new Float32Array(len * 2);
      planar.set(sound.channels[0].subarray(s, s + len), 0);
      planar.set(sound.channels[1].subarray(s, s + len), len);
      const d = new AudioData({ format: 'f32-planar', sampleRate: sound.rate, numberOfFrames: len, numberOfChannels: 2, timestamp: Math.round((s * 1e6) / sound.rate), data: planar });
      aenc.encode(d);
      d.close();
    }
    await aenc.flush();
    aenc.close();
  }
  if (failed) throw failed;
  venc.close();
  muxer.finalize();
  return { video: new Blob([target.buffer], { type: 'video/mp4' }), audio: ac?.codec ?? 'none' };
}

/** The soundtrack as a WAV file, for editors who want to recut it. */
export function wavFrom(s: Soundtrack): Blob {
  const n = s.channels[0].length;
  const buf = new ArrayBuffer(44 + n * 4);
  const v = new DataView(buf);
  const str = (o: number, t: string) => [...t].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n * 4, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, s.rate, true);
  v.setUint32(28, s.rate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  str(36, 'data');
  v.setUint32(40, n * 4, true);
  for (let i = 0, o = 44; i < n; i++, o += 4) {
    v.setInt16(o, Math.max(-1, Math.min(1, s.channels[0][i])) * 0x7fff, true);
    v.setInt16(o + 2, Math.max(-1, Math.min(1, s.channels[1][i])) * 0x7fff, true);
  }
  return new Blob([buf], { type: 'audio/wav' });
}
