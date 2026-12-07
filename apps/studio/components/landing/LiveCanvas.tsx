'use client';
import { useEffect, useRef, useState } from 'react';
import { RUNS as SHOWCASE } from '@/lib/heroRuns';

/**
 * The hero: a page designing itself on a canvas. Every value shown is real: the brief, direction, fonts, palette,
 * model and time come from the five showcase runs, the contrast ratio is computed from each page's own palette,
 * and the wireframe boxes are measured from the rendered pages.
 */

type B = [x: number, y: number, w: number, h: number, label?: string];
const FRAMES: Record<string, B[]> = {
  corvid: [[0, 0, 100, 7, 'Nav'], [9.4, 16, 9, 2], [9.4, 20, 38, 12, 'H1'], [9.4, 32, 16, 12], [9.4, 44.3, 36, 12], [9.4, 56.5, 37.5, 12], [9.4, 71.6, 38, 2.7], [9.4, 75, 28, 2.7], [9.4, 81.5, 19, 5.3, 'CTA'], [29.3, 81.5, 19, 5.3], [51.7, 26, 39, 66, 'Product UI']],
  kinetica: [[0, 0, 100, 8, 'Nav'], [9.7, 13.4, 12, 1.7], [9.7, 17, 44, 21, 'H1'], [9.7, 39.2, 44, 21], [9.7, 64.7, 18.5, 3.4], [9.7, 68.1, 20.8, 3.4], [9.7, 71.6, 15, 3.4], [32, 87.5, 13, 5, 'CTA'], [45.3, 87.5, 9, 5], [59.7, 14, 30.6, 60.5, 'Image']],
  monolith: [[0, 0, 100, 7.7, 'Nav'], [10.2, 10, 36.4, 20, 'H1'], [10.2, 32, 74.3, 24], [10.4, 61, 79, 0.3], [10.6, 63.2, 35.7, 3.4], [10.6, 66.9, 34.7, 3.4], [10.6, 70.6, 18.6, 3.4], [61.3, 68.9, 16, 5.3, 'CTA'], [77.8, 68.9, 11.7, 5.3], [0, 84, 100, 2.5, 'Index']],
  kelpie: [[0, 0, 100, 7.2, 'Nav'], [9.4, 16.5, 15, 2.3], [9.4, 21, 29.4, 11.8, 'H1'], [9.4, 33.1, 39.5, 11.8], [9.4, 45.3, 34.5, 11.8], [9.4, 57.5, 35.4, 11.8], [9.4, 72.5, 34.4, 2.4], [9.4, 75.8, 28, 2.4], [9.4, 82.2, 11, 4.9, 'CTA'], [21.5, 82.2, 6, 4.9], [9.4, 94.2, 81, 6, 'Image']],
  quarry: [[0, 0, 100, 8.1, 'Nav'], [11.9, 22.8, 12, 2], [11.9, 25.4, 19.7, 8.4, 'H1'], [11.9, 33.8, 37, 8.4], [11.9, 42.2, 25.8, 8.4], [11.9, 53.9, 32.3, 3.1], [11.9, 58, 31.5, 3.1], [11.9, 62.1, 28.2, 3.1], [11.9, 69.3, 8, 4.5, 'CTA'], [20.8, 69.3, 11.4, 4.5], [50, 37, 38, 22, 'Product UI']],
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
  const frame = FRAMES[s.id] ?? FRAMES.corvid;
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
            <b>{s.layout} · 12 col</b>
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
