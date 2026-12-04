'use client';
import { useEffect, useRef, useState } from 'react';

const BRIEFS = [
  { text: 'Landing page for Tidewell, a sleep coach for night-shift nurses. Calm, editorial, deep blue.', accent: '#5B8DEF', canvas: '#0F1626', ink: '#E7ECF7', display: 'Instrument Serif', title: 'Sleep on your schedule, not the sun’s.', dir: 'Editorial Warmth', score: 98 },
  { text: 'Dashboard for Cargo North, freight analytics. Dense, precise, teal accent.', accent: '#1FB5A5', canvas: '#F4F3EF', ink: '#121513', display: 'Geist', title: 'On-time rate 96.4%', dir: 'Data-Dense Pro', score: 97 },
  { text: 'Poster for Fold, an indie paper festival in Lahore. Loud, playful, vermilion.', accent: '#FF5A1F', canvas: '#F2E8D8', ink: '#1B1410', display: 'Bricolage Grotesque', title: 'FOLD 26', dir: 'Playful Pop', score: 96 },
];
const STEPS = ['Direction', 'System', 'Compose', 'Audit'];

export default function HeroDemo() {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(0);
  const [step, setStep] = useState(-1);
  const [paused, setPaused] = useState(false);
  const reduce = useRef(false);
  const b = BRIEFS[i];

  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce.current) {
      setTyped(BRIEFS[0].text.length);
      setStep(4);
      setPaused(true);
    }
  }, []);

  useEffect(() => {
    if (paused) return;
    let t: ReturnType<typeof setTimeout>;
    if (typed < b.text.length) t = setTimeout(() => setTyped((n) => Math.min(b.text.length, n + 2)), 26);
    else if (step < 4) t = setTimeout(() => setStep((s) => s + 1), step < 0 ? 350 : 620);
    else
      t = setTimeout(() => {
        setI((n) => (n + 1) % BRIEFS.length);
        setTyped(0);
        setStep(-1);
      }, 3400);
    return () => clearTimeout(t);
  }, [typed, step, paused, b.text.length]);

  const built = step >= 2;
  const audited = step >= 4;

  return (
    <div className="demo" aria-label="Animated example: a brief becomes a finished design">
      <div className="demo-brief">
        <div className="demo-label mono">Brief</div>
        <p className="demo-text">
          {b.text.slice(0, typed)}
          <span className="caret" aria-hidden="true" />
        </p>
        <ol className="demo-steps" aria-label="DI pipeline">
          {STEPS.map((s, n) => (
            <li key={s} className={step > n ? 'done' : step === n ? 'now' : ''}>
              <span className="dot" aria-hidden="true" />
              {s}
              {n === 0 && step > 0 && <em>{b.dir}</em>}
              {n === 3 && audited && <em>{b.score}/100</em>}
            </li>
          ))}
        </ol>
      </div>

      <div className={`demo-frame ${built ? 'built' : ''}`} style={{ ['--a' as string]: b.accent, ['--c' as string]: b.canvas, ['--k' as string]: b.ink }}>
        <div className="demo-chrome" aria-hidden="true">
          <i />
          <i />
          <i />
          <span className="mono">{i === 2 ? 'fold-poster.pdf' : i === 1 ? 'cargo-north/dashboard' : 'tidewell.app'}</span>
        </div>
        <div className="demo-canvas" aria-hidden="true">
          {i === 1 ? (
            <div className="mini dash">
              <div className="side" />
              <div className="main">
                <div className="kpi big"><b style={{ fontFamily: `'${b.display}', var(--font-display)` }}>{b.title}</b><small>vs 91.2% last quarter</small></div>
                <div className="kpis"><span /><span /><span /></div>
                <svg viewBox="0 0 300 90" className="chart"><polyline points="0,70 30,62 60,66 90,48 120,52 150,36 180,40 210,24 240,28 270,14 300,18" /></svg>
                <div className="rows"><span /><span /><span /><span /></div>
              </div>
            </div>
          ) : i === 2 ? (
            <div className="mini poster">
              <b style={{ fontFamily: `'${b.display}', var(--font-display)` }}>{b.title}</b>
              <div className="shapes"><span /><span /><span /></div>
              <small className="mono">Lahore · 14–16 Mar · Alhamra</small>
            </div>
          ) : (
            <div className="mini site">
              <div className="snav"><b>Tidewell</b><span /><span /><span /><em>Start</em></div>
              <h4 style={{ fontFamily: `'${b.display}', var(--font-display)` }}>{b.title}</h4>
              <p>Plans built around your rota.</p>
              <div className="moon" />
              <div className="cards"><span /><span /><span /></div>
            </div>
          )}
          <div className="skeleton"><span /><span /><span /><span /></div>
        </div>
        <div className={`demo-score ${audited ? 'show' : ''}`}>
          <span className="mono">QA</span> {b.score}
        </div>
      </div>

      <button type="button" className="demo-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? 'Play the demo animation' : 'Pause the demo animation'}>
        {paused ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg>
        )}
      </button>
    </div>
  );
}
