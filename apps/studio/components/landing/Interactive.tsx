'use client';
import { useEffect, useState } from 'react';

/** Adds .js to <html> and reveals [data-reveal] blocks as they enter the viewport. */
export function RevealInit() {
  useEffect(() => {
    document.documentElement.classList.add('js');
    const els = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), io.unobserve(e.target))),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
    );
    els.forEach((e) => io.observe(e));
    // Scroll-linked progress for the "How DI thinks" rail.
    const rail = document.querySelector<HTMLElement>('[data-rail]');
    const onScroll = () => {
      if (!rail) return;
      const r = rail.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.6 - r.top) / r.height));
      rail.style.setProperty('--p', p.toFixed(3));
      rail.querySelectorAll<HTMLElement>('[data-step]').forEach((s) => {
        const sr = s.getBoundingClientRect();
        s.classList.toggle('lit', sr.top < innerHeight * 0.62);
      });
    };
    onScroll();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      io.disconnect();
      removeEventListener('scroll', onScroll);
    };
  }, []);
  return null;
}

export function Marquee({ items }: { items: Array<{ name: string; free?: boolean }> }) {
  const [paused, setPaused] = useState(false);
  const row = (
    <ul className="marquee-row" aria-hidden={undefined}>
      {items.map((p) => (
        <li key={p.name}>
          {p.name}
          {p.free && <span className="free mono">free</span>}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={`marquee ${paused ? 'paused' : ''}`}>
      <div className="marquee-track">
        {row}
        <ul className="marquee-row" aria-hidden="true">
          {items.map((p) => (
            <li key={p.name}>
              {p.name}
              {p.free && <span className="free mono">free</span>}
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="marquee-pause mono" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
        {paused ? 'Play' : 'Pause'}
      </button>
    </div>
  );
}

export function CompareSlider() {
  const [v, setV] = useState(30);
  return (
    <div className="compare" style={{ ['--v' as string]: `${v}%` }}>
      <div className="cmp-pane cmp-slop" aria-hidden="true">
        <div className="slop-nav">✨ Kinetica AI <span>Features</span><span>Pricing</span><i>Get Started 🚀</i></div>
        <div className="slop-hero">
          <b>Revolutionize your fitness journey with AI</b>
          <p>Unlock your full potential with cutting-edge, AI-powered workouts that empower you to reach new heights.</p>
          <i>Start Your Journey 💪</i>
        </div>
        <div className="slop-cards">
          <span>🤖 Smart<small>Lorem ipsum dolor sit amet.</small></span>
          <span>📊 Track<small>Lorem ipsum dolor sit amet.</small></span>
          <span>🏆 Results<small>Lorem ipsum dolor sit amet.</small></span>
        </div>
      </div>
      <div className="cmp-pane cmp-di" aria-hidden="true">
        {/* A real page DI made from the brief above, in one try on a free model. */}
        <img src="/showcase/kinetica.webp" alt="" width={1200} height={750} loading="lazy" decoding="async" />
      </div>
      <div className="cmp-labels mono" aria-hidden="true">
        <span>Typical AI output</span>
        <span>DI Studio</span>
      </div>
      <div className="cmp-handle" aria-hidden="true">
        <span>
          <svg viewBox="0 0 24 24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
      </div>
      <label className="sr-only" htmlFor="cmp">Compare typical AI output with DI Studio</label>
      <input id="cmp" className="cmp-range" type="range" min={4} max={96} value={v} onChange={(e) => setV(Number(e.target.value))} />
    </div>
  );
}

const KEYS = [
  { name: 'Nemotron 3.5 Super', provider: 'DI free pool · Kilo Gateway' },
  { name: 'Qwen 3.5', provider: 'DI free pool · OVHcloud' },
  { name: 'GPT fast', provider: 'DI free pool · Pollinations' },
];

export function KeyRotation() {
  const [active, setActive] = useState(0);
  const [limited, setLimited] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      setLimited(active);
      setTimeout(() => {
        setActive((a) => (a + 1) % KEYS.length);
        setLimited(null);
      }, 900);
    }, 3200);
    return () => clearInterval(t);
  }, [active, paused]);
  return (
    <div className="keys-viz">
      {KEYS.map((k, n) => {
        const state = limited === n ? 'limited' : active === n ? 'active' : 'standby';
        return (
          <div key={k.name} className={`keycard ${state}`}>
            <span className="led" aria-hidden="true" />
            <div>
              <b>{k.name}</b>
              <small>{k.provider}</small>
            </div>
            <span className="mono state">{state === 'limited' ? 'Rate limited → switching' : state === 'active' ? 'Designing' : 'Standby'}</span>
          </div>
        );
      })}
      <button type="button" className="mono keys-pause" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
        {paused ? 'Play' : 'Pause'} demo
      </button>
    </div>
  );
}

const INSTALL = [
  { id: 'cli', label: 'One line', code: 'curl -fsSL https://raw.githubusercontent.com/ossamamehmood/Design-Intelligence/main/scripts/install.sh | bash' },
  { id: 'claude', label: 'Claude Code', code: '/plugin marketplace add ossamamehmood/Design-Intelligence\n/plugin install design-intelligence' },
  { id: 'skills', label: 'Any agent', code: 'npx skills add ossamamehmood/Design-Intelligence' },
  { id: 'mcp', label: 'MCP', code: 'claude mcp add design-intelligence -- npx tsx ~/.design-intelligence/src/mcp.ts' },
];

export function InstallTabs() {
  const [tab, setTab] = useState('cli');
  const [copied, setCopied] = useState(false);
  const cur = INSTALL.find((t) => t.id === tab)!;
  return (
    <div className="install">
      <div className="install-tabs" role="tablist" aria-label="Install options">
        {INSTALL.map((t) => (
          <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => { setTab(t.id); setCopied(false); }}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="install-code" role="tabpanel">
        <pre className="mono"><span className="prompt" aria-hidden="true">$ </span>{cur.code}</pre>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(cur.code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            } catch {
              /* clipboard blocked */
            }
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
