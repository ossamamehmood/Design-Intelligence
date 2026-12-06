'use client';
import { useEffect, useRef, useState } from 'react';
import { RUNS as SHOWCASE } from '@/lib/heroRuns';

/**
 * The hero: a page designing itself on a canvas. Every value shown is real: the brief, direction, fonts, palette,
 * model and time come from the five showcase runs, the contrast ratio is computed from each page's own palette,
 * and the wireframe boxes are measured from the rendered pages.
 */

type B = [x: number, y: number, w: number, h: number, label?: string];
const NAV: B = [3, 0, 94, 5.5, 'Nav'];
const FRAMES: Record<string, B[]> = {
  kiln: [NAV, [8, 20.5, 16, 1.8], [8, 24.5, 26, 8, 'H1'], [8, 34, 40, 8], [8, 44.5, 28, 8], [8, 57.5, 48, 2.6], [8, 61.5, 48, 2.6], [8, 71, 11, 5, 'CTA'], [20, 71, 9.5, 5], [8, 83, 9, 8, 'Stat'], [21, 83, 9, 8], [34, 83, 9, 8], [64, 37, 28, 55, 'Image']],
  tidewell: [NAV, [10, 22.5, 12, 2], [10, 26, 24, 6, 'H1'], [10, 33, 32, 6], [10, 42, 49, 2.6], [10, 46, 40, 2.6], [10, 52, 10, 5.5, 'CTA'], [20.5, 52, 8.5, 5.5], [10, 64, 8, 8, 'Stat'], [19.5, 64, 7, 8], [28, 64, 6, 8], [64, 19, 26, 53, 'Image'], [10, 89, 80, 6, 'Logos']],
  orbit: [NAV, [43, 20, 14, 2], [26, 24, 48, 9, 'H1'], [22, 36, 56, 10], [19, 49, 62, 2.6], [25, 52.5, 50, 2.6], [40, 59, 10, 5, 'CTA'], [51, 59, 8, 5], [31, 70, 11, 8, 'Stat'], [44.5, 70, 11, 8], [58, 70, 11, 8], [14, 88, 72, 12, 'Product UI']],
  noma: [NAV, [8, 20.5, 16, 1.8], [8, 25, 37, 6.5, 'H1'], [8, 32.5, 27, 6.5], [8, 39.5, 37, 6.5], [8, 47, 49, 2.6], [8, 51, 49, 2.6], [8, 61, 14, 5, 'CTA'], [23, 61, 9.5, 5], [8, 73, 8, 8, 'Stat'], [21, 73, 8, 8], [34, 73, 9, 8], [64, 27, 28, 54, 'Image']],
  ledger: [NAV, [40, 20, 20, 2], [20, 24, 60, 10, 'H1'], [25, 36, 50, 10], [19, 49, 62, 2.6], [29, 52.5, 42, 2.6], [38, 59.5, 11, 5, 'CTA'], [50, 59.5, 11, 5], [30, 72, 12, 8, 'Stat'], [44, 72, 12, 8], [58, 72, 12, 8], [14, 88, 72, 12, 'Product UI']],
};

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

// Phases and how long each holds (ms).
const PHASES = ['brief', 'direct', 'grid', 'wire', 'render', 'check', 'hold'] as const;
type Phase = (typeof PHASES)[number];
const HOLD: Record<Phase, number> = { brief: 0, direct: 1100, grid: 600, wire: 0, render: 1000, check: 1500, hold: 2600 };

export default function LiveCanvas() {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>('brief');
  const [typed, setTyped] = useState(0);
  const [box, setBox] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [clock, setClock] = useState(0);
  const t0 = useRef(0);
  const s = SHOWCASE[i];
  const frame = FRAMES[s.id] ?? FRAMES.kiln;
  const ratio = contrast(s.palette[3], s.palette[0]);
  const at = PHASES.indexOf(phase);
  const past = (p: Phase) => at >= PHASES.indexOf(p);

  useEffect(() => {
    SHOWCASE.forEach((x) => { const im = new Image(); im.src = `/showcase/${x.id}.webp`; });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setPaused(true); setPhase('hold'); setTyped(999); setBox(99); }
  }, []);

  // The sequence.
  useEffect(() => {
    if (paused) return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === 'brief') {
      if (typed === 0) t0.current = performance.now();
      t = typed < s.brief.length ? setTimeout(() => setTyped((n) => n + 3), 18) : setTimeout(() => setPhase('direct'), 350);
    } else if (phase === 'wire') {
      t = box < frame.length - 1 ? setTimeout(() => setBox((n) => n + 1), 150) : setTimeout(() => setPhase('render'), 450);
    } else if (phase === 'hold') {
      t = setTimeout(() => { setI((n) => (n + 1) % SHOWCASE.length); setPhase('brief'); setTyped(0); setBox(-1); setClock(0); }, HOLD.hold);
    } else {
      t = setTimeout(() => setPhase(PHASES[at + 1]), HOLD[phase]);
    }
    return () => clearTimeout(t);
  }, [phase, typed, box, paused, s.brief.length, frame.length, at]);

  // A compressed clock: the real run took s.secs; the canvas replays it in about six seconds.
  useEffect(() => {
    if (paused || phase === 'hold') { if (phase === 'hold') setClock(s.secs); return; }
    const id = setInterval(() => setClock(Math.min(s.secs, ((performance.now() - t0.current) / 6800) * s.secs)), 50);
    return () => clearInterval(id);
  }, [phase, paused, s.secs]);

  const go = (n: number) => { setI(n); setPhase('hold'); setTyped(999); setBox(99); setClock(SHOWCASE[n].secs); setPaused(true); };
  const cur = box >= 0 && box < frame.length && phase === 'wire' ? frame[box] : null;

  return (
    <div className={`lc ph-${phase}`} style={{ ['--a' as string]: s.palette[1] }}>
      <div className="lc-top">
        <span className="lc-dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="lc-file mono">{s.url}<em> · 1440</em></span>
        <div className="lc-prompt" aria-hidden="true">
          <span className="lc-caret-label mono">Brief</span>
          <span className="lc-brief">{s.brief.slice(0, typed)}<i className="lc-caret" /></span>
        </div>
        <span className="lc-clock mono" aria-hidden="true">{clock.toFixed(1)} s</span>
      </div>

      <div className="lc-body">
        <div className="lc-stage">
          <div className="lc-ruler lc-ruler-x" aria-hidden="true">{[0, 240, 480, 720, 960, 1200, 1440].map((n) => <span key={n} style={{ left: `${(n / 1440) * 100}%` }}>{n}</span>)}</div>
          <div className="lc-ruler lc-ruler-y" aria-hidden="true" />
          <div className="lc-board" aria-hidden="true">
            <div className={`lc-cols ${past('grid') && !past('render') ? 'on' : ''}`}>{Array.from({ length: 12 }, (_, n) => <i key={n} />)}</div>
            <div className={`lc-wire ${past('render') ? 'gone' : ''}`}>
              {frame.map(([x, y, w, h], n) => (
                <span key={`${s.id}${n}`} className={n <= box ? 'on' : ''} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} />
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={s.id} className={`lc-render ${past('render') ? 'on' : ''}`} src={`/showcase/${s.id}.webp`} alt="" width={1200} height={750} />
            <div className={`lc-scan ${phase === 'check' ? 'on' : ''}`} />
            {cur && (
              <div className="lc-sel" style={{ left: `${cur[0]}%`, top: `${cur[1]}%`, width: `${cur[2]}%`, height: `${cur[3]}%` }}>
                <b className="mono">{cur[4] ?? 'Frame'}</b>
                <em className="mono">{Math.round((cur[2] / 100) * 1440)} × {Math.round((cur[3] / 100) * 900)}</em>
              </div>
            )}
            <div className="lc-cursor" style={cur ? { left: `${cur[0] + cur[2]}%`, top: `${cur[1] + cur[3]}%` } : { left: '82%', top: '86%' }}>
              <svg viewBox="0 0 16 16"><path d="M1 1l5 14 2-6 6-2z" /></svg>
              <span className="mono">DI</span>
            </div>
          </div>
        </div>

        <aside className="lc-insp" aria-label={`${s.name}: what DI decided`}>
          <div className={`lc-row ${past('direct') ? 'on' : ''}`}>
            <span className="mono">Direction</span>
            <b>{s.direction}</b>
          </div>
          <div className={`lc-row ${past('direct') ? 'on' : ''}`} style={{ ['--d' as string]: 1 }}>
            <span className="mono">Palette</span>
            <span className="lc-sw">{s.palette.map((c) => <i key={c} style={{ background: c }} title={c} />)}</span>
          </div>
          <div className={`lc-row ${past('direct') ? 'on' : ''}`} style={{ ['--d' as string]: 2 }}>
            <span className="mono">Type</span>
            <b>{s.type}</b>
          </div>
          <div className={`lc-row ${past('wire') ? 'on' : ''}`}>
            <span className="mono">Layout</span>
            <b>{frame[3][0] > 15 ? 'Centred hero' : 'Split hero'} · 12 col</b>
          </div>
          <div className={`lc-row ${past('render') ? 'on' : ''}`}>
            <span className="mono">Copy by</span>
            <b>{s.model.replace(/\s*\(free\)/, '')}</b>
          </div>
          <ul className="lc-checks">
            <li className={past('check') ? 'on' : ''}>Text contrast <b className="mono">{ratio.toFixed(1)}:1</b></li>
            <li className={past('check') ? 'on' : ''} style={{ ['--d' as string]: 1 }}>Widths <b className="mono">390 · 820 · 1440</b></li>
            <li className={past('check') ? 'on' : ''} style={{ ['--d' as string]: 2 }}>Layout issues <b className="mono">0</b></li>
          </ul>
        </aside>
      </div>

      <div className="lc-foot">
        <div className="lc-tabs" role="tablist" aria-label="Real DI runs">
          {SHOWCASE.map((x, n) => (
            <button key={x.id} type="button" role="tab" aria-selected={n === i} className={n === i ? 'on' : ''} onClick={() => go(n)}>
              {x.name}
            </button>
          ))}
        </div>
        <button type="button" className="lc-pause mono" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          {paused ? 'Play' : 'Pause'}
        </button>
      </div>
      <p className="sr-only" aria-live="polite">{phase === 'hold' ? `${s.name}: ${s.direction}, ${s.type}, finished in ${s.secs} seconds.` : ''}</p>
    </div>
  );
}
