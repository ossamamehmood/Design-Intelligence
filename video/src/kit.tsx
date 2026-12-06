import React from 'react';
import { continueRender, delayRender, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/fonts';
import TL from '../timeline.json';

// ------------------------------------------------------------------------------------------------- brand v2
export type Theme = {
  canvas: string; surface: string; well: string; raised: string; text: string; muted: string; faint: string;
  line: string; lineStrong: string; dot: string; accent: string; accentSoft: string; verified: string; measure: string; shadow: string;
};
export const DARK: Theme = {
  canvas: '#07080F', surface: '#0D0F17', well: '#151925', raised: '#222838', text: '#F2F4F8', muted: '#A3ABBD', faint: '#737B90',
  line: 'rgba(160,170,195,.12)', lineStrong: 'rgba(160,170,195,.24)', dot: 'rgba(160,170,195,.17)',
  accent: '#7577FF', accentSoft: 'rgba(117,119,255,.16)', verified: '#2BF5D8', measure: '#F24DF7', shadow: '0 50px 120px -40px rgba(0,0,0,.9)',
};
export const LIGHT: Theme = {
  canvas: '#F7F8FA', surface: '#FFFFFF', well: '#EEF0F4', raised: '#DFE3EA', text: '#0B0D14', muted: '#4A5266', faint: '#6A7287',
  line: 'rgba(11,13,20,.09)', lineStrong: 'rgba(11,13,20,.17)', dot: 'rgba(11,13,20,.14)',
  accent: '#4446E8', accentSoft: 'rgba(68,70,232,.1)', verified: '#00806D', measure: '#B000B8', shadow: '0 50px 110px -46px rgba(20,24,40,.45)',
};
export const BRAND = { aqua: '#02FEDC', indigo: '#5A5CFF', magenta: '#F502FD', tile: '#0B0D14', paper: '#F2F4F8' };
export const F = { sans: 'Host Grotesk', mono: 'Geist Mono' };
export const CUE = TL.cues;

const fonts: [string, string, string][] = [
  ['Host Grotesk', 'HostGrotesk-400.ttf', '400'], ['Host Grotesk', 'HostGrotesk-500.ttf', '500'], ['Host Grotesk', 'HostGrotesk-600.ttf', '600'],
  ['Geist Mono', 'GeistMono-400.ttf', '400'], ['Geist Mono', 'GeistMono-500.ttf', '500'],
];
const wait = delayRender('fonts');
Promise.all(fonts.map(([family, file, weight]) => loadFont({ family, url: staticFile(`fonts/${file}`), weight })))
  .then(() => continueRender(wait)).catch((e) => { console.error(e); continueRender(wait); });

// ------------------------------------------------------------------------------------------------- timing
export const FPS = 30;
export const s = (sec: number) => Math.round(sec * FPS);
export const T = (frame: number) => frame / FPS;
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const IN = Easing.bezier(0.7, 0, 0.84, 0);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0..1 over [from, from + dur] seconds of film time. */
export function prog(frame: number, from: number, dur: number, ease = OUT) {
  return interpolate(frame, [s(from), s(from + dur)], [0, 1], { ...clamp, easing: ease });
}
export function useSpring(at: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: frame - s(at), fps, config: { damping: 18, stiffness: 140, mass: 1, ...cfg } });
}
/** The cursor blinks on the beat: on for the first half of every beat (120 BPM). */
export const blink = (frame: number, start = 0) => (frame < s(start) ? 1 : Math.floor((T(frame) - start) / 0.5) % 2 === 0 ? 1 : 0.08);

export const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// ------------------------------------------------------------------------------------------------- text
/** Words rise out of a light blur, one after another. */
export const Words: React.FC<{ text: string; at: number; stagger?: number; style?: React.CSSProperties; dim?: string[]; dimColor?: string; dur?: number; out?: number; outDur?: number }> = ({
  text, at, stagger = 0.06, style, dim = [], dimColor, dur = 0.65, out, outDur = 0.35,
}) => {
  const frame = useCurrentFrame();
  const words = text.split(' ');
  const o = out == null ? 0 : prog(frame, out, outDur, IN);
  return (
    <span style={{ display: 'inline-block', ...style }}>
      {words.map((w, i) => {
        const p = prog(frame, at + i * stagger, dur);
        return (
          <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre' }}>
            <span style={{
              // The padding gives g, j, p, q and y room inside the box, so the blur and any mask never trim their tails;
              // the negative margin hands that room back so the line doesn't move.
              display: 'inline-block', paddingBottom: '0.22em', marginBottom: '-0.22em',
              transform: `translateY(${(1 - p) * 0.4 - o * 0.25}em)`, opacity: p * (1 - o),
              filter: `blur(${(1 - p) * 10 + o * 8}px)`, color: dim.includes(w.replace(/[.,]/g, '')) ? dimColor : undefined,
            }}>{w}</span>{i < words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </span>
  );
};

/** Typed text with a caret. `n` characters shown. */
export const Typed: React.FC<{ text: string; from: number; to: number; caret?: string; style?: React.CSSProperties }> = ({ text, from, to, caret, style }) => {
  const frame = useCurrentFrame();
  const n = Math.round(interpolate(frame, [s(from), s(to)], [0, text.length], clamp));
  return (
    <span style={style}>
      {text.slice(0, n)}
      {caret && <span style={{ display: 'inline-block', width: '0.08em', height: '1em', marginLeft: '0.06em', verticalAlign: '-0.12em', background: caret, opacity: blink(frame, to) }} />}
    </span>
  );
};

// ------------------------------------------------------------------------------------------------- the mark
/**
 * The DI mark on a 128 grid: a square (design), a cursor-wide gap, a half circle (intelligence).
 * `open` 0..1 grows both shapes out of the cursor that sits in the gap; `cursor` is that cursor's opacity.
 */
export const Mark: React.FC<{ size: number; open?: number; cursor?: number; square?: string; style?: React.CSSProperties }> = ({ size, open = 1, cursor = 0, square = BRAND.paper, style }) => {
  const id = React.useId().replace(/:/g, '');
  const w = 52 * open; const a = 30 * open;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" style={{ overflow: 'visible', ...style }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={BRAND.aqua} /><stop offset=".5" stopColor={BRAND.indigo} /><stop offset="1" stopColor={BRAND.magenta} /></linearGradient>
        <linearGradient id={`c${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={BRAND.aqua} /><stop offset=".55" stopColor={BRAND.indigo} /><stop offset="1" stopColor={BRAND.magenta} /></linearGradient>
        <clipPath id={`k${id}`}><rect x="79" y="30" width={a} height="68" /></clipPath>
      </defs>
      <rect x={71 - w} y="34" width={w} height="60" fill={square} />
      <path d="M79 34a30 30 0 0 1 0 60z" fill={`url(#g${id})`} clipPath={`url(#k${id})`} />
      {cursor > 0 && <rect x="72.5" y="34" width="5" height="60" rx="1.5" fill={`url(#c${id})`} opacity={cursor} />}
    </svg>
  );
};

// ------------------------------------------------------------------------------------------------- canvas
export const Dots: React.FC<{ th: Theme; x?: number; y?: number; scale?: number; fade?: boolean }> = ({ th, x = 0, y = 0, scale = 1, fade = true }) => {
  const g = 26 * scale;
  return (
    <div style={{
      position: 'absolute', inset: 0, background: `radial-gradient(circle at ${1.2 * scale}px ${1.2 * scale}px, ${th.dot} ${1.2 * scale}px, transparent 0) ${x % g}px ${y % g}px / ${g}px ${g}px, ${th.canvas}`,
      WebkitMaskImage: fade ? 'radial-gradient(ellipse 85% 80% at 50% 50%, #000 40%, rgba(0,0,0,.35) 100%)' : undefined,
    }} />
  );
};

/** Rulers along the top and left edge, drawn in by `p`. */
export const Rulers: React.FC<{ th: Theme; p: number; labels?: boolean }> = ({ th, p, labels = true }) => {
  const ticks = Array.from({ length: 49 }, (_, i) => i);
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
      <rect x="0" y="0" width={1920 * p} height="30" fill={th.surface} />
      <rect x="0" y="0" width="30" height={1080 * p} fill={th.surface} />
      <line x1="0" y1="30" x2={1920 * p} y2="30" stroke={th.lineStrong} />
      <line x1="30" y1="0" x2="30" y2={1080 * p} stroke={th.lineStrong} />
      {ticks.map((i) => {
        const x = 30 + i * 40;
        if (x > 1920 * p) return null;
        return (
          <g key={i}>
            <line x1={x} y1={i % 6 === 0 ? 14 : 22} x2={x} y2={30} stroke={th.lineStrong} />
            {labels && i % 6 === 0 && <text x={x + 4} y={13} fill={th.faint} style={{ font: `500 10px ${F.mono}` }}>{i * 30}</text>}
          </g>
        );
      })}
      {Array.from({ length: 27 }, (_, i) => 30 + i * 40).filter((y) => y < 1080 * p).map((y, i) => <line key={i} x1={i % 6 === 0 ? 14 : 22} y1={y} x2={30} y2={y} stroke={th.lineStrong} />)}
    </svg>
  );
};

/** A selection box with four handles, an optional name tag and a size tag. */
export const Sel: React.FC<{ th: Theme; x: number; y: number; w: number; h: number; name?: string; size?: string; o?: number }> = ({ th, x, y, w, h, name, size, o = 1 }) => {
  const H = 9;
  const handle = (l: number, t: number) => <div style={{ position: 'absolute', left: l - H / 2, top: t - H / 2, width: H, height: H, background: th.canvas, border: `2px solid ${th.accent}` }} />;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, outline: `2px solid ${th.accent}`, opacity: o, pointerEvents: 'none' }}>
      {handle(0, 0)}{handle(w, 0)}{handle(0, h)}{handle(w, h)}
      {name && <div style={{ position: 'absolute', left: -2, bottom: h + 8, padding: '4px 8px', borderRadius: 4, background: th.accent, color: '#fff', font: `500 14px ${F.mono}`, whiteSpace: 'nowrap' }}>{name}</div>}
      {size && <div style={{ position: 'absolute', right: -2, top: h + 8, padding: '4px 8px', borderRadius: 4, background: th.measure, color: '#fff', font: `500 14px ${F.mono}`, whiteSpace: 'nowrap' }}>{size}</div>}
    </div>
  );
};

/** A horizontal measurement line with end ticks and a label in the middle. */
export const Redline: React.FC<{ th: Theme; x: number; y: number; w: number; label: string; o?: number }> = ({ th, x, y, w, label, o = 1 }) => (
  <div style={{ position: 'absolute', left: x, top: y - 10, width: w, height: 20, opacity: o, color: th.measure }}>
    <div style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 2, background: 'currentColor' }} />
    <div style={{ position: 'absolute', left: 0, top: 2, width: 2, height: 18, background: 'currentColor' }} />
    <div style={{ position: 'absolute', right: 0, top: 2, width: 2, height: 18, background: 'currentColor' }} />
    <div style={{ position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)', padding: '0 12px', background: th.canvas, font: `500 17px ${F.mono}`, lineHeight: '20px', whiteSpace: 'nowrap' }}>{label}</div>
  </div>
);

/** A frame label, the way a design tool names a frame. */
export const FrameLabel: React.FC<{ th: Theme; n?: string; children: React.ReactNode; style?: React.CSSProperties; size?: number }> = ({ th, n, children, style, size = 15 }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, font: `500 ${size}px ${F.mono}`, letterSpacing: '0.06em', textTransform: 'uppercase', color: th.muted, whiteSpace: 'nowrap', ...style }}>
    {n && <span style={{ padding: '2px 7px', borderRadius: 4, background: th.accentSoft, color: th.accent }}>{n}</span>}
    {children}
  </div>
);

export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.05 }) => {
  const frame = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity, mixBlendMode: 'overlay', pointerEvents: 'none' }}>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 8} /></filter>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  );
};

export const Vignette: React.FC<{ o?: number }> = ({ o = 1 }) => (
  <div style={{ position: 'absolute', inset: 0, opacity: o, background: 'radial-gradient(130% 100% at 50% 45%, transparent 60%, rgba(0,0,0,.45) 100%)', pointerEvents: 'none' }} />
);

/** A screenshot in a plain frame, scrolled to `scroll` px of the image's own width-scaled height. */
export const Shot: React.FC<{ th: Theme; src: string; w: number; h: number; scroll?: number; radius?: number; style?: React.CSSProperties; bar?: string }> = ({ th, src, w, h, scroll = 0, radius = 10, style, bar }) => (
  <div style={{ position: 'absolute', width: w, height: h, borderRadius: radius, overflow: 'hidden', background: th.surface, boxShadow: `0 0 0 1px ${th.lineStrong}, ${th.shadow}`, ...style }}>
    {bar && (
      <div style={{ height: 34, display: 'flex', alignItems: 'center', gap: 7, padding: '0 14px', background: th.surface, borderBottom: `1px solid ${th.line}` }}>
        {[0, 1, 2].map((i) => <div key={i} style={{ width: 9, height: 9, borderRadius: 5, background: th.raised }} />)}
        <div style={{ marginLeft: 'auto', marginRight: 'auto', font: `500 12px ${F.mono}`, color: th.faint }}>{bar}</div>
      </div>
    )}
    <img src={staticFile(src)} style={{ width: '100%', display: 'block', transform: `translateY(${-scroll}px)` }} />
  </div>
);
