import Link from 'next/link';
import { LANGS } from '@/lib/lang';
import brain from '@/lib/brain.json';
import { KINDS } from '@/lib/prompt';
import { FAQS, faqJsonLd } from '@/lib/faq';
import refs from '@/lib/refs.json';
import { liveCatalog, workingCount } from '@/lib/liveCatalog';
import Film from '@/components/landing/Film';
import HeroBrief from '@/components/landing/HeroBrief';
import LiveCanvas from '@/components/landing/LiveCanvas';
import LogoRail from '@/components/landing/LogoRail';
import ThemeDemo from '@/components/landing/ThemeDemo';
import WorkGallery from '@/components/landing/WorkGallery';
import { liveFrames } from '@/lib/liveSites';
import DesignWall from '@/components/landing/DesignWall';
import { WALL } from '@/lib/showcase';
import { CompareSlider, InstallTabs, RevealInit } from '@/components/landing/Interactive';
import { Lockup, Logo } from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import './landing.css';
import { FAMILIES, STYLES } from '@/lib/styles';
import { EXPORTS, MOTION_EXPORTS } from '@/lib/exportList';

const REPO = 'https://github.com/ossamamehmood/Design-Intelligence';

// The numbers on the strip come from the data the Studio runs on, so they stay true after every update.
const spec = (liveModels: number): Array<[string, number, string]> => [
  ['Skills', brain.skillCount, 'design playbooks, scanned and made safe before use'],
  ['Design references', refs.cards.length, 'real design systems to learn from'],
  ['Free models', liveModels, 'tested daily, raced on every design'],
  ['Formats', KINDS.length, 'from landing pages to infographics, App Store shots and print'],
  ['Languages', LANGS.length, 'right to left included, in fonts made for each script'],
  ['Styles', STYLES.length, `in ${FAMILIES.length} families, named in a brief or picked`],
  ['Exports', EXPORTS.length, 'Figma, Photoshop, PowerPoint, PDF, code, tokens and more'],
  ['Motion exports', MOTION_EXPORTS.length, 'video, reels with music and voice, HyperFrames, Lottie and a logo kit, each checked'],
];

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://di-studio.vercel.app';

// Structured data for search engines: who makes DI, the site, and the app itself (free).
const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'Design Intelligence', alternateName: 'DI', url: SITE, logo: `${SITE}/icon-512.png`, sameAs: [REPO] },
    { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'Design Intelligence', url: SITE, publisher: { '@id': `${SITE}/#org` }, inLanguage: 'en' },
    {
      '@type': 'SoftwareApplication',
      name: 'DI Studio',
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web',
      url: `${SITE}/studio`,
      description: 'An AI design studio: write a brief and get a finished website, app screen, brand identity, deck, social post or motion piece, checked in a real browser. Free models, no sign-up.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@id': `${SITE}/#org` },
      featureList: [`${brain.skillCount} security-scanned design skills`, `${KINDS.length} formats`, 'Export to Figma, React, HTML, PNG, PDF, print-ready PDF, SVG and PowerPoint', `Designs in ${LANGS.length} languages`, 'Turn a picture into an editable design', 'Remote MCP server and HTTP API'],
    },
    faqJsonLd(),
  ],
};


const STEPS = [
  { at: '0.0 s', t: 'Read the brief', d: 'Brand, audience, tone, colours and constraints come out word for word. Your words are the spec; nothing gets "improved" away.', chips: ['Kiln', 'Lisbon', 'warm', 'hands-on'] },
  { at: '0.4 s', t: 'Pick a direction', d: 'Thirteen design directions are scored against the brief and against what people rated highest. One committed choice, with two runners-up kept in your pocket.', chips: ['Editorial warmth', '92 / 100'] },
  { at: '0.6 s', t: 'Solve the system', d: 'Colour in OKLCH with every text pair solved to WCAG AA, a fluid type scale, spacing, radius and motion tokens. All before a single pixel.', chips: ['AA 12.6:1', 'Fraunces + Inter', '1.25 scale'] },
  { at: '0.8 s', t: 'Load the right skills', d: `A router picks from ${brain.skillCount} vetted design skills for this exact job, so the model writes inside a playbook instead of guessing.`, chips: ['di-landing-pages', 'di-typography'] },
  { at: '1-25 s', t: 'Race the free models', d: 'Three free models write at once. A judge scores the copy, the best answer wins, and a busy model gets swapped mid-flight without you noticing.', chips: ['Qwen', 'DeepSeek', 'Kilo'] },
  { at: '25-30 s', t: 'Check and fix', d: 'The page renders in a real browser at 390, 820 and 1440 px. Contrast, overflow, tap targets and template clichés get caught and fixed before you see them.', chips: ['0 issues', '390 · 820 · 1440'] },
];

const SKILLS = [
  { n: 'di-ad-creative', d: 'Ads that stop the scroll: hook formulas, offers, safe zones per placement and variant matrices.', fresh: true },
  { n: 'di-logo-design', d: 'Logos from brief to SVG: the seven types, concept methods, optical geometry and 16 px tests.', fresh: true },
  { n: 'di-copywriting', d: 'The words when a brief has none: promise, proof, action, and no filler.', fresh: true },
  { n: 'di-landing-pages', d: 'One promise per page, hero patterns, a section library, conversion and launch checklists.', fresh: true },
  { n: 'di-react-motion-kit', d: 'Split-text reveals, spotlight cards, magnetic buttons, aurora and grid backgrounds, in React and CSS.', fresh: true },
  { n: 'di-react-animation', d: 'Motion, GSAP and View Transitions in React: timing tokens, exits, layout, hydration-safe.', fresh: true },
  { n: 'di-precision-ui', d: 'The quiet precision of developer tools: hairlines, states, keyboard paths, honest loading.', fresh: true },
  { n: 'di-launch-film', d: 'Five-act launch films: voiceover timing, shot lists, sound, captions and deliverables.', fresh: true },
  { n: 'di-remotion-video', d: 'Films in code with Remotion, free Kokoro voiceover and a synthesised score. Ships our own film.', fresh: true },
  { n: 'di-web-design', d: 'Layout, rhythm and hierarchy for sites that feel designed, not assembled.' },
  { n: 'di-brand-identity', d: 'Marks, lockups, palettes and guidelines that hold up at 16 px and on a billboard.' },
  { n: 'di-typography', d: 'Pairings, fluid scales, measure and the details that make type read as intentional.' },
  { n: 'di-anti-slop-design', d: 'The tells of generic AI design, and what to do instead of each one.' },
  { n: 'di-layout-qa', d: 'Overflow, alignment, contrast and tap targets, checked in a real browser.' },
  { n: 'di-motion-design', d: 'Motion systems with purpose: durations, easings, choreography, reduced motion.' },
];

const TRANSCRIPT = [
  'Every design starts as a blank canvas.',
  'Most AI tools fill it with the same page. Same template. Same gradient. Same guess.',
  'Design Intelligence decides first.',
  'It reads your brief, commits to a direction, and solves the colour, the type, and the grid.',
  'Then it builds the page, checks it in a real browser at every width, and fixes what breaks.',
  'Websites, brands, decks and posts. Every one designed, not templated.',
  'And it works inside the AI tools you already use.',
  'Design Intelligence. Brief in. Finished design out.',
];

// Full pages under the Standards comparison: hover to scroll each one top to bottom.
const STD_REEL: Array<[string, string, string]> = [
  ['corvid-labs-landing', 'Corvid Labs', 'AI security'],
  ['kelpie-landing', 'Kelpie', 'Ocean packaging'],
  ['monolith-landing', 'Monolith', 'Architecture studio'],
  ['saffron-salt-landing', 'Saffron & Salt', 'Supper club'],
];

const CHECKS = ['Text contrast 4.5:1 or better', 'No sideways scroll at 390 px', 'Tap targets 44 px or larger', 'Headings in order', 'Images sized, zero layout shift', 'No emoji icons or lorem ipsum'];

function Arrow() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

/** A section's "frame label", the way a design tool names a frame. */
function Frame({ n, children }: { n: string; children: React.ReactNode }) {
  return <p className="frame-label mono"><span>{n}</span>{children}</p>;
}

// The free-model count follows the latest measurement on the learning branch, re-read at most once an hour.
export const revalidate = 3600;

export default async function Home() {
  const [SPEC, frames] = await Promise.all([liveCatalog().then((c) => spec(workingCount(c))), liveFrames()]);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, '\\u003c') }} />
      <RevealInit />
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Primary">
            <ul>
              <li><a href="#film">Film</a></li>
              <li><a href="#work">Work</a></li>
              <li><a href="#how">How it works</a></li>
              <li><a href="#build">Skills</a></li>
              <li><Link href="/canvas">Canvas</Link></li>
              <li><Link href="/connect">Use anywhere</Link></li>
              <li><Link href="/brand">Brand</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <a className="icon-btn" href={REPO} aria-label="Design Intelligence on GitHub">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
            </a>
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* ------------------------------------------------------------------ hero */}
        <section className="hero canvas-bg">
          <div className="wrap">
            <div className="hero-copy">
              <p className="hero-tag mono rise" style={{ ['--i' as string]: 0 }}>
                <span className="dot" aria-hidden="true" />Free models · No API keys<span className="tag-more"> · Works inside any AI</span>
              </p>
              <h1 className="hero-title">
                <span className="line rise" style={{ ['--i' as string]: 1 }}>Brief in.<i className="cursor" aria-hidden="true" /></span>
                <span className="line rise" style={{ ['--i' as string]: 2 }}>Finished design out.</span>
              </h1>
              <p className="lede rise" style={{ ['--i' as string]: 3 }}>
                Design Intelligence reads your brief, commits to a direction and solves colour, type and layout. Then it checks the page in a real browser and fixes what breaks, before you see it.
              </p>
              <div className="rise" style={{ ['--i' as string]: 4 }}><HeroBrief /></div>
            </div>
          </div>
          <div id="film" className="wrap hero-stage rise" style={{ ['--i' as string]: 5 }}>
            <div className="sel-box"><Film transcript={TRANSCRIPT} /></div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ works with */}
        <section className="works" aria-labelledby="works-h">
          <div className="wrap works-head">
            <p className="mono">Works with</p>
            <h2 id="works-h">Lives inside the AI you already use.</h2>
            <p>Ask for a design in ChatGPT, Claude, Cursor or your terminal. DI designs on free models by default, or on any of these with your own key.</p>
          </div>
          <LogoRail />
        </section>

        {/* ------------------------------------------------------------------ live canvas */}
        <section id="live" className="sec film-sec">
          <div className="wrap">
            <header className="sec-head split" data-reveal>
              <div>
                <Frame n="02">Live</Frame>
                <h2>Watch it think, then build.</h2>
              </div>
              <p className="sub">A brief goes in. DI picks a direction, sets the type and the grid, renders the page and checks it at every width, in front of you.</p>
            </header>
            <div className="hero-stage live-stage" data-reveal style={{ ['--i' as string]: 1 }}>
              <LiveCanvas />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ spec strip */}
        <section className="spec" aria-label="Design Intelligence in numbers">
          <div className="wrap">
            <header className="spec-head">
              <p className="mono spec-kicker">By the numbers</p>
              <h2 className="spec-title">Everything DI knows and makes, counted live.</h2>
              <p className="spec-note">Free to use, no key needed. These numbers come straight from the code and the daily model check, so they move when DI does.</p>
            </header>
            <dl className="spec-row">
              {SPEC.map(([k, v, d]) => (
                <div key={k}><dt className="mono">{k}</dt><dd>{v}</dd><small>{d}</small></div>
              ))}
            </dl>
          </div>
        </section>

        {/* ------------------------------------------------------------------ work */}
        <section id="work" className="sec work">
          <div className="wrap">
            <header className="sec-head work-head" data-reveal>
              <div>
                <Frame n="03">Featured work</Frame>
                <h2>Featured work by DI Studio.<br /><span className="h-mute">Nothing retouched.</span></h2>
              </div>
              <div>
                <p className="sub">Websites, apps, dashboards, phones, posts, stories, posters, covers, brands, logos, decks, ads and emails, each from a one-line brief on free models. Hover a row to stop it, filter by format, or tap a piece to see it full size with its brief.</p>
                <dl className="work-stats">
                  <div><dt>Pieces</dt><dd>{WALL.length}</dd></div>
                  <div><dt>Formats</dt><dd>{new Set(WALL.map((w) => w.kind)).size}</dd></div>
                  <div><dt>Categories</dt><dd>{new Set(WALL.map((w) => w.cat)).size}</dd></div>
                  <div><dt>Edits by hand</dt><dd>0</dd></div>
                </dl>
              </div>
            </header>
          </div>
          <DesignWall />
          <div className="wrap">
            <div className="work-live" data-reveal>
              <div>
                <h3>Scroll the pages it built.</h3>
                <p>Real sites shipped with DI&apos;s skills, kept up to date on their own, then pages straight out of the Studio. Pick one and scroll it top to bottom.</p>
              </div>
              <Link href="/studio" className="btn btn-ghost">Write your own brief<Arrow /></Link>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}><WorkGallery frames={frames} /></div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ how */}
        <section id="how" className="sec how">
          <div className="wrap how-in">
            <header className="how-head" data-reveal>
              <Frame n="04">Process</Frame>
              <h2>It decides before it types.</h2>
              <p className="sub">Most AI design tools start writing code straight away. DI works like a creative director first, then holds the model to its decisions. Here is one real run, Kiln, second by second.</p>
              <Link href="/studio" className="btn btn-ghost">Try a brief<Arrow /></Link>
            </header>
            <ol className="rail" data-rail>
              {STEPS.map((s, n) => (
                <li key={s.t} data-step>
                  <span className="node mono" aria-hidden="true">{String(n + 1).padStart(2, '0')}</span>
                  <div className="step">
                    <p className="step-at mono">{s.at}</p>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                    <div className="chips">{s.chips.map((c) => <span key={c} className="mono">{c}</span>)}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------------ standards */}
        <section className="sec standards">
          <div className="wrap">
            <header className="sec-head split" data-reveal>
              <div>
                <Frame n="05">Standards</Frame>
                <h2>Same prompt. Different standards.</h2>
              </div>
              <p className="sub">One brief, two results. On the right is the real page DI made, in one try on a free model. On the left is what you usually get: purple gradients, emoji icons and lorem ipsum. Drag to compare.</p>
            </header>
            <div className="std-grid">
              <div data-reveal style={{ ['--i' as string]: 1 }}>
                <p className="std-prompt"><b className="mono">Brief</b>Landing page for Kinetica, an AI personal trainer that watches your form through the camera. Energetic, dark.</p>
                <div className="sel-box"><CompareSlider /></div>
              </div>
              <ul className="audit" data-reveal style={{ ['--i' as string]: 2 }} aria-label="Checks DI runs on every page">
                {CHECKS.map((c) => <li key={c}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>{c}</li>)}
              </ul>
            </div>
            <div className="std-reel" data-reveal style={{ ['--i' as string]: 3 }}>
              <div className="std-reel-head">
                <h3>Every page passes the same checks.</h3>
                <Link href="/work">See all {WALL.length} designs</Link>
              </div>
              <ul>
                {STD_REEL.map(([id, name, what]) => (
                  <li key={id}>
                    <Link href="/work" className="std-page" aria-label={`${name}, ${what}: see it in the gallery`}>
                      <img src={`/showcase/work/${id}-full.webp`} alt="" loading="lazy" decoding="async" />
                    </Link>
                    <p>{name}<span>{what}</span></p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ theme */}
        <section id="theme" className="sec theme-sec">
          <div className="wrap">
            <header className="sec-head split" data-reveal>
              <div>
                <Frame n="06">Theme</Frame>
                <h2>Change the whole look in one click.</h2>
              </div>
              <p className="sub">Mode, colour, corners and type cascade across the entire design without rewriting a word. Leave them on Auto and DI picks what suits the direction, like a gradient for a tech brand and a solid accent for an editorial one.</p>
            </header>
            <div data-reveal style={{ ['--i' as string]: 1 }}><ThemeDemo /></div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ formats */}
        <section id="make" className="sec make">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <Frame n="07">Formats</Frame>
              <h2>From a logo to a launch.</h2>
            </header>
            <div className="bento">
              <article className="cell c-web sel-hover" data-reveal>
                <div className="cell-copy"><h3>Websites and apps</h3><p>Responsive pages with motion, real copy and working layouts. Checked at three widths.</p></div>
                <div className="phones" aria-hidden="true">
                  {['corvid', 'kinetica', 'kelpie'].map((id) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={id} src={`/showcase/${id}-mobile.webp`} alt="" loading="lazy" width={390} height={844} />
                  ))}
                </div>
              </article>
              <article className="cell c-brand sel-hover" data-reveal style={{ ['--i' as string]: 1 }}>
                <div className="brand-demo" aria-hidden="true">
                  <span className="bd-mark">K</span>
                  <span className="bd-pal">{['#F7F4EF', '#9A523C', '#FFF4F1', '#211F1C'].map((c) => <i key={c} style={{ background: c }} />)}</span>
                </div>
                <div className="cell-copy"><h3>Brands</h3><p>Logo concepts, lockups, palettes, type and guidelines.</p></div>
              </article>
              <article className="cell c-motion sel-hover" data-reveal style={{ ['--i' as string]: 2 }}>
                <div className="motion-demo" aria-hidden="true"><Logo size={84} /></div>
                <div className="cell-copy"><h3>Motion and video</h3><p>Logo stings, reels and launch films as MP4, Lottie or Remotion code.</p></div>
              </article>
              <article className="cell c-deck sel-hover" data-reveal style={{ ['--i' as string]: 1 }}>
                <div className="deck-demo" aria-hidden="true">
                  {/* eslint-disable @next/next/no-img-element */}
                  <img className="dd-deck" src="/showcase/formats/deck-ledgerly-title.webp" alt="" loading="lazy" width={1120} height={630} />
                  <img className="dd-post dd-a" src="/showcase/formats/post-harbour-teal.webp" alt="" loading="lazy" width={640} height={800} />
                  <img className="dd-post dd-b" src="/showcase/formats/post-brewlab-green.webp" alt="" loading="lazy" width={640} height={800} />
                  {/* eslint-enable @next/next/no-img-element */}
                </div>
                <div className="cell-copy"><h3>Decks, posts and ads</h3><p>Pitch decks, carousels, stories, posters, thumbnails, covers and ad sets, sized exactly.</p></div>
              </article>
              <article className="cell c-export sel-hover" data-reveal style={{ ['--i' as string]: 2 }}>
                <div className="cell-copy"><h3>Out to anything</h3><p>Editable Figma layers, React, clean HTML, PNG, PDF, SVG and design tokens.</p></div>
                <div className="layers" aria-hidden="true">
                  {['Frame · Hero', 'Text · Headline', 'Frame · Features', 'Vector · Logo', 'Text · Button'].map((l, n) => <span key={l} className="mono" style={{ ['--d' as string]: n }}>{l}</span>)}
                </div>
              </article>
            </div>
            <ul className="kinds" data-reveal>
              {KINDS.map((k) => <li key={k.id}><Link href={`/studio?kind=${k.id}`}>{k.label}</Link></li>)}
              <li><Link href="/studio">Something else? Describe it.</Link></li>
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------------ build */}
        <section id="build" className="sec build">
          <div className="wrap">
            <header className="sec-head split" data-reveal>
              <div>
                <Frame n="08">Skills and MCP</Frame>
                <h2>The same brain, inside your agent.</h2>
              </div>
              <p className="sub">Everything DI knows lives in plain Markdown skills, with an MCP server and a REST API on top. Claude, ChatGPT, Cursor, Codex or a local model can search them, load them and run their scripts.</p>
            </header>
            <div className="build-grid">
              <div data-reveal style={{ ['--i' as string]: 1 }}><InstallTabs /></div>
              <pre className="call mono" data-reveal style={{ ['--i' as string]: 2 }}><code>
                <span className="c">{'// from Claude, ChatGPT, Cursor or a local model'}</span>{'\n'}
                <span className="f">di_search_skills</span>{'({ query: "landing page hero motion" })\n'}
                <span className="c">{'→ di-landing-pages, di-react-motion-kit'}</span>{'\n\n'}
                <span className="f">di_load_skill</span>{'({ name: "di-landing-pages" })\n'}
                <span className="f">di_check_skill</span>{'({ skill: "---\\nname: my-skill..." })\n'}
                <span className="c">{'→ 92/100, passes the security scan'}</span>
              </code></pre>
            </div>
            <p className="build-note" data-reveal>Want a skill of your own? The <Link href="/skills">skill builder</Link> writes or improves one on free models, learns from references it scans first, and checks the result before you get it.</p>
            <ul className="skill-grid">
              {SKILLS.map((s, i) => (
                <li key={s.n} className="sel-hover" data-reveal style={{ ['--i' as string]: i % 4 }}>
                  <span className="mono">{s.n}{s.fresh && <em>New</em>}</span>
                  <p>{s.d}</p>
                </li>
              ))}
              <li className="skill-own" data-reveal style={{ ['--i' as string]: 3 }}>
                <Link href="/skills">
                  <span className="mono">your-skill-here</span>
                  <p>Describe a job and the skill builder writes it, scans it and checks it.</p>
                  <b>Build one <span aria-hidden="true">→</span></b>
                </Link>
              </li>
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------------ learn */}
        <section className="sec learn">
          <div className="wrap learn-in">
            <header data-reveal>
              <Frame n="09">Learning</Frame>
              <h2>Every rating makes the next design better.</h2>
              <p className="sub">DI notices what people keep: the direction they pick, what they export, what they rate and which models deliver. Every two hours it retrains and puts the winners live. No briefs, names or keys are stored. <Link href="/privacy#improve">How DI uses data</Link>.</p>
            </header>
            <ol className="loop" data-reveal style={{ ['--i' as string]: 1 }}>
              {[['Observe', 'Picks, exports, ratings, model results'], ['Retrain', 'Every 2 hours, bounded and spam-resistant'], ['Evolve', 'New strategies compete; winners get traffic'], ['Improve', 'Live for everyone, no deploy needed']].map(([t, d], i) => (
                <li key={t}><span className="mono">{String(i + 1).padStart(2, '0')}</span><b>{t}</b><small>{d}</small></li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------------ faq */}
        <section id="faq" className="sec faq" aria-labelledby="faq-h">
          <div className="wrap faq-in">
            <header data-reveal>
              <Frame n="10">Questions</Frame>
              <h2 id="faq-h">Everything people ask before their first brief.</h2>
              <p className="sub">Short answers. If yours isn’t here, <a href={`${REPO}/issues`}>ask on GitHub</a>.</p>
            </header>
            <div className="faq-list" data-reveal style={{ ['--i' as string]: 1 }}>
              {FAQS.map((f, i) => (
                <details key={f.q} className="faq-item" open={i === 0}>
                  <summary>
                    <span className="mono" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="faq-q">{f.q}</span>
                    <span className="faq-x" aria-hidden="true" />
                  </summary>
                  <div className="faq-a">
                    <p>{f.a}</p>
                    {f.link && (f.link.href.startsWith('/') ? <Link href={f.link.href}>{f.link.label} <span aria-hidden="true">→</span></Link> : <a href={f.link.href}>{f.link.label} <span aria-hidden="true">↗</span></a>)}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ final */}
        <section className="final canvas-bg">
          <div className="wrap">
            <div className="final-mark" data-reveal><Logo size={120} /></div>
            <h2 data-reveal style={{ ['--i' as string]: 1 }}>Stop shipping defaults.</h2>
            <p className="sub" data-reveal style={{ ['--i' as string]: 2 }}>Type one brief. Get a page you’d be happy to put your name on.</p>
            <div className="final-cta" data-reveal style={{ ['--i' as string]: 3 }}>
              <Link href="/studio" className="btn btn-primary">Open DI Studio<Arrow /></Link>
              <a href={REPO} className="btn btn-ghost">Star on GitHub</a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter note="Showcase pages are unedited DI output; their copy and numbers are samples." />
    </>
  );
}
