import React from 'react';
import { AbsoluteFill, interpolate, random, staticFile, useCurrentFrame } from 'remotion';
import { Browser, C, clamp, Contours, F, Glow, gradText, IN, INOUT, Lens, Mono, OUT, Phone, prog, s, useSpring, Words } from './kit';

const T = (frame: number) => frame / 30;
/** Render children only inside [from, to) seconds of film time. */
export const Win: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const t = T(useCurrentFrame());
  return t >= from && t < to ? <>{children}</> : null;
};

// ===================================================================================================== 1. HOOK
export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const pupil = useSpring(0.15, { damping: 11, stiffness: 160 });
  const ring = prog(frame, 0.35, 1.2, INOUT);
  const push = interpolate(frame, [0, s(3)], [1, 1.06], clamp);
  const dive = prog(frame, 2.5, 0.55, IN);
  return (
    <AbsoluteFill style={{ transformOrigin: '960px 420px', transform: `scale(${push * (1 + dive * 5)})`, opacity: 1 - dive, filter: `blur(${dive * 6}px)` }}>
      <Contours cy={420} draw={prog(frame, 0, 2.6, OUT)} opacity={0.42} hot={9} />
      <Glow x={960} y={420} size={900} color="rgba(90,92,255,.35)" opacity={ring} />
      <div style={{ position: 'absolute', left: 960 - 130, top: 420 - 130 }}>
        <Lens size={260} ring={ring} pupil={pupil} glow={0.7} spin={frame * 1.2} />
      </div>
      <div style={{ position: 'absolute', top: 690, width: '100%', textAlign: 'center', font: `600 104px/1.05 ${F.display}`, letterSpacing: '-0.035em', color: C.paper }}>
        <Words text="Every brief deserves a designer." at={0.55} grad={['designer']} />
      </div>
    </AbsoluteFill>
  );
};

// ================================================================================================== 2. TENSION
const Slop: React.FC<{ pulse: number }> = ({ pulse }) => (
  <div style={{ position: 'absolute', inset: 0, background: '#11111C', borderRadius: 14, overflow: 'hidden', border: '1px solid rgba(255,255,255,.08)', fontFamily: 'Inter, Geist, sans-serif' }}>
    <div style={{ position: 'absolute', right: -40, top: -60, width: 260, height: 260, borderRadius: '50%', background: 'radial-gradient(circle, #8B5CF6, #6366F1 40%, transparent 70%)', opacity: 0.55 + pulse * 0.45, filter: `blur(${6 - pulse * 3}px)` }} />
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px' }}>
      <div style={{ width: 18, height: 18, borderRadius: 5, background: 'linear-gradient(135deg,#8B5CF6,#6366F1)' }} />
      <div style={{ width: 54, height: 7, borderRadius: 4, background: '#3B3B55' }} />
      <div style={{ flex: 1 }} />
      {[0, 1, 2].map((i) => <div key={i} style={{ width: 30, height: 6, borderRadius: 3, background: '#2E2E45' }} />)}
      <div style={{ width: 54, height: 18, borderRadius: 9, background: 'linear-gradient(90deg,#8B5CF6,#6366F1)' }} />
    </div>
    <div style={{ padding: '18px 26px 0', color: '#EDEDF7', fontWeight: 700, fontSize: 26, lineHeight: 1.05, letterSpacing: '-0.02em', width: 300 }}>
      Welcome to the Future of <span style={{ background: 'linear-gradient(90deg,#A78BFA,#818CF8)', WebkitBackgroundClip: 'text', color: 'transparent' }}>Your Business</span>
    </div>
    <div style={{ margin: '12px 26px 0', width: 230, height: 6, borderRadius: 3, background: '#2E2E45' }} />
    <div style={{ margin: '7px 26px 0', width: 180, height: 6, borderRadius: 3, background: '#2E2E45' }} />
    <div style={{ margin: '14px 26px 0', width: 90, height: 24, borderRadius: 12, background: 'linear-gradient(90deg,#8B5CF6,#6366F1)', color: '#fff', fontSize: 10, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Get Started</div>
    <div style={{ position: 'absolute', bottom: 14, left: 26, right: 26, display: 'flex', gap: 10 }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ flex: 1, height: 44, borderRadius: 8, background: '#191927', border: '1px solid rgba(255,255,255,.05)', padding: 8, display: 'flex', gap: 6 }}>
          <div style={{ width: 14, height: 14, borderRadius: 7, background: '#4C3F8F' }} />
          <div style={{ flex: 1 }}><div style={{ height: 5, borderRadius: 3, background: '#33334A', width: '80%' }} /><div style={{ height: 5, borderRadius: 3, background: '#2A2A3D', width: '60%', marginTop: 5 }} /></div>
        </div>
      ))}
    </div>
  </div>
);

export const Tension: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const enter = prog(frame, 3.0, 0.6);
  const prompt = 'make me a landing page for my startup';
  const typed = Math.round(interpolate(t, [3.25, 4.55], [0, prompt.length], clamp));
  const caret = Math.floor(frame / 8) % 2 === 0 || (t > 3.25 && t < 4.55);
  const press = prog(frame, 4.6, 0.25);
  const barOut = prog(frame, 5.3, 0.5, INOUT);

  // The camera pulls back as identical pages multiply: one, nine, forty-nine, everything.
  const W = 420, H = 260, G = 28, N = 13, mid = (N - 1) / 2;
  const zA = 880 / W, zB = 1560 / (3 * W + 2 * G), zC = 1920 / (7 * W + 6 * G), zD = 1920 / (11 * W + 10 * G) * 0.92;
  const z = t < 5.46 ? zA : t < 6.58 ? interpolate(t, [5.46, 6.1], [zA, zB], { ...clamp, easing: OUT })
    : t < 7.84 ? interpolate(t, [6.58, 7.2], [zB, zC], { ...clamp, easing: OUT })
    : interpolate(t, [7.84, 9.0], [zC, zD], { ...clamp, easing: OUT });
  const pageIn = prog(frame, 4.7, 0.6);
  const camY = interpolate(t, [4.7, 5.46], [130, 0], { ...clamp, easing: OUT }) * (1 - barOut) + 0;
  const grey = prog(frame, 7.9, 1.0);
  const pulse = t > 6.58 && t < 7.9 ? 0.5 + 0.5 * Math.sin((t - 6.58) * 9) : 0;
  const collapse = (d: number) => prog(frame, 8.95 + (1 - d) * 0.35, 0.75, IN);

  const cards = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const d = Math.max(Math.abs(r - mid), Math.abs(c - mid));
    const show = d === 0 ? pageIn : d === 1 ? prog(frame, 5.46 + random(`a${r}${c}`) * 0.25, 0.45) : d <= 3 ? prog(frame, 6.58 + (d - 2) * 0.12 + random(`b${r}${c}`) * 0.3, 0.45) : prog(frame, 7.84 + (d - 4) * 0.1 + random(`c${r}${c}`) * 0.35, 0.5);
    if (show <= 0) continue;
    const k = collapse(Math.min(1, d / mid));
    const x = (c - mid) * (W + G) * (1 - k), y = (r - mid) * (H + G) * (1 - k);
    cards.push(
      <div key={`${r}-${c}`} style={{ position: 'absolute', left: x - W / 2, top: y - H / 2, width: W, height: H, opacity: show * (1 - k * 0.6), transform: `scale(${(0.85 + show * 0.15) * (1 - k)}) rotate(${k * (random(`r${r}${c}`) - 0.5) * 60}deg)` }}>
        <Slop pulse={pulse} />
      </div>,
    );
  }
  const dot = useSpring(9.55, { damping: 12 });
  const caption = (text: string, from: number, to: number, grad: string[] = []) => (
    <Win from={from} to={to}>
      <div style={{ position: 'absolute', left: 120, bottom: 110, font: `600 112px/1 ${F.display}`, letterSpacing: '-0.035em', color: C.paper, textShadow: '0 8px 40px rgba(0,0,0,.6)' }}>
        <Words text={text} at={from} grad={grad} out={to - 0.3} outDur={0.3} />
      </div>
    </Win>
  );
  return (
    <AbsoluteFill style={{ opacity: enter }}>
      <Contours opacity={0.18} squeeze={1.3} />
      <AbsoluteFill style={{ transformOrigin: '0 0', transform: `translate(960px, ${540 + camY}px) scale(${z})`, filter: `grayscale(${grey * 0.85}) brightness(${1 - grey * 0.35})` }}>
        {cards}
      </AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(7,8,15,0) 50%, rgba(7,8,15,.92) 100%)', opacity: t > 5.4 ? 1 : 0 }} />
      {/* The prompt everyone types */}
      <div style={{ position: 'absolute', left: 960 - 520, top: 150 + (1 - enter) * 40 - barOut * 80, width: 1040, opacity: 1 - barOut }}>
        <Mono style={{ display: 'block', marginBottom: 18, fontSize: 17 }}>Most AI tools</Mono>
        <div style={{ height: 84, borderRadius: 20, background: 'rgba(255,255,255,.05)', border: '1px solid rgba(167,176,194,.22)', display: 'flex', alignItems: 'center', padding: '0 14px 0 30px', backdropFilter: 'blur(12px)' }}>
          <span style={{ font: `400 32px ${F.mono}`, color: C.paper, flex: 1 }}>{prompt.slice(0, typed)}<span style={{ opacity: caret ? 1 : 0, color: C.aqua }}>▍</span></span>
          <div style={{ height: 56, padding: '0 26px', borderRadius: 14, background: '#2A2A40', color: '#E2E2F0', font: `500 22px ${F.body}`, display: 'flex', alignItems: 'center', transform: `scale(${1 - Math.sin(press * Math.PI) * 0.08})` }}>Generate</div>
        </div>
      </div>
      {caption('Same template.', 5.46, 6.58)}
      {caption('Same gradient.', 6.58, 7.84)}
      {caption('Same page as everyone else.', 7.84, 9.6)}
      <div style={{ position: 'absolute', left: 960 - 9, top: 540 - 9, width: 18, height: 18, borderRadius: 9, background: C.paper, transform: `scale(${dot})`, boxShadow: `0 0 ${40 * dot}px ${C.indigo}` }} />
    </AbsoluteFill>
  );
};

// ==================================================================================================== 3. THINK
const Orbits: React.FC<{ cx: number; cy: number; scale: number; speed?: number; opacity?: number }> = ({ cx, cy, scale, speed = 1, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const rings = [{ rx: 260, ry: 90, tilt: -18, n: 3 }, { rx: 340, ry: 130, tilt: 24, n: 4 }, { rx: 420, ry: 150, tilt: -4, n: 2 }];
  return (
    <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity }}>
      {rings.map((r, i) => (
        <g key={i} transform={`translate(${cx} ${cy}) rotate(${r.tilt}) scale(${scale})`}>
          <ellipse rx={r.rx} ry={r.ry} fill="none" stroke={C.mist} strokeOpacity={0.18} strokeWidth={1 / scale} />
          {Array.from({ length: r.n }).map((_, k) => {
            const a = frame * 0.03 * speed * (1 + i * 0.3) + (k / r.n) * Math.PI * 2 + i;
            const front = Math.sin(a) > 0;
            return <circle key={k} cx={Math.cos(a) * r.rx} cy={Math.sin(a) * r.ry} r={(front ? 6 : 3.5) / scale} fill={[C.aqua, C.indigo, C.magenta][(k + i) % 3]} opacity={front ? 1 : 0.5} />;
          })}
        </g>
      ))}
    </svg>
  );
};

export const Think: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const grow = useSpring(10.0, { damping: 13, stiffness: 120 });
  const slide = prog(frame, 10.45, 0.8, INOUT);
  const cx = interpolate(slide, [0, 1], [960, 520]);
  const size = 520 * grow - slide * 140;
  const flash = interpolate(t, [10.0, 10.4], [0.75, 0], clamp);
  const out = prog(frame, 12.3, 0.3, IN);
  return (
    <AbsoluteFill style={{ transform: `translateX(${-out * 300}px)`, opacity: 1 - out, filter: `blur(${out * 12}px)` }}>
      <Contours cx={cx} draw={1} opacity={0.4} squeeze={0.6 + grow * 0.4} hot={Math.floor((t - 10) * 8) % 26} />
      <Glow x={cx} y={540} size={1100} color="rgba(90,92,255,.45)" opacity={grow} />
      <Glow x={cx + 160} y={460} size={600} color="rgba(245,2,253,.25)" opacity={grow} />
      {[0, 0.18].map((d, i) => {
        const p = prog(frame, 10.0 + d, 1.3, OUT);
        return <div key={i} style={{ position: 'absolute', left: 960 - 1400 * p, top: 540 - 1400 * p, width: 2800 * p, height: 2800 * p, borderRadius: '50%', border: `${3 - i}px solid ${i ? C.magenta : C.aqua}`, opacity: (1 - p) * 0.8 }} />;
      })}
      <Orbits cx={cx} cy={540} scale={Math.max(0.01, grow * (1 - slide * 0.25))} opacity={grow} />
      <div style={{ position: 'absolute', left: cx - size / 2, top: 540 - size / 2 }}>
        <Lens size={Math.max(1, size)} glow={0.9} spin={frame * 2} pupil={1 + Math.sin(frame / 4) * 0.08} />
      </div>
      <div style={{ position: 'absolute', left: 860, top: 300, color: C.paper }}>
        <Mono style={{ display: 'block', opacity: prog(frame, 10.3, 0.5), marginBottom: 26 }}>Introducing</Mono>
        <div style={{ font: `600 150px/0.95 ${F.display}`, letterSpacing: '-0.04em' }}>
          <Words text="Design" at={10.3} /><br /><Words text="Intelligence" at={10.42} grad={['Intelligence']} />
        </div>
        <div style={{ marginTop: 34, font: `500 60px/1 ${F.display}`, letterSpacing: '-0.03em', color: C.mist }}>
          <Words text="starts thinking." at={11.25} stagger={0.12} grad={['thinking']} />
        </div>
      </div>
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, rgba(255,255,255,${flash}), rgba(90,92,255,${flash * 0.4}) 40%, transparent 70%)` }} />
    </AbsoluteFill>
  );
};

// =================================================================================================== 4. DIRECT
const KILN = [
  { hex: '#F7F4EF', name: 'Linen' }, { hex: '#9A523C', name: 'Terracotta' }, { hex: '#87412B', name: 'Kiln' },
  { hex: '#EEB5A3', name: 'Blush' }, { hex: '#130F0A', name: 'Char' },
];
export const Direct: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const enter = prog(frame, 12.45, 0.55);
  const brief = 'Kiln, a pottery studio in Lisbon. Beginner wheel classes, glaze nights. Warm and hands-on.';
  const typed = Math.round(interpolate(t, [12.75, 13.75], [0, brief.length], clamp));
  const rows = [
    { at: 13.9, k: 'Direction', v: 'Editorial warmth' },
    { at: 14.75, k: 'Colour', v: 'Clay, terracotta, linen' },
    { at: 15.82, k: 'Type', v: 'Fraunces + Inter' },
    { at: 16.3, k: 'Layout', v: 'Editorial split, 12 col' },
  ];
  const shot = prog(frame, 16.45, 0.7, OUT);
  const push = prog(frame, 17.0, 0.4, IN);
  return (
    <AbsoluteFill style={{ opacity: enter, transform: `translateX(${(1 - enter) * 260}px) scale(${1 + push * 0.25})`, transformOrigin: '1300px 540px', filter: `blur(${(1 - enter) * 10 + push * 8}px)` }}>
      <Contours opacity={0.16} cx={1300} />
      {/* Brief and decisions */}
      <div style={{ position: 'absolute', left: 110, top: 150, width: 600 }}>
        <Mono style={{ color: C.aqua }}>01 · The brief</Mono>
        <div style={{ marginTop: 18, padding: '28px 30px', minHeight: 196, borderRadius: 22, background: 'rgba(255,255,255,.04)', border: '1px solid rgba(167,176,194,.2)', font: `400 31px/1.38 ${F.body}`, color: C.paper }}>
          {brief.slice(0, typed)}<span style={{ color: C.aqua, opacity: Math.floor(frame / 7) % 2 ? 1 : 0.2 }}>▍</span>
        </div>
        <Mono style={{ display: 'block', marginTop: 46, color: C.magenta, opacity: prog(frame, 13.8, 0.4) }}>02 · The direction</Mono>
        <div style={{ marginTop: 14 }}>
          {rows.map((r, i) => {
            const p = prog(frame, r.at, 0.5);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 18, height: 66, borderBottom: '1px solid rgba(167,176,194,.14)', opacity: p, transform: `translateX(${(1 - p) * -30}px)` }}>
                <div style={{ width: 30, height: 30, borderRadius: 15, background: `linear-gradient(135deg, ${C.aqua}, ${C.indigo})`, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${p})` }}>
                  <svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" stroke={C.ink} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <span style={{ font: `500 17px ${F.mono}`, color: C.slate, width: 120, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{r.k}</span>
                <span style={{ font: `500 28px ${F.body}`, color: C.paper }}>{r.v}</span>
              </div>
            );
          })}
        </div>
      </div>
      {/* Artboard */}
      <div style={{ position: 'absolute', left: 800, top: 120, width: 1010, height: 840, borderRadius: 28, background: '#F7F4EF', overflow: 'hidden', boxShadow: '0 60px 140px -40px rgba(0,0,0,.9)', transform: `perspective(2400px) rotateY(${(1 - enter) * -14}deg)` }}>
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(19,15,10,.14) 1.3px, transparent 1.3px)', backgroundSize: '26px 26px' }} />
        <div style={{ position: 'absolute', left: 60, top: 54, font: `600 italic 96px/1 ${F.serif}`, color: '#130F0A', letterSpacing: '-0.02em', opacity: prog(frame, 13.95, 0.6) * (1 - shot), transform: `translateY(${(1 - prog(frame, 13.95, 0.6)) * 30}px)` }}>
          Editorial <span style={{ color: '#9A523C' }}>warmth</span>
        </div>
        <div style={{ position: 'absolute', left: 60, top: 220, display: 'flex', gap: 18, opacity: 1 - shot }}>
          {KILN.map((c, i) => {
            const p = useSpring(14.75 + i * 0.11, { damping: 14 });
            return (
              <div key={i} style={{ width: 164, transform: `translateY(${(1 - p) * -120}px)`, opacity: Math.min(1, p * 2) }}>
                <div style={{ height: 220, borderRadius: 18, background: c.hex, border: '1px solid rgba(19,15,10,.12)' }} />
                <div style={{ marginTop: 10, font: `600 18px ${F.body}`, color: '#130F0A' }}>{c.name}</div>
                <div style={{ font: `400 15px ${F.mono}`, color: '#6F6B64' }}>{c.hex}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 60, top: 560, display: 'flex', alignItems: 'flex-end', gap: 40, opacity: prog(frame, 15.8, 0.5) * (1 - shot), transform: `translateY(${(1 - prog(frame, 15.8, 0.5)) * 40}px)` }}>
          <div style={{ font: `600 230px/0.8 ${F.serif}`, color: '#130F0A', letterSpacing: '-0.03em' }}>Aa</div>
          <div style={{ paddingBottom: 14 }}>
            <div style={{ font: `600 46px/1.05 ${F.serif}`, color: '#130F0A' }}>Hands in <i style={{ color: '#9A523C' }}>clay</i>,<br />evenings in Lisbon.</div>
            <div style={{ marginTop: 14, font: `400 17px ${F.mono}`, color: '#6F6B64' }}>FRAUNCES 600 · INTER 400 · 1.25 SCALE</div>
          </div>
        </div>
        {/* Layout grid */}
        <div style={{ position: 'absolute', inset: '0 40px', display: 'flex', gap: 20 }}>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} style={{ flex: 1, background: 'rgba(2,254,220,.13)', borderLeft: '1px solid rgba(2,180,160,.35)', borderRight: '1px solid rgba(2,180,160,.35)', transformOrigin: 'top', transform: `scaleY(${prog(frame, 16.28 + i * 0.015, 0.45)})`, opacity: 1 - shot * 0.9 }} />
          ))}
        </div>
        <div style={{ position: 'absolute', inset: 0, clipPath: `inset(${(1 - shot) * 100}% 0 0 0)` }}>
          <img src={staticFile('shots/kiln-desktop.jpg')} style={{ width: '100%', display: 'block', transform: `translateY(${-interpolate(t, [16.5, 17.4], [0, 40], clamp)}px)` }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ==================================================================================================== 5. CHECK
const Box: React.FC<{ x: number; y: number; w: number; h: number; label: string; at: number; color?: string }> = ({ x, y, w, h, label, at, color = C.aqua }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 0.4);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, border: `2px solid ${color}`, borderRadius: 6, opacity: p, transform: `scale(${1.08 - p * 0.08})`, boxShadow: `0 0 24px ${color}55` }}>
      <span style={{ position: 'absolute', top: -30, left: -2, padding: '4px 8px', borderRadius: 5, background: color, color: C.ink, font: `500 14px ${F.mono}`, whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  );
};

export const Check: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const a = useSpring(17.3, { damping: 16 }), b = useSpring(17.42, { damping: 16 }), c = useSpring(17.54, { damping: 16 });
  const scroll = interpolate(t, [17.6, 22.5], [0, 520], clamp);
  const scan = (from: number) => interpolate(t, [from, from + 1.4], [-0.1, 1.1], clamp);
  const fixed = prog(frame, 20.95, 0.35);
  const items = ['Contrast 4.5:1 or better', 'No overflow at 390 px', 'Tap targets 44 px', 'Headings in order', 'Images sized, zero shift'];
  const out = prog(frame, 22.3, 0.25, IN);
  const Beam: React.FC<{ p: number }> = ({ p }) => (p > -0.1 && p < 1.1 ? (
    <div style={{ position: 'absolute', left: 0, right: 0, top: `${p * 100}%`, height: 140, marginTop: -140, background: `linear-gradient(180deg, transparent, rgba(2,254,220,.16))`, borderBottom: `2px solid ${C.aqua}`, boxShadow: `0 6px 30px ${C.aqua}` }} />
  ) : null);
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `translateY(${-out * 120}px)` }}>
      <Contours opacity={0.14} cy={1000} />
      <Glow x={900} y={560} size={1400} color="rgba(90,92,255,.22)" />
      {/* tablet, behind */}
      <div style={{ position: 'absolute', left: 1180, top: 120, transform: `translateY(${(1 - b) * 700}px) rotate(${(1 - b) * 6}deg)` }}>
        <Mono style={{ position: 'absolute', top: -38, fontSize: 16 }}>820 px</Mono>
        <div style={{ width: 560, height: 760, borderRadius: 34, padding: 16, background: '#0B0D14', border: '1px solid rgba(167,176,194,.22)', boxShadow: '0 60px 120px -30px rgba(0,0,0,.8)' }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', borderRadius: 20, overflow: 'hidden' }}>
            <img src={staticFile('shots/kiln-tablet.jpg')} style={{ width: '100%', transform: `translateY(${-scroll * 0.9}px)` }} />
            <Beam p={scan(18.0)} />
          </div>
        </div>
      </div>
      {/* desktop */}
      <div style={{ position: 'absolute', left: 120, top: 150, transform: `translateY(${(1 - a) * 700}px)` }}>
        <Mono style={{ position: 'absolute', top: -38, fontSize: 16 }}>1440 px · Chromium</Mono>
        <Browser src="shots/kiln-desktop.jpg" w={1120} h={700} scroll={scroll} url="kiln.studio" style={{ position: 'relative' }}>
          <Beam p={scan(17.7)} />
          <Box x={44} y={92 - scroll} w={420} h={200} label="h1 · 64/1.0 · AA 12.6:1" at={18.3} />
          <Box x={44} y={358 - scroll} w={110} h={34} label="44 px target" at={18.7} />
          <Box x={552} y={180 - scroll} w={290} h={360} label="img 4:5 · sized" at={19.1} color={C.magenta} />
        </Browser>
      </div>
      {/* phone, front */}
      <div style={{ position: 'absolute', left: 1440, top: 330, transform: `translateY(${(1 - c) * 800}px) rotate(${(1 - c) * -8}deg)` }}>
        <Mono style={{ position: 'absolute', top: -38, fontSize: 16 }}>390 px</Mono>
        <Phone src="shots/kiln-mobile.jpg" w={330} scroll={scroll * 0.7} style={{ position: 'relative' }}>
          <Beam p={scan(18.3)} />
          <div style={{ position: 'absolute', left: 14, top: 470, width: 302 + (1 - fixed) * 46, height: 64, border: `2px solid ${fixed > 0.5 ? C.aqua : '#FF4D6A'}`, borderRadius: 8, opacity: prog(frame, 20.3, 0.3), boxShadow: `0 0 26px ${fixed > 0.5 ? C.aqua : '#FF4D6A'}88` }}>
            <span style={{ position: 'absolute', top: -30, left: -2, padding: '4px 8px', borderRadius: 5, background: fixed > 0.5 ? C.aqua : '#FF4D6A', color: C.ink, font: `500 14px ${F.mono}`, whiteSpace: 'nowrap' }}>{fixed > 0.5 ? 'fixed · fits 390' : 'overflow +14 px'}</span>
          </div>
        </Phone>
      </div>
      {/* audit card */}
      <div style={{ position: 'absolute', left: 80, top: 640, width: 560, padding: '26px 30px', borderRadius: 24, background: 'rgba(14,17,25,.82)', backdropFilter: 'blur(18px)', border: '1px solid rgba(167,176,194,.22)', boxShadow: '0 40px 80px -20px rgba(0,0,0,.8)', opacity: prog(frame, 19.6, 0.4), transform: `translateY(${(1 - prog(frame, 19.6, 0.5)) * 40}px)` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Mono style={{ color: C.aqua, fontSize: 16 }}>Layout audit</Mono>
          <span style={{ font: `600 40px ${F.display}`, color: C.paper }}>{Math.max(0, Math.round(interpolate(t, [20.4, 21.6], [7, 0], clamp)))} <span style={{ font: `400 20px ${F.body}`, color: C.mist }}>issues</span></span>
        </div>
        {items.map((it, i) => {
          const p = prog(frame, 19.9 + i * 0.32, 0.35);
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 14, opacity: p, transform: `translateX(${(1 - p) * -20}px)` }}>
              <svg width="22" height="22" viewBox="0 0 22 22"><circle cx="11" cy="11" r="10" fill="none" stroke={C.aqua} strokeWidth="1.5" /><path d="M6.5 11.3l3 2.8 6-6.2" stroke={C.aqua} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="14" strokeDashoffset={14 * (1 - p)} /></svg>
              <span style={{ font: `400 24px ${F.body}`, color: C.paper }}>{it}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ==================================================================================================== 6. RANGE
const Label: React.FC<{ text: string; at: number }> = ({ text, at }) => (
  <div style={{ position: 'absolute', left: 110, bottom: 96, font: `600 170px/0.9 ${F.display}`, letterSpacing: '-0.045em', color: C.paper, textShadow: '0 10px 60px rgba(0,0,0,.7)', zIndex: 5 }}>
    <Words text={text} at={at} stagger={0.05} dur={0.35} grad={['video']} />
  </div>
);
export const Range: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const cut = (from: number, to: number, node: React.ReactNode) => {
    const p = prog(frame, from, 0.28), o = prog(frame, to - 0.12, 0.12, IN);
    return t >= from && t < to ? <AbsoluteFill style={{ transform: `translateY(${(1 - p) * 140 - o * 100}px)`, filter: `blur(${(1 - p) * 16 + o * 14}px)`, opacity: Math.min(p * 1.4, 1 - o) }}>{node}</AbsoluteFill> : null;
  };
  const lift = (from: number, i: number) => interpolate(t, [from, from + 1.2], [80 + i * 60, -20 - i * 10], clamp);
  return (
    <AbsoluteFill>
      <Contours opacity={0.12} hot={Math.floor(t * 10) % 26} />
      {cut(22.5, 23.55, <>
        {[['shots/orbit-desktop.jpg', 'orbit.ai', 980, 140, -6], ['shots/tidewell-desktop.jpg', 'tidewell.club', 640, 250, 0], ['shots/noma-desktop.jpg', 'noma.coffee', 1150, 330, 5]].map(([src, url, x, y, r], i) => (
          <Browser key={i} src={src as string} url={url as string} w={760} h={480} scroll={interpolate(t, [22.5, 23.6], [0, 160], clamp)} style={{ left: x as number, top: (y as number) + lift(22.5, i), transform: `rotate(${r}deg)` }} />
        ))}
        <Label text="Websites." at={22.55} />
      </>)}
      {cut(23.55, 24.08, <>
        <div style={{ position: 'absolute', left: 760, top: 110, width: 1040, height: 640, borderRadius: 28, background: '#F7F4EF', padding: 48, display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: 36, transform: `translateY(${lift(23.55, 0) * 0.5}px)` }}>
          <div style={{ borderRadius: 22, background: '#9A523C', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: 210, height: 210, borderRadius: 56, background: '#F7F4EF', display: 'flex', alignItems: 'center', justifyContent: 'center', font: `600 150px ${F.serif}`, color: '#9A523C' }}>K</div>
          </div>
          <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 24 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16 }}>
              {['mark-sun', 'mark-frame', 'mark-arc', 'mark-monogram'].map((m) => <div key={m} style={{ borderRadius: 16, background: '#EDE8E1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><img src={staticFile(`shots/${m}.svg`)} style={{ width: 92 }} /></div>)}
            </div>
            <div style={{ display: 'flex', gap: 10 }}>{KILN.map((c) => <div key={c.hex} style={{ flex: 1, borderRadius: 14, background: c.hex, border: '1px solid rgba(0,0,0,.08)' }} />)}</div>
          </div>
        </div>
        <Label text="Brands." at={23.58} />
      </>)}
      {cut(24.08, 24.48, <>
        {['g14-deck.jpg', 'g24-deck.jpg', 'g4-deck.jpg'].map((src, i) => (
          <img key={i} src={staticFile(`shots/${src}`)} style={{ position: 'absolute', left: 720 + i * 150, top: 120 + i * 120, width: 900, borderRadius: 18, boxShadow: '0 50px 100px -20px rgba(0,0,0,.8)', transform: `rotate(${(i - 1) * 4}deg) translateY(${lift(24.08, i) * 0.4}px)` }} />
        ))}
        <Label text="Decks." at={24.1} />
      </>)}
      {cut(24.48, 25.05, <>
        <div style={{ position: 'absolute', left: 700, top: -40, display: 'grid', gridTemplateColumns: 'repeat(3, 340px)', gap: 24, transform: `rotate(-8deg) translateY(${-interpolate(t, [24.48, 25.1], [0, 160], clamp)}px)` }}>
          {['g0', 'g20', 'g35', 'g10', 'g40', 'g30', 'g5', 'g15', 'g0'].map((g, i) => <img key={i} src={staticFile(`shots/${g}-social.jpg`)} style={{ width: 340, borderRadius: 16, boxShadow: '0 30px 60px -20px rgba(0,0,0,.8)', transform: `translateY(${i % 3 === 1 ? 120 : 0}px)` }} />)}
        </div>
        <Label text="Posts." at={24.5} />
      </>)}
      {cut(25.05, 26.35, <>
        <div style={{ position: 'absolute', left: 760, top: 130, width: 1040, borderRadius: 22, overflow: 'hidden', background: '#000', boxShadow: '0 60px 120px -30px rgba(0,0,0,.9)', border: '1px solid rgba(167,176,194,.2)' }}>
          <div style={{ position: 'relative', height: 585, overflow: 'hidden', background: '#041B2D' }}>
            <div style={{ position: 'absolute', inset: -200, background: `radial-gradient(40% 50% at ${40 + Math.sin(t * 2) * 12}% ${50 + Math.cos(t * 1.6) * 10}%, #0E7C86 0%, transparent 60%), radial-gradient(35% 45% at ${70 - Math.sin(t * 1.4) * 10}% 40%, #12507A 0%, transparent 65%), radial-gradient(30% 40% at 20% 80%, #0B3A55, transparent 70%)`, filter: 'blur(30px)' }} />
            <div style={{ position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, rgba(255,255,255,.03) 0 2px, transparent 2px 6px)' }} />
            {[['COLD WATER.', 25.1, 25.62], ['WARM PEOPLE.', 25.62, 26.05], ['SUNRISE SWIMS.', 26.05, 26.6]].map(([w, a, b], i) => {
              const p = prog(frame, a as number, 0.22), o = prog(frame, (b as number) - 0.08, 0.1, IN);
              return t >= (a as number) && t < (b as number) ? <div key={i} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', font: `700 ${112 - i * 6}px/1 ${F.display}`, letterSpacing: '-0.04em', color: i === 2 ? '#7FF5E6' : '#fff', transform: `scale(${1.25 - p * 0.25 + o * 0.1})`, opacity: p * (1 - o), filter: `blur(${(1 - p) * 12}px)` }}>{w}</div> : null;
            })}
            <div style={{ position: 'absolute', left: 36, top: 30, display: 'flex', alignItems: 'center', gap: 10, font: `700 22px ${F.display}`, color: '#fff', letterSpacing: '0.06em' }}><div style={{ width: 26, height: 26, borderRadius: 6, background: '#0E9AA7' }} />TIDEWELL</div>
            <div style={{ position: 'absolute', right: 36, top: 34, font: `500 15px ${F.mono}`, color: 'rgba(255,255,255,.7)' }}>REEL · 9:16 + 16:9</div>
          </div>
          <div style={{ height: 70, display: 'flex', alignItems: 'center', gap: 18, padding: '0 24px', background: '#0E1119' }}>
            <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 1l17 10L2 21z" fill={C.paper} /></svg>
            <div style={{ flex: 1, height: 6, borderRadius: 3, background: '#262C3C', position: 'relative' }}>
              <div style={{ position: 'absolute', inset: 0, width: `${interpolate(t, [25.05, 26.35], [8, 64], clamp)}%`, borderRadius: 3, background: `linear-gradient(90deg, ${C.aqua}, ${C.magenta})` }} />
            </div>
            <span style={{ font: `500 17px ${F.mono}`, color: C.mist }}>MP4 · 1080p</span>
          </div>
        </div>
        <Label text="Even video." at={25.08} />
      </>)}
    </AbsoluteFill>
  );
};

// ==================================================================================================== 7. ANY AI
const MODELS = ['DeepSeek', 'Qwen', 'Kimi', 'GLM', 'Llama', 'Mistral', 'Gemma', 'Nemotron', 'MiniMax', 'ERNIE', 'Gemini', 'Phi'];
const CLIENTS = [
  { name: 'Claude', ring: 0, at: 28.95 }, { name: 'ChatGPT', ring: 0, at: 29.8 }, { name: 'Cursor', ring: 0, at: 30.55 }, { name: 'Gemini', ring: 0 },
  { name: 'Copilot', ring: 1 }, { name: 'Codex', ring: 1 }, { name: 'DeepSeek', ring: 1 }, { name: 'Qwen', ring: 1 }, { name: 'Kimi', ring: 1 }, { name: 'Mistral', ring: 1 },
];
export const AnyAI: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const enter = prog(frame, 26.3, 0.4);
  const headOut = prog(frame, 27.95, 0.35, IN);
  const orbit = prog(frame, 28.3, 0.9, OUT);
  const spiral = prog(frame, 33.15, 0.85, IN);
  const all = prog(frame, 31.5, 0.5);
  const lens = useSpring(28.35, { damping: 14 });
  const angle0 = t * 0.32 + spiral * spiral * 6;
  const R = [{ rx: 470, ry: 190 }, { rx: 780, ry: 300 }];
  const cmd = '$ claude mcp add design-intelligence';
  const typed = Math.round(interpolate(t, [31.7, 32.7], [0, cmd.length], clamp));
  return (
    <AbsoluteFill style={{ opacity: enter }}>
      {/* model-name marquee */}
      <AbsoluteFill style={{ opacity: (1 - orbit * 0.7) * 0.9, transform: 'rotate(-6deg) scale(1.15)' }}>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} style={{ position: 'absolute', top: 40 + row * 175, whiteSpace: 'nowrap', font: `500 64px ${F.display}`, letterSpacing: '-0.02em', color: row % 2 ? 'rgba(167,176,194,.07)' : 'rgba(167,176,194,.11)', transform: `translateX(${(row % 2 ? -1 : 1) * (t - 26.3) * 90 - 600}px)` }}>
            {Array.from({ length: 3 }).map(() => MODELS.slice(row).concat(MODELS.slice(0, row)).join('  ·  ')).join('  ·  ')}
          </div>
        ))}
      </AbsoluteFill>
      <div style={{ position: 'absolute', width: '100%', top: 330, textAlign: 'center', font: `600 170px/0.95 ${F.display}`, letterSpacing: '-0.045em', color: C.paper, opacity: 1 - headOut, transform: `translateY(${-headOut * 120}px)`, filter: `blur(${headOut * 10}px)` }}>
        <Words text="Free models." at={26.45} /><br /><Words text="No keys." at={27.25} grad={['keys']} />
      </div>
      {/* orbits */}
      <Glow x={960} y={500} size={1200} color="rgba(90,92,255,.35)" opacity={orbit * (0.7 + all * 0.3)} />
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {R.map((r, i) => {
          const len = Math.PI * (r.rx + r.ry) * 1.02;
          return <ellipse key={i} cx={960} cy={500} rx={r.rx * (1 - spiral)} ry={r.ry * (1 - spiral)} fill="none" stroke={C.mist} strokeOpacity={0.22} strokeDasharray={len} strokeDashoffset={len * (1 - orbit)} transform={`rotate(${i ? 6 : -8} 960 500)`} />;
        })}
        {CLIENTS.map((c, k) => {
          const ring = CLIENTS.filter((x) => x.ring === c.ring);
          const idx = ring.indexOf(c);
          const a = angle0 * (c.ring ? 0.7 : 1) + (idx / ring.length) * Math.PI * 2;
          const r = R[c.ring]; const tilt = (c.ring ? 6 : -8) * Math.PI / 180;
          const ex = Math.cos(a) * r.rx * (1 - spiral), ey = Math.sin(a) * r.ry * (1 - spiral);
          const x = 960 + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = 500 + ex * Math.sin(tilt) + ey * Math.cos(tilt);
          const lit = Math.max(c.at ? prog(frame, c.at, 0.3) : 0, all);
          return lit > 0.02 ? <line key={k} x1={960} y1={500} x2={x} y2={y} stroke="url(#cgrad2)" strokeOpacity={lit * 0.7 * (1 - spiral)} strokeWidth={1.5} strokeDasharray="6 10" strokeDashoffset={-frame * 2} /> : null;
        })}
        <defs><linearGradient id="cgrad2" x1="0" x2="1"><stop offset="0" stopColor={C.aqua} /><stop offset=".5" stopColor={C.indigo} /><stop offset="1" stopColor={C.magenta} /></linearGradient></defs>
      </svg>
      {CLIENTS.map((c, k) => {
        const ring = CLIENTS.filter((x) => x.ring === c.ring);
        const idx = ring.indexOf(c);
        const a = angle0 * (c.ring ? 0.7 : 1) + (idx / ring.length) * Math.PI * 2;
        const r = R[c.ring]; const tilt = (c.ring ? 6 : -8) * Math.PI / 180;
        const ex = Math.cos(a) * r.rx * (1 - spiral), ey = Math.sin(a) * r.ry * (1 - spiral);
        const x = 960 + ex * Math.cos(tilt) - ey * Math.sin(tilt), y = 500 + ex * Math.sin(tilt) + ey * Math.cos(tilt);
        const depth = (Math.sin(a) + 1) / 2;
        const lit = Math.max(c.at ? prog(frame, c.at, 0.3) : 0, all);
        const show = prog(frame, 28.45 + k * 0.05, 0.4);
        return (
          <div key={k} style={{
            position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${(0.72 + depth * 0.35) * (1 + lit * 0.12) * show * (1 - spiral * 0.6)})`, zIndex: Math.round(depth * 10),
            padding: '14px 26px', borderRadius: 99, font: `500 30px ${F.body}`, color: C.paper, whiteSpace: 'nowrap', opacity: (0.45 + depth * 0.55) * show,
            background: lit > 0.5 ? 'rgba(20,22,40,.92)' : 'rgba(14,17,25,.8)', border: `1.5px solid ${lit > 0.5 ? 'transparent' : 'rgba(167,176,194,.25)'}`,
            backgroundImage: lit > 0.5 ? `linear-gradient(rgba(14,17,25,.95), rgba(14,17,25,.95)), linear-gradient(100deg, ${C.aqua}, ${C.indigo}, ${C.magenta})` : undefined,
            backgroundOrigin: 'border-box', backgroundClip: lit > 0.5 ? 'padding-box, border-box' : undefined,
            boxShadow: lit > 0.5 ? `0 0 40px rgba(90,92,255,${0.5 * lit})` : 'none',
          }}>{c.name}</div>
        );
      })}
      <div style={{ position: 'absolute', left: 960 - 95 * lens, top: 500 - 95 * lens, zIndex: 20 }}>
        <Lens size={Math.max(1, 190 * lens * (1 + spiral * 0.3))} tile={1} glow={0.8 + all * 0.4} spin={frame * 3} />
      </div>
      <div style={{ position: 'absolute', width: '100%', top: 900, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, opacity: prog(frame, 31.6, 0.4) * (1 - spiral) }}>
        <div style={{ padding: '16px 30px', borderRadius: 16, background: 'rgba(14,17,25,.9)', border: '1px solid rgba(167,176,194,.25)', font: `400 30px ${F.mono}`, color: C.paper, minWidth: 720 }}>
          <span style={{ color: C.aqua }}>{cmd.slice(0, Math.min(typed, 1))}</span>{cmd.slice(1, typed)}<span style={{ color: C.aqua, opacity: Math.floor(frame / 7) % 2 ? 1 : 0.2 }}>▍</span>
        </div>
        <Mono style={{ fontSize: 16 }}>MCP · REST · OpenAPI · function calling</Mono>
      </div>
    </AbsoluteFill>
  );
};

// ==================================================================================================== 8. SIGN
export const Sign: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const tile = prog(frame, 34.0, 0.7, INOUT);
  const ring = prog(frame, 34.1, 0.7, INOUT);
  const pupil = useSpring(34.35, { damping: 10 });
  const slide = prog(frame, 34.35, 0.7, INOUT);
  const word = 'Design Intelligence';
  const markX = interpolate(slide, [0, 1], [960 - 110, 960 - 777]);
  const fade = prog(frame, 41.2, 0.8, IN);
  return (
    <AbsoluteFill style={{ opacity: 1 - fade }}>
      <Contours draw={prog(frame, 34.0, 2.0)} opacity={0.35} hot={Math.floor(t * 5) % 26} />
      <Glow x={960} y={460} size={1400} color="rgba(90,92,255,.3)" opacity={ring} />
      {[0, 0.15].map((d, i) => {
        const p = prog(frame, 34.0 + d, 1.4, OUT);
        return <div key={i} style={{ position: 'absolute', left: 960 - 1300 * p, top: 450 - 1300 * p, width: 2600 * p, height: 2600 * p, borderRadius: '50%', border: `2px solid ${i ? C.magenta : C.aqua}`, opacity: (1 - p) * 0.7 }} />;
      })}
      <div style={{ position: 'absolute', left: markX, top: 450 - 110 }}>
        <Lens size={220} tile={tile} ring={ring} pupil={pupil} glow={0.6} spin={frame * 1.5} ringWidth={6} />
      </div>
      <div style={{ position: 'absolute', left: 960 - 777 + 260, top: 450 - 76, font: `600 152px/1 ${F.display}`, letterSpacing: '-0.035em', color: C.paper, whiteSpace: 'nowrap' }}>
        {word.split('').map((ch, i) => {
          const p = prog(frame, 34.45 + i * 0.03, 0.55);
          return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', opacity: p, transform: `translateY(${(1 - p) * 50}px)`, filter: `blur(${(1 - p) * 10}px)`, ...(i >= 7 ? gradText(frame) : {}) }}>{ch}</span>;
        })}
      </div>
      <div style={{ position: 'absolute', width: '100%', top: 640, textAlign: 'center', font: `500 58px ${F.display}`, letterSpacing: '-0.02em', color: C.mist }}>
        <Words text="Brief in." at={35.62} />{'  '}<span style={{ color: C.paper }}><Words text="Finished design out." at={36.42} grad={['Finished', 'design', 'out']} /></span>
      </div>
      <div style={{ position: 'absolute', width: '100%', top: 790, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 22 }}>
        <div style={{ padding: '18px 40px', borderRadius: 99, font: `500 36px ${F.mono}`, color: C.paper, border: '1.5px solid transparent', backgroundImage: `linear-gradient(${C.ink2}, ${C.ink2}), linear-gradient(100deg, ${C.aqua}, ${C.indigo}, ${C.magenta})`, backgroundOrigin: 'border-box', backgroundClip: 'padding-box, border-box', boxShadow: '0 0 60px rgba(90,92,255,.35)', opacity: prog(frame, 37.7, 0.5), transform: `translateY(${(1 - prog(frame, 37.7, 0.6)) * 30}px)` }}>
          di-studio.vercel.app
        </div>
        <Mono style={{ fontSize: 18, opacity: prog(frame, 38.2, 0.5) }}>Free · No API keys · Works with any AI</Mono>
      </div>
    </AbsoluteFill>
  );
};

// ======================================================================================================= HUD
export const Hud: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const o = interpolate(t, [3.2, 3.8, 33.4, 33.9], [0, 0.75, 0.75, 0], clamp);
  const acts = [[3, 'The usual way'], [10, 'Think'], [12.5, 'Direct'], [17.3, 'Check'], [22.5, 'Range'], [26.3, 'Any AI']] as const;
  const idx = acts.filter(([a]) => t >= a).length;
  const label = acts[Math.max(0, idx - 1)][1];
  return (
    <AbsoluteFill style={{ opacity: o, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 56, top: 44, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Lens size={30} tile={1} glow={0} ringWidth={8} />
        <Mono style={{ fontSize: 15, color: C.paper }}>Design Intelligence</Mono>
      </div>
      <div style={{ position: 'absolute', right: 56, top: 50 }}><Mono style={{ fontSize: 15 }}>{String(idx).padStart(2, '0')} / 06 · {label}</Mono></div>
      <div style={{ position: 'absolute', left: 56, right: 56, bottom: 40, height: 2, background: 'rgba(167,176,194,.15)' }}>
        <div style={{ width: `${(t / 42) * 100}%`, height: '100%', background: `linear-gradient(90deg, ${C.aqua}, ${C.indigo}, ${C.magenta})` }} />
      </div>
    </AbsoluteFill>
  );
};
