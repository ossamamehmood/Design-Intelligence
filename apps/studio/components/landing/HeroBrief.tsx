'use client';
import { useEffect, useState } from 'react';

const KINDS = [
  { id: 'landing', label: 'Landing page' },
  { id: 'brand', label: 'Brand' },
  { id: 'deck', label: 'Pitch deck' },
  { id: 'social', label: 'Social post' },
  { id: 'thumbnail', label: 'Thumbnail' },
  { id: 'dashboard', label: 'Dashboard' },
];
const IDEAS = [
  'A pottery studio in Lisbon. Warm, hands-on, evening classes.',
  'Bookkeeping for freelance designers. Calm, precise, trustworthy.',
  'A cold-water swim club in Brighton. Brisk and bold.',
  'An AI analytics copilot for product teams. Dark and exact.',
];

/** The real brief box: a plain GET form to the Studio, so it works before JavaScript loads. */
export default function HeroBrief() {
  const [kind, setKind] = useState('landing');
  const [idea, setIdea] = useState(0);
  const [value, setValue] = useState('');
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setIdea((n) => (n + 1) % IDEAS.length), 3600);
    return () => clearInterval(t);
  }, []);
  return (
    <form className="brief" action="/studio" method="get">
      <label htmlFor="hero-brief" className="sr-only">Describe what you need</label>
      <div className="brief-box">
        <textarea
          id="hero-brief"
          name="brief"
          rows={2}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={IDEAS[idea]}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!value.trim()) setValue(IDEAS[idea]);
              requestAnimationFrame(() => e.currentTarget.form?.requestSubmit());
            }
          }}
        />
        <button type="submit" className="btn btn-primary brief-go" onClick={() => { if (!value.trim()) setValue(IDEAS[idea]); }}>
          Design it
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      <fieldset className="brief-kinds">
        <legend className="sr-only">What to make</legend>
        {KINDS.map((k) => (
          <label key={k.id} className={kind === k.id ? 'on' : ''}>
            <input type="radio" name="kind" value={k.id} checked={kind === k.id} onChange={() => setKind(k.id)} />
            {k.label}
          </label>
        ))}
      </fieldset>
    </form>
  );
}
