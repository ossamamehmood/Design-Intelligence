import type { Metadata } from 'next';
import Link from 'next/link';
import Field from '@/components/landing/Field';
import { RevealInit } from '@/components/landing/Interactive';
import { Lockup, Logo } from '@/components/Logo';
import '../landing.css';
import './brand.css';

export const metadata: Metadata = {
  title: 'Brand | Design Intelligence',
  description: 'The Design Intelligence brand: the lens mark, lockups, colour, type, motif and downloads.',
};

const MARKS = [
  { f: 'di-mark.svg', t: 'Mark', d: 'The default. Tile, ring and pupil.', bg: 'ink' },
  { f: 'di-mark-glyph.svg', t: 'Glyph', d: 'No tile, for dark photography and motion.', bg: 'ink' },
  { f: 'di-mark-white.svg', t: 'Mono white', d: 'One colour, on dark or busy grounds.', bg: 'grad' },
  { f: 'di-mark-ink.svg', t: 'Mono ink', d: 'One colour, for print and light grounds.', bg: 'paper' },
];
const LOCKUPS = [
  { f: 'di-lockup-dark.svg', t: 'Horizontal, dark', bg: 'ink' },
  { f: 'di-lockup-light.svg', t: 'Horizontal, light', bg: 'paper' },
  { f: 'di-wordmark-gradient.svg', t: 'Hero wordmark', bg: 'ink' },
  { f: 'di-lockup-stacked-dark.svg', t: 'Stacked, dark', bg: 'ink' },
];
const COLOURS = [
  { n: 'Aqua', h: '#02FEDC', r: 'Working accent, focus, live states' },
  { n: 'Indigo', h: '#5A5CFF', r: 'Glow, depth, the middle of the gradient' },
  { n: 'Magenta', h: '#F502FD', r: 'Highlight moments only' },
  { n: 'Ink', h: '#07080F', r: 'Canvas' },
  { n: 'Ink 2', h: '#0E1119', r: 'Raised surfaces' },
  { n: 'Ink 3', h: '#1A1F2C', r: 'Inputs, wells' },
  { n: 'Line', h: '#262C3C', r: 'Hairlines and borders' },
  { n: 'Slate', h: '#6E7891', r: 'Quiet labels' },
  { n: 'Mist', h: '#A7B0C2', r: 'Body text on ink' },
  { n: 'Paper', h: '#F5F7FB', r: 'Headlines, light canvas' },
];

export default function Brand() {
  return (
    <>
      <RevealInit />
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={30} /></Link>
          <nav aria-label="Brand sections">
            <ul>
              <li><a href="#logo">Logo</a></li>
              <li><a href="#colour">Colour</a></li>
              <li><a href="#type">Type</a></li>
              <li><a href="#downloads">Downloads</a></li>
            </ul>
          </nav>
          <div className="nav-cta"><Link href="/studio" className="btn btn-sm btn-signal">Open Studio</Link></div>
        </div>
      </header>
      <main id="main">
        <section className="b-hero">
          <Field focus={[0.5, 0.5]} />
          <div className="wrap b-hero-in">
            <div className="b-mark" data-reveal><Logo size={200} /></div>
            <p className="eyebrow" data-reveal style={{ ['--i' as string]: 1 }}>Brand guidelines</p>
            <h1 data-reveal style={{ ['--i' as string]: 2 }}>A ring that sees.<br /><span className="grad">A pupil that thinks.</span></h1>
            <p className="sub" data-reveal style={{ ['--i' as string]: 3 }}>The lens is the whole idea of Design Intelligence in one shape: look closely, then decide. It draws on in the film, sits at the centre of every orbit, and closes every page.</p>
          </div>
        </section>

        <section id="logo" className="b-sec wrap">
          <div className="section-head" data-reveal><p className="eyebrow">Logo</p><h2>The mark and its lockups</h2>
            <p className="sub">Drawn on a 128 grid: a 112 tile with 30 radius, a ring of radius 28, a pupil of 9. Give it clear space equal to the pupil’s diameter times two. Never below 16 px; the favicon uses a heavier ring.</p></div>
          <ul className="b-grid four">
            {MARKS.map((m, i) => (
              <li key={m.f} data-reveal style={{ ['--i' as string]: i }}>
                <a href={`/brand/${m.f}`} download className={`b-tile ${m.bg}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/brand/${m.f}`} alt={`${m.t} version of the Design Intelligence mark`} width={128} height={128} />
                </a>
                <b>{m.t}</b><span>{m.d}</span>
              </li>
            ))}
          </ul>
          <ul className="b-grid two">
            {LOCKUPS.map((m, i) => (
              <li key={m.f} data-reveal style={{ ['--i' as string]: i % 2 }}>
                <a href={`/brand/${m.f}`} download className={`b-tile wide ${m.bg}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/brand/${m.f}`} alt={`${m.t} lockup`} />
                </a>
                <b>{m.t}</b>
              </li>
            ))}
          </ul>
          <div className="b-donts" data-reveal>
            <p className="mono">Don’t</p>
            <ul>
              <li>Recolour the ring with anything but the gradient or one flat colour</li>
              <li>Stretch, rotate or add effects other than a soft glow</li>
              <li>Put the gradient mark on a busy mid-tone photo; use mono white</li>
              <li>Set the wordmark in another typeface</li>
            </ul>
          </div>
        </section>

        <section id="colour" className="b-sec wrap">
          <div className="section-head" data-reveal><p className="eyebrow">Colour</p><h2>Ink, mist and one gradient family</h2>
            <p className="sub">Ink does most of the work. The gradient runs aqua to indigo to magenta at 100 degrees and appears once per view: a word, a ring, a glow. Aqua is the working accent for focus and live states.</p></div>
          <div className="b-gradient" data-reveal><span className="mono">linear-gradient(100deg, #02FEDC, #5A5CFF, #F502FD)</span></div>
          <ul className="b-colours">
            {COLOURS.map((c, i) => (
              <li key={c.h} data-reveal style={{ ['--i' as string]: i % 5 }}>
                <span className="sw" style={{ background: c.h }} />
                <b>{c.n}</b>
                <span className="mono">{c.h}</span>
                <small>{c.r}</small>
              </li>
            ))}
          </ul>
        </section>

        <section id="type" className="b-sec wrap">
          <div className="section-head" data-reveal><p className="eyebrow">Type</p><h2>Three faces, all free</h2>
            <p className="sub">All three are SIL Open Font License and free on Google Fonts.</p></div>
          <div className="b-type">
            <div data-reveal><span className="mono">Display · Funnel Display 600 · −0.035em</span><p className="t-display">Brief in. Finished design out.</p></div>
            <div data-reveal style={{ ['--i' as string]: 1 }}><span className="mono">Interface and body · Geist 400/500</span><p className="t-body">DI reads your brief, picks a direction and solves the colour, type and layout. Then it checks every page in a real browser and fixes what breaks.</p></div>
            <div data-reveal style={{ ['--i' as string]: 2 }}><span className="mono">Labels and code · Geist Mono 400/500</span><p className="t-mono">di_load_skill({'{'} name: &quot;di-landing-pages&quot; {'}'}) · 18.9 s · 0 ISSUES</p></div>
          </div>
        </section>

        <section className="b-sec wrap">
          <div className="section-head" data-reveal><p className="eyebrow">Motif and motion</p><h2>Contours that breathe</h2>
            <p className="sub">Topographic rings around a focal point, with one gradient line travelling outward. Motion is calm and directional: words rise out of a soft blur, things arrive on springs, and the lens carries through every cut. Every animation has a still version for reduced motion.</p></div>
          <div className="b-motif" data-reveal><Field focus={[0.5, 0.5]} rings={24} /><Logo size={96} /></div>
        </section>

        <section id="downloads" className="b-sec wrap">
          <div className="section-head" data-reveal><p className="eyebrow">Downloads</p><h2>Everything in one place</h2></div>
          <ul className="b-downloads" data-reveal>
            {[['tokens.css', 'CSS variables'], ['tokens.json', 'Design tokens'], ['di-mark.svg', 'Mark (SVG)'], ['favicon.svg', 'Favicon (SVG)'], ['../icon-512.png', 'App icon (512 PNG)'], ['../og.png', 'Social card (1200 × 630)']].map(([f, t]) => (
              <li key={f}><a href={`/brand/${f}`} download><span>{t}</span><span className="mono">{f.replace('../', '')}</span></a></li>
            ))}
          </ul>
          <p className="b-note">The full pack, with outlined wordmarks that render the same everywhere, is in the repo under <code>assets/brand</code> and rebuilds with <code>python3 scripts/brand/build_brand.py</code>.</p>
        </section>
      </main>
      <footer className="foot"><div className="wrap foot-in"><Lockup size={26} /><p className="mono">Design Intelligence brand guidelines.</p><ul><li><Link href="/">Home</Link></li><li><Link href="/studio">Studio</Link></li></ul></div></footer>
    </>
  );
}
