import React from 'react';
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { BRAND, blink, clamp, contrast, CUE, DARK, Dots, F, FrameLabel, IN, INOUT, LIGHT, Mark, OUT, prog, Redline, Rulers, s, Sel, Shot, T, Typed, useSpring, Words } from './kit';

export const Win: React.FC<{ from: number; to: number; children: React.ReactNode }> = ({ from, to, children }) => {
  const t = T(useCurrentFrame());
  return t >= from && t < to ? <>{children}</> : null;
};

const D = DARK;
const L = LIGHT;

// ===================================================================================================== 1. HOOK
const COLD = [
  { src: 'shots/n-corvid.jpg', name: 'Corvid Labs', kind: 'Website' },
  { src: 'shots/n-arena.jpg', name: 'Arena Esports', kind: 'Dashboard' },
  { src: 'shots/n-saffron.jpg', name: 'Saffron & Salt', kind: 'Website' },
];
const CW = 1440, CH = 810;

/** Cold open: three finished pages cut on the beat, then everything collapses back into one empty canvas. */
export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const t = T(frame);
  const idx = Math.min(COLD.length - 1, CUE.cold.filter((c) => t >= c).length - 1);
  const at = CUE.cold[idx];
  const settle = prog(frame, at, 0.45);
  const collapse = prog(frame, CUE.blank - 0.18, 0.22, IN);
  const flash = interpolate(frame, [s(at), s(at + 0.18)], [0.18, 0], clamp) + (t >= CUE.blank ? interpolate(frame, [s(CUE.blank), s(CUE.blank + 0.3)], [0.22, 0], clamp) : 0);
  const blank = t >= CUE.blank;
  const rulers = prog(frame, CUE.blank + 0.1, 1.1, INOUT);
  const cap = prog(frame, 2.3, 0.7);
  const leave = prog(frame, 3.6, 0.4, IN);
  const push = interpolate(frame, [s(CUE.blank), s(4)], [1, 1.06], clamp);
  const c = COLD[idx];
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${push * (1 - leave * 0.05)})` }}><Dots th={D} /></div>
      {!blank && (
        <div style={{ position: 'absolute', left: (1920 - CW) / 2, top: (1080 - CH) / 2 + 20, width: CW, height: CH, transform: `scale(${(1.05 - settle * 0.05) * (1 - collapse)})`, opacity: 1 - collapse * 0.6, transformOrigin: '50% 50%' }}>
          <div style={{ position: 'absolute', top: -40, left: 0, right: 0, display: 'flex', justifyContent: 'space-between' }}>
            <FrameLabel th={D} n={String(idx + 1).padStart(2, '0')} size={17}>{c.name}</FrameLabel>
            <span style={{ font: `500 17px ${F.mono}`, letterSpacing: '0.06em', textTransform: 'uppercase', color: D.measure }}>{c.kind} · 1440</span>
          </div>
          <Shot th={D} src={c.src} w={CW} h={CH} radius={4} />
          <Sel th={D} x={0} y={0} w={CW} h={CH} />
        </div>
      )}
      {blank && <div style={{ opacity: 1 - leave }}><Rulers th={D} p={rulers} /></div>}
      {blank && (
        <div style={{ position: 'absolute', left: 960 - 7, top: 540 - 90, width: 14, height: 180, borderRadius: 4, background: `linear-gradient(180deg, ${BRAND.aqua}, ${BRAND.indigo} 55%, ${BRAND.magenta})`, opacity: blink(frame, CUE.blank + 0.5), boxShadow: '0 0 60px rgba(90,92,255,.5)', transform: `scale(${push})` }} />
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', opacity: cap * (1 - leave) }}>
        <FrameLabel th={D} n="00" size={17}>untitled · 1440 × 900</FrameLabel>
      </div>
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash, pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};

// ===================================================================================================== 2. TENSION
const Slop: React.FC<{ w: number }> = ({ w }) => {
  const k = w / 320;
  return (
    <div style={{ width: w, height: w * 0.625, borderRadius: 8 * k, overflow: 'hidden', background: 'linear-gradient(135deg, #6d28d9, #4f46e5 45%, #db2777)', color: '#fff', fontFamily: 'Poppins, sans-serif', padding: 14 * k, boxSizing: 'border-box', textAlign: 'center' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9 * k, opacity: 0.85 }}><span>✨ AIFlow</span><span style={{ padding: `${2 * k}px ${8 * k}px`, borderRadius: 99, background: 'rgba(255,255,255,.2)' }}>Get Started 🚀</span></div>
      <div style={{ marginTop: 22 * k, fontSize: 21 * k, fontWeight: 700, lineHeight: 1.1 }}>Unlock the power of seamless AI</div>
      <div style={{ marginTop: 8 * k, fontSize: 9 * k, opacity: 0.8 }}>Empower your team with next-gen solutions.</div>
      <div style={{ display: 'flex', gap: 8 * k, marginTop: 18 * k }}>{['⚡ Fast', '🔒 Secure', '📈 Scalable'].map((c) => <div key={c} style={{ flex: 1, padding: 7 * k, borderRadius: 6 * k, background: 'rgba(255,255,255,.15)', fontSize: 8.5 * k, fontWeight: 600 }}>{c}</div>)}</div>
    </div>
  );
};

/** The same page, over and over. */
export const Tension: React.FC = () => {
  const frame = useCurrentFrame();
  const COLS = 5, ROWS = 3, W = 300, GX = 340, GY = 248;
  const ox = 960 - ((COLS - 1) * GX) / 2, oy = 520 - ((ROWS - 1) * GY) / 2;
  const zoom = interpolate(frame, [s(4), s(9.4)], [1.12, 0.98], clamp);
  const collapse = prog(frame, CUE.collapse, 0.55, IN);
  const strike = prog(frame, CUE.strike - 1.4, 0.6, INOUT);
  const lines = [['Same template.', 7.05], ['Same gradient.', 7.95], ['Same guess.', 8.95]] as const;
  const cursor = prog(frame, CUE.collapse + 0.35, 0.25);
  return (
    <AbsoluteFill>
      <Dots th={D} />
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${zoom})`, transformOrigin: '960px 520px' }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const c = i % COLS, r = Math.floor(i / COLS);
          const order = (r * 7 + c * 3) % (COLS * ROWS);
          const p = prog(frame, CUE.slopGrid + order * 0.1, 0.45);
          const x = ox + c * GX, y = oy + r * GY;
          const cx = x + (960 - x) * collapse, cy = y + (520 - y) * collapse;
          return (
            <div key={i} style={{ position: 'absolute', left: cx - W / 2, top: cy - (W * 0.625) / 2, opacity: p * (1 - collapse), transform: `scale(${(0.9 + p * 0.1) * (1 - collapse * 0.8)})` }}>
              <div style={{ position: 'absolute', top: -26, left: 0 }}><FrameLabel th={D} size={12}>page-{String(i + 1).padStart(2, '0')}</FrameLabel></div>
              <Slop w={W} />
            </div>
          );
        })}
      </div>
      <div style={{ opacity: strike * (1 - collapse) }}>
        <Redline th={D} x={ox - W / 2} y={oy - (W * 0.625) / 2 - 64} w={strike * ((COLS - 1) * GX + W)} label="15 pages · 1 idea" />
      </div>
      {lines.map(([text, at], i) => {
        const p = prog(frame, at, 0.35), o = prog(frame, at + 0.85, 0.2, IN);
        const last = i === lines.length - 1;
        return (
          <div key={text} style={{ position: 'absolute', left: 0, right: 0, top: 455, textAlign: 'center', opacity: p * (last ? 1 - collapse : 1 - o), transform: `scale(${0.96 + p * 0.04})` }}>
            <span style={{ padding: '18px 38px', borderRadius: 14, background: 'rgba(7,8,15,.86)', boxShadow: `0 0 0 1px ${D.lineStrong}`, font: `600 92px ${F.sans}`, letterSpacing: '-0.05em', color: D.text }}>{text}</span>
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 953, top: 430, width: 14, height: 180, borderRadius: 4, background: `linear-gradient(180deg, ${BRAND.aqua}, ${BRAND.indigo} 55%, ${BRAND.magenta})`, opacity: cursor, boxShadow: '0 0 60px rgba(90,92,255,.5)' }} />
    </AbsoluteFill>
  );
};

// ===================================================================================================== 3. TURN
/** The cursor opens into the mark. */
export const Turn: React.FC = () => {
  const frame = useCurrentFrame();
  const open = useSpring(CUE.mark, { damping: 15, stiffness: 120 });
  const flash = interpolate(frame, [s(CUE.mark), s(CUE.mark + 0.5)], [0.5, 0], clamp);
  const lift = prog(frame, CUE.wordmark, 0.8);
  const leave = prog(frame, 13.35, 0.65, INOUT);
  const size = 360 - lift * 90;
  return (
    <AbsoluteFill>
      <Dots th={D} />
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% 45%, rgba(90,92,255,${0.25 * open}), transparent 45%)` }} />
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: flash * 0.2 }} />
      <div style={{ position: 'absolute', left: 960 - size / 2 + leave * -360, top: 540 - size / 2 - lift * 120 + leave * -40, opacity: 1 - leave, transform: `scale(${1 - leave * 0.5})` }}>
        <Mark size={size} open={open} cursor={1 - open} />
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center', opacity: 1 - leave }}>
        <div style={{ font: `600 132px ${F.sans}`, letterSpacing: '-0.05em', color: D.text, lineHeight: 1 }}>
          <Words text="Design Intelligence" at={CUE.wordmark} stagger={0.12} />
        </div>
        <div style={{ marginTop: 34, font: `500 56px ${F.sans}`, letterSpacing: '-0.035em', color: D.muted }}>
          <Words text="decides first." at={11.95} stagger={0.1} />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ===================================================================================================== 4+5. THINK and BUILD
const KILN = { brief: 'Kiln, a pottery studio in Lisbon. Beginner wheel classes, open studio evenings, glaze nights. Warm and hands-on.', palette: ['#F7F4EF', '#9A523C', '#FFF4F1', '#211F1C'] };
type Box = [number, number, number, number, string?];
const KILN_FRAMES: Box[] = [[3, 0, 94, 5.5, 'Nav'], [8, 20.5, 16, 1.8], [8, 24.5, 26, 8, 'H1'], [8, 34, 40, 8], [8, 44.5, 28, 8], [8, 57.5, 48, 2.6], [8, 61.5, 48, 2.6], [8, 71, 11, 5, 'CTA'], [20, 71, 9.5, 5], [8, 83, 9, 8, 'Stat'], [21, 83, 9, 8], [34, 83, 9, 8], [64, 37, 28, 55, 'Image']];

const WX = 140, WY = 116, WW = 1640, WH = 870, TOP = 66, INSP = 420;
const STAGE_W = WW - INSP, STAGE_H = WH - TOP;
const BOARD_H = 675;

/** A design canvas: the brief goes in, decisions come out, the page is drawn, rendered and checked. */
export const Canvas: React.FC = () => {
  const frame = useCurrentFrame();
  const t = T(frame);
  const enter = prog(frame, 13.75, 0.7);
  const leave = prog(frame, 27.6, 0.4, IN);
  const push = interpolate(frame, [s(14), s(28)], [1, 1.035], clamp);

  // Board width: 1440, then 820, then 390 (at 0.75 scale), then back.
  const [w1, w2, w3] = CUE.widths;
  const bw = interpolate(t, [w1 - 0.1, w1 + 0.5, w2 - 0.1, w2 + 0.5, w3 - 0.1, w3 + 0.5, 27.0, 27.5], [1080, 615, 615, 292.5, 292.5, 292.5, 292.5, 1080], { ...clamp, easing: INOUT });
  const bx = WX + (STAGE_W - bw) / 2;
  const by = WY + TOP + (STAGE_H - BOARD_H) / 2 + 8;
  const shot = t < w2 + 0.2 ? (t < w1 + 0.2 ? 'desktop' : 'tablet') : 'mobile';
  const widthLabel = t < w1 + 0.3 ? 1440 : t < w2 + 0.3 ? 820 : t < 27.2 ? 390 : 1440;

  const grid = prog(frame, CUE.grid, 0.5) * (1 - prog(frame, CUE.render, 0.4));
  const wireIdx = Math.floor((t - CUE.wireStart) / CUE.wireStep);
  const wireOn = t >= CUE.wireStart && t < CUE.render;
  const render = prog(frame, CUE.render, 1.0, INOUT);
  const scan = interpolate(t, [CUE.scan, CUE.scan + 1.2], [0, 1], clamp);
  const cur = wireOn && wireIdx >= 0 && wireIdx < KILN_FRAMES.length ? KILN_FRAMES[wireIdx] : null;
  const ratio = contrast(KILN.palette[3], KILN.palette[0]);
  const done = t >= CUE.checks[2] + 0.2;
  const status = done ? 'Checked' : t >= CUE.render ? 'Building' : 'Thinking';

  const rows: [string, React.ReactNode, number][] = [
    ['Direction', 'Editorial warmth', CUE.rows[0]],
    ['Palette', <span key="p" style={{ display: 'flex', gap: 8 }}>{KILN.palette.map((c) => <i key={c} style={{ width: 34, height: 34, borderRadius: 7, background: c, boxShadow: `inset 0 0 0 1px ${D.lineStrong}` }} />)}</span>, CUE.rows[1]],
    ['Type', 'Fraunces + Inter', CUE.rows[2]],
    ['Layout', 'Split hero · 12 col', CUE.grid],
  ];
  const checks: [string, string, number][] = [
    ['Text contrast', `${ratio.toFixed(1)}:1`, CUE.checks[0]],
    ['Widths', '390 · 820 · 1440', CUE.checks[1]],
    ['Layout issues', '0', CUE.checks[2]],
  ];

  return (
    <AbsoluteFill>
      <Dots th={D} />
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${push}) translateY(${(1 - enter) * 60}px)`, opacity: enter * (1 - leave), transformOrigin: '960px 540px' }}>
        {/* window */}
        <div style={{ position: 'absolute', left: WX, top: WY, width: WW, height: WH, borderRadius: 20, background: D.surface, boxShadow: `0 0 0 1px ${D.lineStrong}, ${D.shadow}`, overflow: 'hidden' }}>
          <div style={{ height: TOP, display: 'flex', alignItems: 'center', gap: 20, padding: '0 22px', borderBottom: `1px solid ${D.line}` }}>
            <div style={{ display: 'flex', gap: 8 }}>{[0, 1, 2].map((i) => <i key={i} style={{ width: 12, height: 12, borderRadius: 6, background: D.raised }} />)}</div>
            <span style={{ font: `500 16px ${F.mono}`, letterSpacing: '0.04em', color: D.muted, whiteSpace: 'nowrap' }}>Kiln / Home</span>
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, height: 42, padding: '0 14px 0 8px', borderRadius: 11, border: `1px solid ${D.line}`, background: D.canvas, overflow: 'hidden' }}>
              <span style={{ padding: '4px 9px', borderRadius: 6, background: D.accentSoft, color: D.accent, font: `500 13px ${F.mono}`, letterSpacing: '0.06em' }}>BRIEF</span>
              <Typed text={KILN.brief} from={CUE.typeStart} to={CUE.typeEnd} caret={D.accent} style={{ font: `400 19px ${F.sans}`, color: '#D3D8E4', whiteSpace: 'nowrap' }} />
            </div>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, minWidth: 128, justifyContent: 'center', padding: '7px 14px', borderRadius: 99, background: done ? 'rgba(43,245,216,.12)' : D.accentSoft, color: done ? D.verified : D.accent, font: `500 15px ${F.mono}`, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              <i style={{ width: 8, height: 8, borderRadius: 4, background: 'currentColor', opacity: done ? 1 : 0.35 + 0.65 * blink(frame, 14) }} />{status}
            </span>
          </div>
          <div style={{ position: 'absolute', left: 0, top: TOP, width: STAGE_W, height: STAGE_H, background: `radial-gradient(circle at 1px 1px, ${D.dot} 1px, transparent 0) 0 0 / 22px 22px, ${D.well}` }} />
          {/* inspector */}
          <div style={{ position: 'absolute', left: STAGE_W, top: TOP, width: INSP, bottom: 0, borderLeft: `1px solid ${D.line}`, padding: '20px 28px', display: 'flex', flexDirection: 'column' }}>
            {rows.map(([k, v, at]) => {
              const p = prog(frame, at, 0.5);
              return (
                <div key={k} style={{ padding: '18px 0', borderBottom: `1px solid ${D.line}`, opacity: 0.18 + p * 0.82, transform: `translateX(${(1 - p) * 10}px)` }}>
                  <div style={{ font: `500 13px ${F.mono}`, letterSpacing: '0.08em', textTransform: 'uppercase', color: D.faint, marginBottom: 9 }}>{k}</div>
                  <div style={{ font: `500 23px ${F.sans}`, letterSpacing: '-0.01em', color: D.text }}>{v}</div>
                </div>
              );
            })}
            <div style={{ marginTop: 'auto', paddingBottom: 6 }}>
              <div style={{ font: `500 13px ${F.mono}`, letterSpacing: '0.08em', textTransform: 'uppercase', color: D.faint, marginBottom: 14 }}>Checks</div>
              {checks.map(([k, v, at]) => {
                const p = prog(frame, at, 0.3);
                return (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 0', font: `400 20px ${F.sans}`, color: p > 0.5 ? D.text : D.faint }}>
                    <span style={{ width: 22, height: 22, borderRadius: 11, display: 'grid', placeItems: 'center', background: `rgba(43,245,216,${0.16 * p})`, transform: `scale(${0.6 + p * 0.4})` }}>
                      <svg width="14" height="14" viewBox="0 0 16 16" style={{ opacity: p }}><path d="M3 8.5l3 3 7-7" fill="none" stroke={D.verified} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    {k}
                    <b style={{ marginLeft: 'auto', font: `500 17px ${F.mono}`, color: p > 0.5 ? D.verified : D.faint }}>{v}</b>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* board */}
        <Redline th={{ ...D, canvas: D.well }} x={bx} y={by - 30} w={bw} label={`${widthLabel}`} o={prog(frame, CUE.grid - 0.4, 0.5)} />
        <div style={{ position: 'absolute', left: bx, top: by, width: bw, height: BOARD_H, background: D.surface, boxShadow: `0 0 0 1px ${D.lineStrong}`, overflow: 'hidden', borderRadius: bw < 400 ? 22 : 3 }}>
          {/* columns */}
          <div style={{ position: 'absolute', inset: '0 6%', display: 'grid', gridTemplateColumns: 'repeat(12, 1fr)', gap: '1.6%', opacity: grid }}>
            {Array.from({ length: 12 }, (_, i) => <i key={i} style={{ background: 'rgba(242,77,247,.09)', borderLeft: '1px solid rgba(242,77,247,.25)', borderRight: '1px solid rgba(242,77,247,.25)' }} />)}
          </div>
          {/* status while it thinks */}
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', font: `500 20px ${F.mono}`, letterSpacing: '0.04em', color: D.faint, opacity: prog(frame, 14.4, 0.4) * (1 - prog(frame, CUE.grid, 0.3)) }}>
            <span>{t < CUE.rows[0] ? 'reading the brief' : t < CUE.rows[2] + 0.2 ? 'choosing a direction' : 'setting the grid'}<span style={{ opacity: blink(frame, 14) }}>_</span></span>
          </div>
          {/* wireframe */}
          <div style={{ position: 'absolute', inset: 0, opacity: 1 - render }}>
            {KILN_FRAMES.map(([x, y, w, h], i) => {
              const p = t < CUE.wireStart ? 0 : prog(frame, CUE.wireStart + i * CUE.wireStep, 0.35);
              return <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, border: '1.5px solid rgba(205,140,118,.85)', background: 'rgba(154,82,60,.2)', borderRadius: 3, opacity: p, transform: `scale(${0.94 + p * 0.06})`, transformOrigin: 'top left' }} />;
            })}
          </div>
          {/* render */}
          {(['desktop', 'tablet', 'mobile'] as const).map((k) => (
            <img key={k} src={staticFile(`shots/kiln-${k}.jpg`)} style={{ position: 'absolute', left: 0, top: 0, width: '100%', clipPath: `inset(0 0 ${(1 - render) * 100}% 0)`, opacity: shot === k ? 1 : 0 }} />
          ))}
          {/* scan */}
          {scan > 0 && scan < 1 && <div style={{ position: 'absolute', left: 0, right: 0, top: `${scan * 100}%`, height: 3, background: D.verified, boxShadow: `0 0 30px 6px rgba(43,245,216,.45)` }} />}
        </div>
        {cur && <Sel th={D} x={bx + (cur[0] / 100) * bw} y={by + (cur[1] / 100) * BOARD_H} w={(cur[2] / 100) * bw} h={(cur[3] / 100) * BOARD_H} name={cur[4] ?? 'Frame'} size={`${Math.round((cur[2] / 100) * 1440)} × ${Math.round((cur[3] / 100) * 900)}`} />}
        {cur && (
          <div style={{ position: 'absolute', left: bx + ((cur[0] + cur[2]) / 100) * bw - 4, top: by + ((cur[1] + cur[3]) / 100) * BOARD_H - 4, display: 'flex', alignItems: 'flex-start', gap: 3 }}>
            <svg width="26" height="26" viewBox="0 0 16 16"><path d="M1 1l5 14 2-6 6-2z" fill={D.accent} stroke="#fff" strokeWidth="1.1" strokeLinejoin="round" /></svg>
            <span style={{ marginTop: 18, padding: '3px 8px', borderRadius: 5, background: D.accent, color: '#fff', font: `500 13px ${F.mono}` }}>DI</span>
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

// ===================================================================================================== 6. RANGE (light)
type Board = { src: string; ar: number; label: string; meta: string };
const ROW_GAP = 48;
// Four rows of finished work. Websites are cropped to their first screen; the anchor (row 3) is where the camera starts.
const ROWS: { y: number; h: number; drift: number; items: Board[] }[] = [
  { y: -1210, h: 480, drift: -70, items: [
    { src: 'shots/n-paloma.jpg', ar: 0.8, label: 'Paloma', meta: 'Post · 4:5' },
    { src: 'shots/n-hollowmoon.jpg', ar: 0.707, label: 'Hollow Moon', meta: 'Poster' },
    { src: 'shots/n-durable.jpg', ar: 16 / 9, label: 'Greenloop', meta: 'Deck · 16:9' },
    { src: 'shots/n-midnight.jpg', ar: 1, label: 'Midnight Drive', meta: 'Cover · 1:1' },
    { src: 'shots/n-marathon.jpg', ar: 0.707, label: 'Marathon de Paris', meta: 'Poster' },
    { src: 'shots/n-blackholes.jpg', ar: 16 / 9, label: 'Byte Size Science', meta: 'Thumbnail' },
    { src: 'shots/n-bauhaus.jpg', ar: 0.8, label: 'Bauhaus Now', meta: 'Carousel · 4:5' },
  ] },
  { y: -640, h: 560, drift: 70, items: [
    { src: 'shots/w-monolith.jpg', ar: 1.6, label: 'Monolith', meta: 'Website' },
    { src: 'shots/n-parallax.jpg', ar: 1.6, label: 'Parallax', meta: 'Website' },
    { src: 'shots/w-kinetica.jpg', ar: 1.6, label: 'Kinetica', meta: 'Website' },
    { src: 'shots/n-packaging.jpg', ar: 1.6, label: 'Kelpie', meta: 'Website' },
    { src: 'shots/w-strata.jpg', ar: 1.6, label: 'Strata', meta: 'Website' },
  ] },
  { y: 0, h: 560, drift: -50, items: [
    { src: 'shots/n-newwall.jpg', ar: 9 / 16, label: 'Apex Climbing', meta: '9:16' },
    { src: 'shots/n-corvid.jpg', ar: 1.6, label: 'Corvid Labs', meta: 'Website' },
    { src: 'shots/n-saffron.jpg', ar: 1.6, label: 'Saffron & Salt', meta: 'Website' },
    { src: 'shots/w-sable.jpg', ar: 1.6, label: 'Sable', meta: 'Website' },
    { src: 'shots/w-opal.jpg', ar: 1.6, label: 'Opal', meta: 'Website' },
    { src: 'shots/n-winterspa.jpg', ar: 9 / 16, label: 'Solace Spa', meta: '9:16' },
  ] },
  { y: 650, h: 480, drift: 70, items: [
    { src: 'shots/n-beacon.jpg', ar: 1.6, label: 'Beacon Retail', meta: 'Dashboard' },
    { src: 'shots/n-future.jpg', ar: 0.8, label: 'Hyperloop Talks', meta: 'Post · 4:5' },
    { src: 'shots/n-gearcar.jpg', ar: 16 / 9, label: 'Gear Garage', meta: 'Thumbnail' },
    { src: 'shots/n-longtable.jpg', ar: 1, label: 'The Long Table', meta: 'Cover · 1:1' },
    { src: 'shots/n-arena.jpg', ar: 1.6, label: 'Arena Esports', meta: 'Dashboard' },
    { src: 'shots/n-loopbikes.jpg', ar: 0.8, label: 'Loop Bikes', meta: 'Post · 4:5' },
    { src: 'shots/n-discovery.jpg', ar: 1.6, label: 'Rally', meta: 'Web app' },
  ] },
];
const ANCHOR = { row: 2, item: 1 };
const rowWidth = (r: (typeof ROWS)[number]) => r.items.reduce((a, b) => a + Math.round(b.ar * r.h), 0) + (r.items.length - 1) * ROW_GAP;
// The anchor board sits at x = 0; every row is centred on the anchor row's centre.
const ANCHOR_X = ROWS[ANCHOR.row].items.slice(0, ANCHOR.item).reduce((a, b) => a + Math.round(b.ar * ROWS[ANCHOR.row].h) + ROW_GAP, 0);
const MID_X = rowWidth(ROWS[ANCHOR.row]) / 2 - ANCHOR_X;
const MID_Y = (ROWS[0].y + ROWS[ROWS.length - 1].y + ROWS[ROWS.length - 1].h) / 2 + 70; // leaves room for the pill
const AW = Math.round(1.6 * ROWS[ANCHOR.row].h), AH = ROWS[ANCHOR.row].h;
const BOARDS = ROWS.flatMap((r, ri) => {
  let x = MID_X - rowWidth(r) / 2;
  return r.items.map((b, i) => {
    const w = Math.round(b.ar * r.h);
    const out = { ...b, x, y: r.y, w, h: r.h, row: ri, anchor: ri === ANCHOR.row && i === ANCHOR.item };
    x += w + ROW_GAP;
    return out;
  });
});

/** The theme flips to light; the camera pulls out over everything DI made while each row drifts at its own pace. */
export const Range: React.FC = () => {
  const frame = useCurrentFrame();
  const t = T(frame);
  const zoom = interpolate(t, [CUE.flipLight, 30.0, 32.6, 34], [1.04, 0.68, 0.385, 0.37], { ...clamp, easing: INOUT });
  const cx = interpolate(t, [CUE.flipLight, 32.6], [AW / 2, MID_X], { ...clamp, easing: INOUT });
  const cy = interpolate(t, [CUE.flipLight, 32.6], [AH / 2, MID_Y], { ...clamp, easing: INOUT });
  const drift = interpolate(t, [CUE.flipLight, 34], [0, 1], clamp);
  const pill = prog(frame, 32.5, 0.5);
  return (
    <AbsoluteFill style={{ background: L.canvas }}>
      <Dots th={L} scale={zoom} x={960 - cx * zoom} y={540 - cy * zoom} fade={false} />
      <div style={{ position: 'absolute', left: 960 - cx * zoom, top: 540 - cy * zoom, transform: `scale(${zoom})`, transformOrigin: '0 0' }}>
        {BOARDS.map((b, i) => {
          // Boards arrive outward from the anchor, nearest first.
          const dist = Math.hypot(b.x + b.w / 2 - AW / 2, b.y + b.h / 2 - AH / 2);
          const p = b.anchor ? 1 : prog(frame, CUE.boards + dist / 2600, 0.7);
          const dx = ROWS[b.row].drift * drift * (b.anchor ? 0 : 1);
          return (
            <div key={i} style={{ position: 'absolute', left: b.x + dx, top: b.y, opacity: p, transform: `translateY(${(1 - p) * 40}px) scale(${0.94 + 0.06 * p})`, transformOrigin: '50% 100%' }}>
              <div style={{ position: 'absolute', top: -40, left: 0, display: 'flex', justifyContent: 'space-between', width: b.w, gap: 12 }}>
                <FrameLabel th={L} size={22}>{b.label}</FrameLabel>
                {b.w > 300 && <span style={{ font: `500 22px ${F.mono}`, color: L.measure, whiteSpace: 'nowrap' }}>{b.meta}</span>}
              </div>
              <Shot th={L} src={b.src} w={b.w} h={b.h} radius={8} style={{ position: 'relative' }} />
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 40, textAlign: 'center', opacity: pill, transform: `translateY(${(1 - pill) * 16}px)` }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '18px 30px', borderRadius: 99, background: L.surface, boxShadow: `0 0 0 1px ${L.lineStrong}, ${L.shadow}`, font: `500 30px ${F.sans}`, letterSpacing: '-0.02em', color: L.text }}>
          <i style={{ width: 14, height: 14, borderRadius: 7, background: L.verified, boxShadow: '0 0 0 6px rgba(0,128,109,.15)' }} />
          Designed, not templated
        </span>
      </div>
    </AbsoluteFill>
  );
};

// ===================================================================================================== 7. ANY AI (light)
const PLACES = ['Chat apps', 'Code editors', 'Terminals', 'Agents'];
const STEPS: [string, string, number][] = [['Direction', 'Editorial warmth', 36.5], ['Type', 'Fraunces + Inter', 36.85], ['Checked at', '390 · 820 · 1440', 37.2]];

/** DI working inside a generic AI assistant: a brief goes in, decisions and a finished page come back. */
export const AnyAI: React.FC = () => {
  const frame = useCurrentFrame();
  const enter = prog(frame, 33.95, 0.6);
  const leave = prog(frame, 39.15, 0.35, IN);
  const reply = prog(frame, 36.05, 0.4);
  const card = prog(frame, 37.55, 0.6);
  const X = 300, Y = 236, W = 1320, H = 530;
  return (
    <AbsoluteFill style={{ background: L.canvas }}>
      <Dots th={L} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 96, textAlign: 'center', opacity: 1 - leave }}>
        <div style={{ font: `600 76px ${F.sans}`, letterSpacing: '-0.05em', color: L.text }}><Words text="Inside the AI you already use." at={34.25} stagger={0.08} /></div>
      </div>
      <div style={{ position: 'absolute', left: X, top: Y, width: W, height: H, borderRadius: 20, background: L.surface, boxShadow: `0 0 0 1px ${L.lineStrong}, ${L.shadow}`, opacity: enter * (1 - leave), transform: `translateY(${(1 - enter) * 40}px)`, overflow: 'hidden' }}>
        <div style={{ height: 52, display: 'flex', alignItems: 'center', gap: 8, padding: '0 20px', borderBottom: `1px solid ${L.line}` }}>
          {[0, 1, 2].map((i) => <i key={i} style={{ width: 11, height: 11, borderRadius: 6, background: L.raised }} />)}
          <span style={{ margin: '0 auto', font: `500 15px ${F.mono}`, letterSpacing: '0.06em', textTransform: 'uppercase', color: L.faint }}>Your AI assistant</span>
          <span style={{ width: 49 }} />
        </div>
        <div style={{ padding: '30px 40px', display: 'grid', gap: 26 }}>
          {/* the brief */}
          <div style={{ justifySelf: 'end', maxWidth: 820, padding: '16px 22px', borderRadius: '18px 18px 4px 18px', background: L.accentSoft, color: L.text, font: `400 25px ${F.sans}`, letterSpacing: '-0.01em', opacity: prog(frame, 34.45, 0.3) }}>
            <Typed text="Design a landing page for Kiln, a pottery studio in Lisbon." from={34.6} to={35.75} caret={frame < s(36.0) ? L.accent : undefined} />
          </div>
          {/* the answer */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 520px', gap: 36, alignItems: 'start', opacity: reply, transform: `translateY(${(1 - reply) * 14}px)` }}>
            <div style={{ display: 'grid', gap: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Mark size={38} square={L.text} />
                <span style={{ font: `600 22px ${F.sans}`, letterSpacing: '-0.02em', color: L.text }}>Design Intelligence</span>
              </div>
              {STEPS.map(([k, v, at]) => {
                const p = prog(frame, at, 0.35);
                return (
                  <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 14, opacity: p, transform: `translateX(${(1 - p) * 10}px)`, font: `400 23px ${F.sans}`, color: L.muted }}>
                    <span style={{ width: 26, height: 26, borderRadius: 13, display: 'grid', placeItems: 'center', background: 'rgba(0,128,109,.12)' }}>
                      <svg width="15" height="15" viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7" fill="none" stroke={L.verified} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                    </span>
                    {k}<b style={{ font: `500 21px ${F.mono}`, color: L.text, fontWeight: 500 }}>{v}</b>
                  </div>
                );
              })}
            </div>
            <div style={{ position: 'relative', height: 325, opacity: card, transform: `translateY(${(1 - card) * 24}px) scale(${0.97 + card * 0.03})` }}>
              <Shot th={L} src="shots/kiln-desktop.jpg" w={520} h={325} radius={10} />
              <div style={{ position: 'absolute', left: 12, bottom: 12, padding: '6px 12px', borderRadius: 8, background: 'rgba(255,255,255,.92)', boxShadow: `0 0 0 1px ${L.line}`, font: `500 14px ${F.mono}`, letterSpacing: '0.06em', textTransform: 'uppercase', color: L.text }}>Kiln · Home</div>
            </div>
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 846, display: 'flex', justifyContent: 'center', gap: 18, opacity: 1 - leave }}>
        {PLACES.map((c, i) => {
          const p = prog(frame, CUE.clients + 1.3 + i * 0.12, 0.45);
          return <span key={c} style={{ padding: '14px 28px', borderRadius: 99, background: L.surface, boxShadow: `0 0 0 1px ${L.lineStrong}`, font: `500 28px ${F.sans}`, letterSpacing: '-0.02em', color: L.text, opacity: p, transform: `translateY(${(1 - p) * 20}px)` }}>{c}</span>;
        })}
      </div>
    </AbsoluteFill>
  );
};

// ===================================================================================================== 8. SIGN
export const Sign: React.FC = () => {
  const frame = useCurrentFrame();
  const opened = useSpring(CUE.lockup + 0.1, { damping: 16, stiffness: 110 });
  // The bookend: the tagline leaves, the wordmark folds away, and the mark closes back into the cursor it opened from.
  const tagOut = prog(frame, CUE.close, 0.45, IN);
  const fold = prog(frame, CUE.close + 0.25, 0.65, INOUT);
  const travel = prog(frame, CUE.close + 0.35, 0.85, INOUT);
  const shut = prog(frame, CUE.close + 1.0, 0.5, INOUT);
  const open = opened * (1 - shut);
  const word = prog(frame, CUE.lockup + 0.45, 0.8) * (1 - fold);
  const tag = prog(frame, CUE.tagline, 0.8);
  const tag2 = prog(frame, CUE.tagline + 0.45, 0.8);
  const chip = prog(frame, CUE.tagline + 1.1, 0.7);
  const M = 168;
  const GAP = 34 * (1 - fold);
  const scale = 1 + travel * 0.75;
  // Layout, top to bottom: lockup, two-line tagline, chip. The block sits on the frame's centre line.
  const LOCK = 232;
  const top = LOCK + travel * (540 - M / 2 - LOCK);
  const cursorBlink = frame >= s(CUE.close + 1.5) ? blink(frame, CUE.close + 1.5) : 1;
  // Centring without measuring: the row is only as wide as the mark, the gap and the full wordmark, and sits on the
  // centre line (left 50%, -50%). While the wordmark is hidden, the row slides right by half of what is hidden, which is
  // (row - mark) / 2, so the mark alone is centred; as the word wipes in, the lockup grows out evenly to both sides.
  // translateX percentages are of the row's own width, so this holds for any font metrics.
  const hidden = 1 - word;
  // The mark's square starts 19/128 into its box; pull the full lockup left by half of that so its ink is centred too.
  const shift = `calc(-50% + ${hidden * 50}% - ${hidden * (M / 2) + word * ((19 / 128) * M) / 2}px)`;
  return (
    <AbsoluteFill style={{ background: D.canvas }}>
      <Dots th={D} />
      <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at 50% ${46 + travel * 4}%, rgba(90,92,255,${0.22 * Math.max(open, 0.35)}), transparent 42%)` }} />
      <div style={{ position: 'absolute', left: '50%', top, display: 'flex', alignItems: 'center', gap: GAP, transform: `translateX(${shift})`, whiteSpace: 'nowrap' }}>
        <Mark size={M} open={open} cursor={(1 - open) * cursorBlink} style={{ flex: 'none', transform: `translateX(${-travel * (11 / 128) * M * scale}px) scale(${scale})` }} />
        <div
          style={{
            font: `600 108px ${F.sans}`, letterSpacing: '-0.05em', color: D.text, lineHeight: 1,
            // The mask only paints inside this box. lineHeight 1 leaves the tails of the g's below it, so they were cut
            // off; the bottom padding gives them room and the negative margin keeps the lockup where it was. The extra
            // right padding does the same for the optical edge of the last letter.
            paddingRight: '0.05em', marginRight: '-0.05em', paddingBottom: '0.24em', marginBottom: '-0.24em', paddingTop: '0.04em', marginTop: '-0.04em',
            opacity: Math.min(1, word * 1.6),
            // A soft edge, not a hard cut: the word comes out of the mark like ink through a feathered gate.
            WebkitMaskImage: `linear-gradient(90deg, #000 ${word * 112 - 12}%, transparent ${word * 112}%)`,
            maskImage: `linear-gradient(90deg, #000 ${word * 112 - 12}%, transparent ${word * 112}%)`,
            filter: `blur(${hidden * 6}px)`,
          }}
        >
          Design Intelligence
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 502, textAlign: 'center', font: `600 104px ${F.sans}`, letterSpacing: '-0.055em', lineHeight: 1.02, opacity: 1 - tagOut, filter: `blur(${tagOut * 8}px)` }}>
        <div style={{ color: D.text, opacity: tag, transform: `translateY(${(1 - tag) * 22}px)`, filter: `blur(${(1 - tag) * 8}px)` }}>Brief in.</div>
        <div style={{ color: D.muted, opacity: tag2, transform: `translateY(${(1 - tag2) * 22}px)`, filter: `blur(${(1 - tag2) * 8}px)`, paddingBottom: '0.22em', marginBottom: '-0.22em' }}>Finished design out.</div>
      </div>
      {/* The same chip the landing page opens with, so the film ends where the site begins. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 760, display: 'flex', justifyContent: 'center', opacity: chip * (1 - tagOut), transform: `translateY(${(1 - chip) * 14}px)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 32px 16px 24px', borderRadius: 999, background: 'rgba(17,19,30,.72)', boxShadow: `0 0 0 1px ${D.lineStrong}`, font: `400 30px ${F.mono}`, color: D.muted, letterSpacing: '0.01em' }}>
          <span style={{ width: 14, height: 14, borderRadius: 7, background: D.verified, boxShadow: `0 0 0 5px rgba(43,245,216,.16)` }} />
          Free models · No API keys
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ===================================================================================================== theme wipes + HUD
/** A circle that grows from (x, y) and reveals the next theme. Used for the light and dark flips. */
export const Wipe: React.FC<{ at: number; x: number; y: number; children: React.ReactNode }> = ({ at, x, y, children }) => {
  const frame = useCurrentFrame();
  const p = prog(frame, at, 0.75, INOUT);
  if (p <= 0) return null;
  return <AbsoluteFill style={{ clipPath: `circle(${p * 2300}px at ${x}px ${y}px)` }}>{children}</AbsoluteFill>;
};

export const Hud: React.FC = () => {
  const frame = useCurrentFrame(); const t = T(frame);
  const o = interpolate(t, [13.9, 14.4, 39.1, 39.5], [0, 1, 1, 0], clamp);
  if (o <= 0) return null;
  const th = t >= CUE.flipLight + 0.75 ? L : D;
  const acts = [[14, 'Think'], [20, 'Build'], [28, 'Range'], [34, 'Any AI']] as const;
  const idx = acts.filter(([a]) => t >= a).length;
  return (
    <AbsoluteFill style={{ opacity: o, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 120, background: `linear-gradient(${th.canvas}, ${th.canvas}cc 45%, transparent)` }} />
      <div style={{ position: 'absolute', left: 60, top: 40, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Mark size={40} square={th.text} />
        <span style={{ font: `600 22px ${F.sans}`, letterSpacing: '-0.03em', color: th.text }}>Design Intelligence</span>
      </div>
      <div style={{ position: 'absolute', right: 60, top: 48 }}>
        <FrameLabel th={th} n={String(idx).padStart(2, '0')}>{acts[Math.max(0, idx - 1)][1]}</FrameLabel>
      </div>
      {/* the theme toggle the wipes start from */}
      <div style={{ position: 'absolute', left: 1816, top: 1000, width: 44, height: 44, borderRadius: 22, display: 'grid', placeItems: 'center', boxShadow: `0 0 0 1px ${th.lineStrong}`, background: th.surface }}>
        <svg width="22" height="22" viewBox="0 0 24 24" style={{ transform: `rotate(${th === L ? 180 : 0}deg)` }}><circle cx="12" cy="12" r="8.25" fill="none" stroke={th.text} strokeWidth="1.5" /><path d="M12 3.75a8.25 8.25 0 0 1 0 16.5z" fill={th.text} /></svg>
      </div>
    </AbsoluteFill>
  );
};

export { OUT };
