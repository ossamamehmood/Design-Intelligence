import React from 'react';
import { continueRender, delayRender, Easing, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { loadFont } from '@remotion/fonts';

// ------------------------------------------------------------------------------------------------- brand
export const C = {
  ink: '#07080F', ink2: '#0E1119', ink3: '#1A1F2C', line: '#262C3C',
  paper: '#F5F7FB', mist: '#A7B0C2', slate: '#6E7891',
  aqua: '#02FEDC', indigo: '#5A5CFF', magenta: '#F502FD',
};
export const GRAD = `linear-gradient(100deg, ${C.aqua} 0%, ${C.indigo} 50%, ${C.magenta} 100%)`;
export const F = { display: 'Funnel Display', body: 'Geist', mono: 'Geist Mono', serif: 'Fraunces' };

const fonts: [string, string, string, string?][] = [
  ['Funnel Display', 'FunnelDisplay-500.ttf', '500'], ['Funnel Display', 'FunnelDisplay-600.ttf', '600'], ['Funnel Display', 'FunnelDisplay-700.ttf', '700'],
  ['Geist', 'Geist-400.ttf', '400'], ['Geist', 'Geist-500.ttf', '500'], ['Geist', 'Geist-600.ttf', '600'],
  ['Geist Mono', 'GeistMono-400.ttf', '400'], ['Geist Mono', 'GeistMono-500.ttf', '500'],
  ['Fraunces', 'Fraunces-600.ttf', '600'], ['Fraunces', 'Fraunces-600i.ttf', '600', 'italic'],
];
const wait = delayRender('fonts');
Promise.all(fonts.map(([family, file, weight, style]) => loadFont({ family, url: staticFile(`fonts/${file}`), weight, style: style ?? 'normal' })))
  .then(() => continueRender(wait)).catch((e) => { console.error(e); continueRender(wait); });

// ------------------------------------------------------------------------------------------------- timing
export const FPS = 30;
export const s = (sec: number) => Math.round(sec * FPS);
export const OUT = Easing.bezier(0.16, 1, 0.3, 1);
export const IN = Easing.bezier(0.7, 0, 0.84, 0);
export const INOUT = Easing.bezier(0.65, 0, 0.35, 1);
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

/** 0..1 over [from, from+dur] seconds (absolute film time = frame). */
export function prog(frame: number, from: number, dur: number, ease = OUT) {
  return interpolate(frame, [s(from), s(from + dur)], [0, 1], { ...clamp, easing: ease });
}
export function useSpring(at: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}) {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: frame - s(at), fps, config: { damping: 18, stiffness: 140, mass: 1, ...cfg } });
}

// -------------------------------------------------------------------------------------------- text reveal
/** Words rise out of a blur, one after another. `at` in seconds of film time. */
export const Words: React.FC<{
  text: string; at: number; stagger?: number; style?: React.CSSProperties; grad?: string[]; dur?: number; out?: number; outDur?: number;
}> = ({ text, at, stagger = 0.07, style, grad = [], dur = 0.7, out, outDur = 0.35 }) => {
  const frame = useCurrentFrame();
  const words = text.split(' ');
  const o = out == null ? 0 : prog(frame, out, outDur, IN);
  return (
    <span style={{ display: 'inline-block', ...style }}>
      {words.map((w, i) => {
        const p = prog(frame, at + i * stagger, dur);
        const g = grad.includes(w.replace(/[.,]/g, ''));
        return (
          <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', overflow: 'visible' }}>
            <span style={{
              display: 'inline-block',
              transform: `translateY(${(1 - p) * 0.55 + o * -0.3}em)`,
              opacity: p * (1 - o),
              filter: `blur(${(1 - p) * 14 + o * 10}px)`,
              ...(g ? gradText(frame) : {}),
            }}>{w}</span>{i < words.length - 1 ? ' ' : ''}
          </span>
        );
      })}
    </span>
  );
};

export function gradText(frame: number): React.CSSProperties {
  return {
    backgroundImage: `linear-gradient(100deg, ${C.aqua}, ${C.indigo} 35%, ${C.magenta} 65%, ${C.aqua})`,
    backgroundSize: '300% 100%', backgroundPosition: `${(frame * 0.6) % 300}% 0`,
    WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
  };
}

// ------------------------------------------------------------------------------------------------- lens
/** The DI mark: a ring that sees, a pupil that thinks. Drawn on a 128 grid. */
export const Lens: React.FC<{ size: number; ring?: number; pupil?: number; tile?: number; glow?: number; spin?: number; ringWidth?: number; style?: React.CSSProperties }> = ({
  size, ring = 1, pupil = 1, tile = 0, glow = 0.6, spin = 0, ringWidth = 6, style,
}) => {
  const id = React.useId().replace(/:/g, '');
  const circ = 2 * Math.PI * 28;
  const tileLen = 4 * 112 - 8 * 30 + 2 * Math.PI * 30;
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" style={{ overflow: 'visible', ...style }}>
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1" gradientTransform={`rotate(${spin} .5 .5)`}>
          <stop offset="0" stopColor={C.aqua} /><stop offset=".5" stopColor={C.indigo} /><stop offset="1" stopColor={C.magenta} />
        </linearGradient>
        <filter id={`b${id}`} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      {tile > 0 && (
        <rect x="8" y="8" width="112" height="112" rx="30" fill={C.ink} fillOpacity={Math.min(1, tile * 1.4)} stroke={`url(#g${id})`} strokeWidth="4"
          pathLength={tileLen} strokeDasharray={tileLen} strokeDashoffset={tileLen * (1 - tile)} />
      )}
      {glow > 0 && <circle cx="64" cy="64" r="28" fill="none" stroke={`url(#g${id})`} strokeWidth={ringWidth * 2.4} opacity={glow * ring} filter={`url(#b${id})`} />}
      <circle cx="64" cy="64" r="28" fill="none" stroke={`url(#g${id})`} strokeWidth={ringWidth} strokeLinecap="round"
        strokeDasharray={circ} strokeDashoffset={circ * (1 - ring)} transform={`rotate(${-90 + spin * 0.5} 64 64)`} />
      <circle cx="64" cy="64" r={9 * pupil} fill={C.paper} />
    </svg>
  );
};

// --------------------------------------------------------------------------------------------- contours
function noise(a: number, i: number, t: number) {
  return Math.sin(a * 2 + i * 0.7 + t * 0.9) * 0.55 + Math.sin(a * 3 - i * 0.43 + t * 0.6) * 0.3 + Math.sin(a * 5 + i * 1.3 - t * 1.1) * 0.15;
}
/** Topographic rings around (cx, cy): the banner motif, alive. */
export const Contours: React.FC<{ cx?: number; cy?: number; count?: number; base?: number; gap?: number; opacity?: number; draw?: number; squeeze?: number; t?: number; hot?: number }> = ({
  cx = 960, cy = 540, count = 26, base = 70, gap = 46, opacity = 0.5, draw = 1, squeeze = 1, t, hot = -1,
}) => {
  const frame = useCurrentFrame();
  const time = t ?? frame / 30;
  const paths = [];
  for (let i = 0; i < count; i++) {
    const r = (base + i * gap) * squeeze;
    const amp = 10 + i * 3.2;
    let d = '';
    for (let k = 0; k <= 120; k++) {
      const a = (k / 120) * Math.PI * 2;
      const rr = r + amp * noise(a, i, time * 0.35);
      d += `${k ? 'L' : 'M'}${(cx + Math.cos(a) * rr * 1.18).toFixed(1)} ${(cy + Math.sin(a) * rr * 0.86).toFixed(1)}`;
    }
    const local = Math.max(0, Math.min(1, draw * 1.6 - (i / count) * 0.6));
    const isHot = Math.abs(i - hot) < 0.5;
    paths.push(
      <path key={i} d={d + 'Z'} fill="none" stroke={isHot ? 'url(#cgrad)' : C.mist} strokeWidth={isHot ? 2.2 : 1}
        strokeOpacity={isHot ? 1 : opacity * (1 - i / count) * 0.9 + 0.05} pathLength={1} strokeDasharray={1} strokeDashoffset={1 - local} />,
    );
  }
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
      <defs><linearGradient id="cgrad" x1="0" x2="1"><stop offset="0" stopColor={C.aqua} /><stop offset=".5" stopColor={C.indigo} /><stop offset="1" stopColor={C.magenta} /></linearGradient></defs>
      {paths}
    </svg>
  );
};

// -------------------------------------------------------------------------------------------- surfaces
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.07 }) => {
  const frame = useCurrentFrame();
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity, mixBlendMode: 'overlay', pointerEvents: 'none' }}>
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={frame % 8} /></filter>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  );
};

export const Vignette: React.FC = () => (
  <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(120% 90% at 50% 50%, transparent 55%, rgba(0,0,0,.65) 100%)', pointerEvents: 'none' }} />
);

export const Glow: React.FC<{ x: number; y: number; size: number; color: string; opacity?: number }> = ({ x, y, size, color, opacity = 0.5 }) => (
  <div style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: '50%', background: `radial-gradient(circle, ${color} 0%, transparent 65%)`, opacity, filter: 'blur(20px)' }} />
);

/** A browser window around a screenshot, with the page scrolling inside. */
export const Browser: React.FC<{ src: string; w: number; h: number; scroll?: number; url?: string; style?: React.CSSProperties; children?: React.ReactNode }> = ({ src, w, h, scroll = 0, url = '', style, children }) => (
  <div style={{ position: 'absolute', width: w, height: h, borderRadius: 18, overflow: 'hidden', background: C.ink2, border: `1px solid rgba(167,176,194,.18)`, boxShadow: '0 60px 120px -30px rgba(0,0,0,.8), 0 0 0 1px rgba(255,255,255,.04) inset', ...style }}>
    <div style={{ height: 40, display: 'flex', alignItems: 'center', gap: 8, padding: '0 16px', background: '#10131C', borderBottom: '1px solid rgba(167,176,194,.12)' }}>
      {['#3A4154', '#3A4154', '#3A4154'].map((c, i) => <div key={i} style={{ width: 11, height: 11, borderRadius: 6, background: c }} />)}
      <div style={{ marginLeft: 18, height: 24, flex: 1, maxWidth: 420, borderRadius: 7, background: 'rgba(255,255,255,.05)', color: C.slate, font: `500 13px ${F.mono}`, display: 'flex', alignItems: 'center', padding: '0 12px' }}>{url}</div>
    </div>
    <div style={{ position: 'relative', height: h - 40, overflow: 'hidden' }}>
      <img src={staticFile(src)} style={{ width: '100%', display: 'block', transform: `translateY(${-scroll}px)` }} />
      {children}
    </div>
  </div>
);

export const Phone: React.FC<{ src: string; w: number; scroll?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ src, w, scroll = 0, style, children }) => {
  const h = w * 2.08;
  return (
    <div style={{ position: 'absolute', width: w, height: h, borderRadius: w * 0.16, padding: w * 0.035, background: '#0B0D14', border: '1px solid rgba(167,176,194,.25)', boxShadow: '0 60px 120px -20px rgba(0,0,0,.85)', ...style }}>
      <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: w * 0.13, overflow: 'hidden', background: '#fff' }}>
        <img src={staticFile(src)} style={{ width: '100%', display: 'block', transform: `translateY(${-scroll}px)` }} />
        <div style={{ position: 'absolute', top: w * 0.03, left: '50%', width: w * 0.3, height: w * 0.08, marginLeft: -w * 0.15, borderRadius: 99, background: '#000' }} />
        {children}
      </div>
    </div>
  );
};

export const Mono: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <span style={{ font: `500 18px ${F.mono}`, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.mist, ...style }}>{children}</span>
);
