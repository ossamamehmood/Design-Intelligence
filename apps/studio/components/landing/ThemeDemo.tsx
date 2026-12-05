'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

/*
 * The Studio's theme panel, on the landing page. Palettes, fonts and the Auto choices are DI's engine output for
 * three briefs (the gradient end is the engine's contrast-safe neighbour hue), so what you see here is what the
 * Studio does to a real design: one click, the whole design follows, every word stays.
 */
type Mode = 'light' | 'dark';
type Fill = 'auto' | 'solid' | 'gradient';
type Radius = 'auto' | 'sharp' | 'soft' | 'round';
type Type = 'auto' | 'serif' | 'grotesk' | 'rounded';
interface Pal { canvas: string; surface: string; text: string; muted: string; border: string; accent: string; on: string; b: string }

const DIRS = {
  tech: {
    label: 'Dark Tech Luxe', brand: 'Voltline', fill: 'gradient' as const, radius: 'soft' as const, type: 'grotesk' as const,
    eyebrow: 'AI agents for logistics', head: 'Freight that moves while you sleep', sub: 'Agents clear exceptions across email, portals and spreadsheets, so your team starts the day ahead.',
    cta: 'Book a demo', cta2: 'See the platform', cards: ['Exceptions cleared', 'Carrier follow-ups', 'Live ETA board'],
    light: { canvas: '#F8FAFF', surface: '#FFFFFF', text: '#1E1F22', muted: '#5A5C63', border: '#D9DADE', accent: '#4E56D3', on: '#FFFFFF', b: '#9339AF' },
    dark: { canvas: '#0C0D12', surface: '#14161C', text: '#F4F5F9', muted: '#C8CAD3', border: '#292B31', accent: '#4E56D3', on: '#FFFFFF', b: '#9339AF' },
  },
  editorial: {
    label: 'Editorial Warmth', brand: 'Kiln', fill: 'solid' as const, radius: 'sharp' as const, type: 'serif' as const,
    eyebrow: 'Pottery studio · Lisbon', head: 'Clay, fire and a long table', sub: 'Evening wheel classes for eight people, with the kiln warm and dinner after the last firing.',
    cta: 'Book a class', cta2: 'See the studio', cards: ['Wheel basics', 'Glaze night', 'Open studio'],
    light: { canvas: '#F7F4EF', surface: '#FFFFFF', text: '#211F1C', muted: '#605B55', border: '#DDDAD7', accent: '#9A523C', on: '#FFFFFF', b: '#9E4766' },
    dark: { canvas: '#130F0A', surface: '#1C1812', text: '#F7F5F1', muted: '#CFCAC2', border: '#312D27', accent: '#9A523C', on: '#FFFFFF', b: '#9E4766' },
  },
  playful: {
    label: 'Playful Pop', brand: 'Popsy', fill: 'gradient' as const, radius: 'round' as const, type: 'rounded' as const,
    eyebrow: 'Stickers and zines', head: 'Stickers loud enough to start a chat', sub: 'Packs of 40 hand-drawn stickers, a new zine every month and free swaps at the shop.',
    cta: 'Grab a pack', cta2: 'Browse zines', cards: ['Monthly pack', 'Zine club', 'Swap table'],
    light: { canvas: '#FBF9FE', surface: '#FFFFFF', text: '#201F22', muted: '#5E5B61', border: '#DBDADE', accent: '#8B28D4', on: '#FFFFFF', b: '#B41C7F' },
    dark: { canvas: '#140E0B', surface: '#1D1714', text: '#F9F4F2', muted: '#D2C8C4', border: '#332C29', accent: '#8B28D4', on: '#FFFFFF', b: '#B41C7F' },
  },
};
type Dir = keyof typeof DIRS;

const RADII: Record<Exclude<Radius, 'auto'>, [number, number]> = { sharp: [2, 3], soft: [10, 14], round: [999, 22] };
const TYPES: Record<Exclude<Type, 'auto'>, { label: string; display: string; body: string; weight: number }> = {
  serif: { label: 'Serif', display: "'Fraunces', Georgia, serif", body: "'Inter', system-ui, sans-serif", weight: 600 },
  grotesk: { label: 'Grotesk', display: "'Space Grotesk', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif", weight: 600 },
  rounded: { label: 'Rounded', display: "'Bricolage Grotesque', system-ui, sans-serif", body: "'Figtree', system-ui, sans-serif", weight: 700 },
};
const FONTS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700&family=Figtree:wght@400;500&family=Fraunces:wght@600&family=Inter:wght@400;500&family=Space+Grotesk:wght@600&display=swap';

function Seg<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: Array<[T, string]>; onPick: (v: T) => void }) {
  return (
    <div className="td-row">
      <span className="td-label mono">{label}</span>
      <div className="td-seg" role="radiogroup" aria-label={label}>
        {options.map(([v, t]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>{t}</button>
        ))}
      </div>
    </div>
  );
}

export default function ThemeDemo() {
  const [dir, setDir] = useState<Dir>('tech');
  const [mode, setMode] = useState<Mode>('dark');
  const [fill, setFill] = useState<Fill>('auto');
  const [radius, setRadius] = useState<Radius>('auto');
  const [type, setType] = useState<Type>('auto');
  const box = useRef<HTMLDivElement>(null);

  // The demo's fonts load only when it scrolls near, so the hero never waits for them.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || document.getElementById('td-fonts')) return;
      document.head.appendChild(Object.assign(document.createElement('link'), { id: 'td-fonts', rel: 'stylesheet', href: FONTS }));
      io.disconnect();
    }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const d = DIRS[dir];
  const p: Pal = d[mode];
  const usedFill = fill === 'auto' ? d.fill : fill;
  const usedRadius = radius === 'auto' ? d.radius : radius;
  const t = TYPES[type === 'auto' ? d.type : type];
  const [btnR, cardR] = RADII[usedRadius];
  const style = {
    '--td-canvas': p.canvas, '--td-surface': p.surface, '--td-text': p.text, '--td-muted': p.muted, '--td-border': p.border,
    '--td-on': p.on, '--td-fill': usedFill === 'gradient' ? `linear-gradient(120deg, ${p.accent}, ${p.b})` : p.accent,
    '--td-accent': p.accent, '--td-btn-r': `${btnR}px`, '--td-card-r': `${cardR}px`,
    '--td-display': t.display, '--td-body': t.body, '--td-weight': t.weight,
  } as React.CSSProperties;

  return (
    <div className="td" ref={box}>
      <div className="td-panel" aria-label="Theme controls">
        <div className="td-row td-dirs">
          <span className="td-label mono">Direction</span>
          <div className="td-chips" role="radiogroup" aria-label="Direction">
            {(Object.keys(DIRS) as Dir[]).map((k) => (
              <button key={k} type="button" role="radio" aria-checked={dir === k} className={dir === k ? 'on' : ''} onClick={() => setDir(k)}>
                <i style={{ background: `linear-gradient(120deg, ${DIRS[k].light.accent}, ${DIRS[k].light.b})` }} aria-hidden="true" />{DIRS[k].label}
              </button>
            ))}
          </div>
        </div>
        <Seg label="Mode" value={mode} options={[['light', 'Light'], ['dark', 'Dark']]} onPick={setMode} />
        <Seg label="Colour" value={fill} options={[['auto', 'Auto'], ['solid', 'Solid'], ['gradient', 'Gradient']]} onPick={setFill} />
        <p className="td-note" aria-live="polite">
          {fill === 'auto' ? <>Auto chose <b>{d.fill}</b> for {d.label}.</> : <>You picked <b>{fill}</b>. Auto would choose {d.fill}.</>}
        </p>
        <Seg label="Corners" value={radius} options={[['auto', 'Auto'], ['sharp', 'Sharp'], ['soft', 'Soft'], ['round', 'Round']]} onPick={setRadius} />
        <Seg label="Type" value={type} options={[['auto', 'Auto'], ['serif', 'Serif'], ['grotesk', 'Grotesk'], ['rounded', 'Rounded']]} onPick={setType} />
        <Link href="/studio" className="td-open">Try it on your own design <span aria-hidden="true">→</span></Link>
      </div>

      <div className="td-stage sel-box" style={style} aria-label={`${d.brand} preview, ${d.label}, ${mode} mode, ${usedFill} colour`}>
        <div className="td-site">
          <div className="td-nav">
            <span className="td-mark">{d.brand[0]}</span>
            <b>{d.brand}</b>
            <span className="td-links" aria-hidden="true"><i>Product</i><i>Pricing</i><i>About</i></span>
            <span className="td-btn td-sm">{d.cta}</span>
          </div>
          <div className="td-hero">
            <p className="td-eyebrow">{d.eyebrow}</p>
            <h3>{d.head}</h3>
            <p className="td-sub">{d.sub}</p>
            <div className="td-ctas"><span className="td-btn">{d.cta} →</span><span className="td-btn td-ghost">{d.cta2}</span></div>
          </div>
          <div className="td-cards">
            {d.cards.map((c, i) => (
              <div key={c} className={`td-card ${i === 0 ? 'td-hot' : ''}`}>
                <span className="td-ic" aria-hidden="true" />
                <b>{c}</b>
                <small>{i === 0 ? 'Most popular' : 'Included'}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
