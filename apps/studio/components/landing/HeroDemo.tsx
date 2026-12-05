'use client';
import { useEffect, useRef, useState } from 'react';
import { SHOWCASE } from '@/lib/showcase';

const STEPS = ['Read', 'Direct', 'Compose', 'Check'];

export default function HeroDemo() {
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState(0);
  const [step, setStep] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [t0, setT0] = useState(0);
  const [clock, setClock] = useState(0);
  const reduce = useRef(false);
  const b = SHOWCASE[i];

  useEffect(() => {
    reduce.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce.current) { setTyped(SHOWCASE[0].brief.length); setStep(4); setPaused(true); }
    // Warm the cache so each swap is instant.
    SHOWCASE.forEach((s) => { const im = new Image(); im.src = `/showcase/${s.id}.webp`; });
  }, []);

  useEffect(() => {
    if (paused) return;
    let t: ReturnType<typeof setTimeout>;
    if (typed < b.brief.length) t = setTimeout(() => setTyped((n) => Math.min(b.brief.length, n + 3)), 22);
    else if (step < 4) t = setTimeout(() => { if (step < 0) setT0(performance.now()); setStep((s) => s + 1); }, step < 0 ? 250 : 700);
    else t = setTimeout(() => { setI((n) => (n + 1) % SHOWCASE.length); setTyped(0); setStep(-1); }, 4200);
    return () => clearTimeout(t);
  }, [typed, step, paused, b.brief.length]);

  // A compressed clock: the real run took b.secs; the demo plays it back at speed.
  useEffect(() => {
    if (step < 0 || step >= 4) return;
    const id = setInterval(() => setClock(Math.min(b.secs, ((performance.now() - t0) / 2800) * b.secs)), 60);
    return () => clearInterval(id);
  }, [step, t0, b.secs]);

  const built = step >= 2;
  const done = step >= 4;

  return (
    <div className="demo" aria-label="Example: a brief becomes a finished page">
      <div className="demo-win">
        <div className="demo-bar" aria-hidden="true">
          <i /><i /><i />
          <span className="mono">{built ? b.url : 'di-studio.vercel.app/studio'}</span>
          <em className="mono">{done ? `${b.secs.toFixed(1)} s` : step >= 0 ? `${clock.toFixed(1)} s` : ''}</em>
        </div>
        <div className="demo-body">
          <div className="demo-side">
            <div className="demo-label mono">Brief</div>
            <p className="demo-text">{b.brief.slice(0, typed)}<span className="caret" aria-hidden="true" /></p>
            <ol className="demo-steps" aria-label="What DI does">
              {STEPS.map((s, n) => (
                <li key={s} className={step > n ? 'done' : step === n ? 'now' : ''}>
                  <span className="dot" aria-hidden="true" />
                  <span>{s}</span>
                  <em>{n === 0 ? b.name : n === 1 ? b.direction : n === 2 ? b.type : 'AA · 390-1440'}</em>
                </li>
              ))}
            </ol>
            <div className={`demo-swatches ${step >= 1 ? 'on' : ''}`} aria-hidden="true">
              {b.palette.map((c, n) => <span key={c} style={{ background: c, transitionDelay: `${n * 70}ms` }} />)}
            </div>
          </div>
          <div className={`demo-canvas ${built ? 'built' : ''}`} aria-hidden="true">
            <div className="demo-skel"><span /><span /><span /><span /><span /></div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={b.id} src={`/showcase/${b.id}.webp`} alt="" width={1200} height={750} />
            <div className="demo-scan" />
          </div>
        </div>
      </div>
      <div className={`demo-chip ${done ? 'show' : ''}`}>
        <span className="mono">{b.model}</span>
        <b>0 layout issues</b>
      </div>
      <button type="button" className="demo-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? 'Play the demo' : 'Pause the demo'}>
        {paused ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" /></svg>}
      </button>
    </div>
  );
}
