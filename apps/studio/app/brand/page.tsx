import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealInit } from '@/components/landing/Interactive';
import { Lockup, Logo } from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import '../landing.css';
import './brand.css';

export const metadata: Metadata = {
  title: 'Brand | Design Intelligence',
  description: 'The Design Intelligence brand: the mark, lockups, colour for light and dark, type, the canvas motif and downloads.',
};

const MARKS = [
  { f: 'di-mark.svg', t: 'App tile', d: 'The default for icons, avatars and favicons.', bg: 'dark' },
  { f: 'di-mark-glyph.svg', t: 'Glyph, dark grounds', d: 'Navs, footers and film titles on dark.', bg: 'dark' },
  { f: 'di-mark-glyph-light.svg', t: 'Glyph, light grounds', d: 'The same mark on light canvas.', bg: 'light' },
  { f: 'di-mark-white.svg', t: 'Mono white', d: 'One colour, on photos or busy grounds.', bg: 'accent' },
  { f: 'di-mark-ink.svg', t: 'Mono ink', d: 'One colour, for print and stamps.', bg: 'light' },
];
const LOCKUPS = [
  { f: 'di-lockup-dark.svg', t: 'Horizontal, dark', bg: 'dark' },
  { f: 'di-lockup-light.svg', t: 'Horizontal, light', bg: 'light' },
  { f: 'di-lockup-stacked-dark.svg', t: 'Stacked, dark', bg: 'dark' },
  { f: 'di-lockup-stacked-light.svg', t: 'Stacked, light', bg: 'light' },
];

const DARK = [
  ['Canvas', '#07080F'], ['Surface', '#0D0F17'], ['Well', '#151925'], ['Raised', '#222838'],
  ['Text', '#F2F4F8'], ['Muted', '#A3ABBD'], ['Faint', '#737B90'], ['Accent', '#7577FF'], ['Verified', '#2BF5D8'], ['Measure', '#F24DF7'],
];
const LIGHT = [
  ['Canvas', '#F7F8FA'], ['Surface', '#FFFFFF'], ['Well', '#EEF0F4'], ['Raised', '#DFE3EA'],
  ['Text', '#0B0D14'], ['Muted', '#4A5266'], ['Faint', '#6A7287'], ['Accent', '#4446E8'], ['Verified', '#00806D'], ['Measure', '#B000B8'],
];
const BRAND = [
  { n: 'Aqua', h: '#02FEDC', r: 'Start of the gradient' },
  { n: 'Indigo', h: '#5A5CFF', r: 'Middle, and the base of the accent' },
  { n: 'Magenta', h: '#F502FD', r: 'End of the gradient' },
];

const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

function Palette({ name, colours }: { name: string; colours: string[][] }) {
  const canvas = colours[0][1];
  return (
    <div className={`b-pal b-pal-${name.toLowerCase()}`} data-reveal>
      <p className="frame-label mono"><span>{name === 'Dark' ? 'D' : 'L'}</span>{name} theme</p>
      <ul>
        {colours.map(([n, h], i) => {
          const r = ratio(h, canvas);
          return (
            <li key={n}>
              <span className="sw" style={{ background: h }} />
              <b>{n}</b>
              <span className="mono">{h}</span>
              <small className="mono">{i < 4 ? 'surface' : `${r.toFixed(1)}:1 ${r >= 4.5 ? 'AA' : r >= 3 ? 'AA large' : ''}`}</small>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Brand() {
  return (
    <>
      <RevealInit />
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Brand sections">
            <ul>
              <li><a href="#logo">Logo</a></li>
              <li><a href="#colour">Colour</a></li>
              <li><a href="#type">Type</a></li>
              <li><a href="#motif">Motif</a></li>
              <li><a href="#downloads">Downloads</a></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="b-hero canvas-bg">
          <div className="wrap b-hero-in">
            <div className="b-hero-copy">
              <p className="frame-label mono rise"><span>00</span>Brand guidelines</p>
              <h1 className="rise" style={{ ['--i' as string]: 1 }}>A square, a half circle, and the gap between them.</h1>
              <p className="sub rise" style={{ ['--i' as string]: 2 }}>
                The square is design: structure, grid, the thing you can measure. The half circle is intelligence. Together they read as a D, the gap is the I, and it is also the text cursor where every brief begins.
              </p>
            </div>
            <figure className="b-construct rise" style={{ ['--i' as string]: 3 }} aria-label="How the mark is built on a 128 unit grid">
              <svg viewBox="-16 -16 160 160" aria-hidden="true">
                <defs>
                  <pattern id="b-grid" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" className="b-gl" /></pattern>
                  <linearGradient id="b-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#02FEDC" /><stop offset=".5" stopColor="#5A5CFF" /><stop offset="1" stopColor="#F502FD" /></linearGradient>
                </defs>
                <rect width="128" height="128" fill="url(#b-grid)" className="b-gridbox" />
                <rect x="19" y="34" width="52" height="60" className="b-sq" />
                <path d="M79 34a30 30 0 0 1 0 60z" fill="url(#b-g)" />
                <circle cx="79" cy="64" r="30" className="b-guide" />
                <line x1="79" y1="20" x2="79" y2="108" className="b-guide" />
                <g className="b-meas">
                  <path d="M19 26h52M19 23v6M71 23v6" />
                  <path d="M71 102h8M71 99v6M79 99v6" />
                  <path d="M118 34v60M115 34h6M115 94h6" />
                  <path d="M79 64l21.2 -21.2" />
                </g>
                <g className="b-lab">
                  <text x="45" y="20" textAnchor="middle">52</text>
                  <text x="75" y="115" textAnchor="middle">8</text>
                  <text x="128" y="66" textAnchor="start">60</text>
                  <text x="103" y="40" textAnchor="start">r 30</text>
                </g>
              </svg>
              <figcaption className="mono">128 grid · square 52 × 60 · gap 8 · half circle r 30</figcaption>
            </figure>
          </div>
        </section>

        <section id="logo" className="sec">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>01</span>Logo</p>
              <h2>The mark and its lockups</h2>
              <p className="sub">Keep clear space around the mark equal to the gap times three. Use the glyph from 20 px up; below that, use the app tile, which the favicon is drawn from. The gradient only ever fills the half circle.</p>
            </header>
            <ul className="b-marks">
              {MARKS.map((m, i) => (
                <li key={m.f} data-reveal style={{ ['--i' as string]: i }}>
                  <a href={`/brand/${m.f}`} download className={`b-tile ${m.bg}`} aria-label={`Download ${m.t}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/brand/${m.f}`} alt="" width={128} height={128} />
                  </a>
                  <b>{m.t}</b>
                  <span>{m.d}</span>
                </li>
              ))}
            </ul>
            <ul className="b-lockups">
              {LOCKUPS.map((m, i) => (
                <li key={m.f} data-reveal style={{ ['--i' as string]: i % 2 }}>
                  <a href={`/brand/${m.f}`} download className={`b-tile wide ${m.bg}${m.f.includes('stacked') ? ' stacked' : ''}`} aria-label={`Download ${m.t} lockup`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/brand/${m.f}`} alt="" />
                  </a>
                  <b>{m.t}</b>
                </li>
              ))}
            </ul>
            <div className="b-donts" data-reveal>
              <p className="frame-label mono"><span>×</span>Don’t</p>
              <ul>
                <li>Close the gap, or fill the square with the gradient</li>
                <li>Use the gradient as a background, a button or a card fill</li>
                <li>Stretch, rotate, outline or add a drop shadow</li>
                <li>Set the wordmark in any face other than Host Grotesk</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="colour" className="sec">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>02</span>Colour</p>
              <h2>Two themes, three working colours</h2>
              <p className="sub">Neutrals do most of the work. Accent means you can click it. Verified means a check passed. Measure is for rulers, sizes and redlines. Ratios are measured against each theme’s canvas.</p>
            </header>
            <div className="b-gradient" data-reveal>
              <span className="mono">Signature gradient · 135° · #02FEDC → #5A5CFF → #F502FD · the mark and one moment per view</span>
              <ul>{BRAND.map((c) => <li key={c.h}><i style={{ background: c.h }} /><b>{c.n}</b><span className="mono">{c.h}</span><small>{c.r}</small></li>)}</ul>
            </div>
            <div className="b-pals">
              <Palette name="Dark" colours={DARK} />
              <Palette name="Light" colours={LIGHT} />
            </div>
          </div>
        </section>

        <section id="type" className="sec">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>03</span>Type</p>
              <h2>One grotesk, one mono</h2>
              <p className="sub">Host Grotesk does display and body, so the voice stays the same from a 112 px headline to a 14 px label. Geist Mono marks anything measured, named or typed. Both are SIL Open Font License, free on Google Fonts.</p>
            </header>
            <div className="b-type">
              <div data-reveal><span className="mono">Display · Host Grotesk 580 · −0.055em · line 0.95</span><p className="t-display">Brief in. Finished design out.</p></div>
              <div data-reveal style={{ ['--i' as string]: 1 }}><span className="mono">Body · Host Grotesk 400 · line 1.55</span><p className="t-body">Design Intelligence reads your brief, commits to a direction and solves colour, type and layout. Then it checks the page in a real browser and fixes what breaks.</p></div>
              <div data-reveal style={{ ['--i' as string]: 2 }}><span className="mono">Labels and code · Geist Mono 400/500</span><p className="t-mono">di_load_skill({'{'} name: &quot;di-landing-pages&quot; {'}'}) · 18.9 s · 0 issues</p></div>
            </div>
          </div>
        </section>

        <section id="motif" className="sec">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>04</span>Motif</p>
              <h2>The page is a canvas</h2>
              <p className="sub">DI designs, so the brand borrows the tools of design. Five pieces, used sparingly: they label, measure and select real things, never decorate empty space.</p>
            </header>
            <ul className="b-motifs">
              <li data-reveal><div className="m-demo"><p className="frame-label mono"><span>02</span>Work</p></div><b>Frame label</b><span>Numbers and names a section, the way a design tool names a frame.</span></li>
              <li data-reveal style={{ ['--i' as string]: 1 }}><div className="m-demo"><div className="sel-box m-sel">Selected</div></div><b>Selection box</b><span>An accent outline with four handles around the thing in focus.</span></li>
              <li data-reveal style={{ ['--i' as string]: 2 }}><div className="m-demo"><span className="redline redline-x mono m-red"><i />1440<i /></span></div><b>Redline</b><span>Magenta measurements. Only real numbers.</span></li>
              <li data-reveal style={{ ['--i' as string]: 3 }}><div className="m-demo m-dots" /><b>Dotted canvas</b><span>A 24 px dot grid that fades out from the focal point.</span></li>
              <li data-reveal style={{ ['--i' as string]: 4 }}><div className="m-demo"><span className="m-cursor">Brief in<i className="cursor" /></span></div><b>Cursor</b><span>The gap in the mark, standing up. It blinks where typing starts.</span></li>
            </ul>
            <div className="b-motion" data-reveal>
              <div className="motion-demo" aria-hidden="true"><Logo size={120} /></div>
              <div>
                <h3>Motion</h3>
                <p>The gap breathes: square and half circle part, then settle. Content rises 16 px out of a light blur on a fast-out curve. Nothing loops that the visitor didn’t start, except the cursor and this mark, and every animation has a still version for reduced motion.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="downloads" className="sec">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>05</span>Downloads</p>
              <h2>Everything in one place</h2>
            </header>
            <ul className="b-downloads" data-reveal>
              {[['tokens.css', 'CSS variables, both themes'], ['tokens.json', 'Design tokens'], ['di-mark.svg', 'App tile (SVG)'], ['favicon.svg', 'Favicon (SVG)'], ['../icon-512.png', 'App icon (512 PNG)'], ['../og.png', 'Social card (1200 × 630)']].map(([f, t]) => (
                <li key={f}><a href={`/brand/${f}`} download><span>{t}</span><span className="mono">{f.replace('../', '')} ↓</span></a></li>
              ))}
            </ul>
            <p className="b-note">The full pack, with outlined wordmarks that render the same everywhere, lives in the repo under <code>assets/brand</code>. Rebuild it with <code>python3 scripts/brand/build_brand.py</code> and <code>node scripts/brand/render_png.mjs</code>.</p>
          </div>
        </section>
      </main>
      <footer className="foot">
        <div className="wrap foot-in">
          <Lockup size={22} />
          <p className="mono">Design Intelligence brand guidelines.</p>
          <ul><li><Link href="/">Home</Link></li><li><Link href="/studio">Studio</Link></li></ul>
        </div>
      </footer>
    </>
  );
}
