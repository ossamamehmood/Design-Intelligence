import Link from 'next/link';
import brain from '@/lib/brain.json';
import { PROVIDERS } from '@/lib/providers';
import { KINDS } from '@/lib/prompt';
import HeroDemo from '@/components/landing/HeroDemo';
import { CompareSlider, InstallTabs, KeyRotation, Marquee, RevealInit } from '@/components/landing/Interactive';
import { Logo } from '@/components/Logo';
import './landing.css';

const REPO = 'https://github.com/ossamamehmood/Design-Intelligence';

const STEPS = [
  { n: '01', t: 'Read the brief', d: 'Brand, audience, tone, colours and constraints are pulled out word for word. Your words are the spec; nothing gets "improved" away.' },
  { n: '02', t: 'Choose a direction', d: 'Thirteen design archetypes are scored against your brief and what the community rated highest. Three distinct concepts, one committed choice.' },
  { n: '03', t: 'Solve the system', d: 'Colour in OKLCH with every text pair solved to WCAG AA, a fluid type scale, spacing, radius and motion tokens. Before a single pixel.' },
  { n: '04', t: 'Load the right skills', d: `A router picks from ${brain.skillCount} vetted skills (Impeccable, Hallmark, Taste, Emil Kowalski, GreenSock, three.js, Meng To and more) for this exact job.` },
  { n: '05', t: 'Compose with the best model', d: 'Your strongest key writes the design inside that system. Rate limit? It switches to the next key mid-flight, without you noticing.' },
  { n: '06', t: 'Audit, fix, learn', d: 'Contrast, overflow, hierarchy and slop tells are checked in the page itself and fixed on request. What you keep teaches DI for everyone.' },
];

const EXPORTS: Array<{ t: string; d: string; big?: boolean; wide?: boolean }> = [
  { t: 'Figma', d: 'Editable layers: paste the SVG or use the DI plugin for frames and real text.', big: true },
  { t: 'React', d: 'A typed component with its styles, ready for Next.js.' },
  { t: 'HTML', d: 'One clean, self-contained file.' },
  { t: 'PNG · JPEG', d: 'Retina captures, any slide.' },
  { t: 'PDF', d: 'Decks and posters, page per slide.' },
  { t: 'SVG', d: 'Native vectors, not screenshots.', wide: true },
  { t: 'Tokens', d: 'CSS, DTCG JSON and Tailwind v4.', wide: true },
];

export default function Home() {
  const providers = PROVIDERS.filter((p) => p.id !== 'custom').map((p) => ({ name: p.name.replace(/ \(.*\)/, ''), free: Boolean(p.free) }));
  providers.push({ name: 'Ollama · LM Studio · any OpenAI-compatible', free: true });
  return (
    <>
      <RevealInit />
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="wrap nav-in">
          <Link href="/" className="brand" aria-label="DI Studio home">
            <Logo />
            <span>DI Studio</span>
          </Link>
          <nav aria-label="Primary">
            <ul>
              <li><a href="#how">How it thinks</a></li>
              <li><a href="#models">Any model</a></li>
              <li><a href="#export">Export</a></li>
              <li><a href="#build">Developers</a></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <a className="gh" href={REPO} aria-label="Design Intelligence on GitHub">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.41-2.7 5.38-5.26 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" /></svg>
            </a>
            <Link href="/studio" className="btn btn-sm btn-signal">Open Studio</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="wrap hero-in">
            <div className="hero-copy">
              <p className="eyebrow" data-reveal>Open source · any AI · no account</p>
              <h1 data-reveal style={{ ['--i' as string]: 1 }}>
                Design, with <span className="serif">intelligence.</span>
              </h1>
              <p className="lede" data-reveal style={{ ['--i' as string]: 2 }}>
                Describe a website, app, brand, poster or deck. DI Studio picks a direction, solves the design system, writes the design with your best AI model and audits it before you see it.
              </p>
              <div className="hero-cta" data-reveal style={{ ['--i' as string]: 3 }}>
                <Link href="/studio" className="btn btn-signal">
                  Start designing
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </Link>
                <a href="#build" className="btn btn-ghost">Install the skills</a>
              </div>
              <p className="hero-note mono" data-reveal style={{ ['--i' as string]: 4 }}>Free to use. No key, no account. Add your own AI key any time for premium models.</p>
            </div>
            <div className="hero-demo" data-reveal style={{ ['--i' as string]: 2 }}>
              <HeroDemo />
            </div>
          </div>
        </section>

        <section className="band" aria-label="Supported AI providers">
          <Marquee items={providers} />
        </section>

        <section className="stats wrap" aria-label="DI Studio in numbers">
          {[
            [String(brain.skillCount), 'vetted design skills, routed per job'],
            [String(PROVIDERS.length - 1) + '+', 'AI providers, free and paid'],
            [String(KINDS.length), 'kinds of design, from posters to dashboards'],
            ['0', 'accounts, servers or keys stored by us'],
          ].map(([n, l], i) => (
            <div className="stat" key={l} data-reveal style={{ ['--i' as string]: i }}>
              <b>{n}</b>
              <span>{l}</span>
            </div>
          ))}
        </section>

        <section id="how" className="how">
          <div className="wrap how-in">
            <div className="how-head">
              <p className="eyebrow">How it thinks</p>
              <h2>
                A creative director <span className="serif">before</span> a code generator.
              </h2>
              <p className="sub">Most AI design tools start typing. DI decides first, then holds the model to its decisions. That's the difference you see.</p>
            </div>
            <ol className="rail" data-rail>
              {STEPS.map((s) => (
                <li key={s.n} data-step>
                  <span className="n mono">{s.n}</span>
                  <div>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="slop">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">No slop</p>
              <h2>
                Same prompt. <span className="serif">Different</span> standards.
              </h2>
              <p className="sub">Purple gradients, centred everything, emoji icons and lorem ipsum get caught before you ever see them. Drag to compare.</p>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}>
              <CompareSlider />
            </div>
            <ul className="tells mono" data-reveal style={{ ['--i' as string]: 2 }}>
              {['gradient overuse', 'centred everything', 'emoji icons', 'weak hierarchy', 'placeholder copy', 'clichés', 'monotonous rhythm', 'low contrast', 'overflow'].map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </section>

        <section id="models" className="models">
          <div className="wrap models-in">
            <div data-reveal>
              <p className="eyebrow">Free models built in</p>
              <h2>
                Free by default. <span className="serif">Better</span> with your key.
              </h2>
              <p className="sub">
                DI works free out of the box: a built-in pool of free models that needs no key and no sign-up (Kilo Gateway, OVHcloud, Pollinations, LLM7 and more). Every model is tested on real designs, and DI picks the best one for each job and switches the moment one is busy. Paste your own keys for priority and premium models; DI recognises them, ranks their models, and keeps the free pool as backup.
              </p>
              <ul className="checks">
                <li>Anthropic, OpenAI, Gemini, Grok, DeepSeek, Kimi, GLM, Qwen, Mistral</li>
                <li>Built-in free pool: no key, no account, rotates across free models</li>
                <li>Local models through Ollama or LM Studio</li>
                <li>Keys live in your browser and are never stored on a server</li>
              </ul>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}>
              <KeyRotation />
            </div>
          </div>
        </section>

        <section className="kinds">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">What it makes</p>
              <h2>
                From a logo to a <span className="serif">launch</span>.
              </h2>
            </div>
            <ul className="kind-grid">
              {KINDS.map((k, i) => (
                <li key={k.id} data-reveal style={{ ['--i' as string]: i % 5 }}>
                  <Link href={`/studio?kind=${k.id}`}>
                    <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                    <b>{k.label}</b>
                    <small>{k.height ? `${k.width}×${k.height}` : 'Responsive'}</small>
                  </Link>
                </li>
              ))}
              <li className="kind-more" data-reveal style={{ ['--i' as string]: 4 }}>
                <Link href="/studio">
                  <span className="mono">+</span>
                  <b>Something else?</b>
                  <small>Describe it. DI adapts.</small>
                </Link>
              </li>
            </ul>
          </div>
        </section>

        <section id="export" className="export">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">Export anywhere</p>
              <h2>
                Out of DI, into <span className="serif">anything</span>.
              </h2>
            </div>
            <div className="bento">
              {EXPORTS.map((e, i) => (
                <article key={e.t} className={e.big ? 'big' : e.wide ? 'wide' : ''} data-reveal style={{ ['--i' as string]: i % 4 }}>
                  <h3>{e.t}</h3>
                  <p>{e.d}</p>
                  {e.big && (
                    <div className="layers" aria-hidden="true">
                      {['Frame · Hero', 'Text · Headline', 'Frame · Features', 'Vector · Logo', 'Text · Button'].map((l, n) => (
                        <span key={l} style={{ ['--d' as string]: n }}>{l}</span>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="learn">
          <div className="wrap learn-in">
            <div data-reveal>
              <p className="eyebrow">Learns on its own</p>
              <h2>
                Every rating makes the <span className="serif">next</span> design better.
              </h2>
              <p className="sub">
                DI watches what people actually keep: the direction they pick, what they export, what they rate and which models deliver. Every two hours it retrains itself, evolves new design strategies, and puts them live. Anonymous by design: no briefs, no names, no keys.
              </p>
            </div>
            <ol className="loop" data-reveal style={{ ['--i' as string]: 1 }}>
              {[
                ['Observe', 'Picks, exports, ratings and model results'],
                ['Retrain', 'Every 2 hours, bounded and spam-resistant'],
                ['Evolve', 'New prompt strategies compete; winners get traffic'],
                ['Improve', 'Live for everyone, no deploy needed'],
              ].map(([t, d], i) => (
                <li key={t}>
                  <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                  <b>{t}</b>
                  <small>{d}</small>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="build" className="build">
          <div className="wrap build-in">
            <div data-reveal>
              <p className="eyebrow">For developers and agents</p>
              <h2>
                The same brain, inside <span className="serif">your</span> agent.
              </h2>
              <p className="sub">DI is also a skill pack and MCP server for Claude Code, Cursor, Codex, Gemini CLI, VS Code and 15 more clients. One line installs it all.</p>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}>
              <InstallTabs />
            </div>
          </div>
        </section>

        <section className="final">
          <div className="wrap">
            <h2 data-reveal>
              Stop shipping <span className="serif">defaults</span>.
            </h2>
            <div className="final-cta" data-reveal style={{ ['--i' as string]: 1 }}>
              <Link href="/studio" className="btn btn-signal">Open DI Studio</Link>
              <a href={REPO} className="btn btn-ghost">Star on GitHub</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap foot-in">
          <div className="brand">
            <Logo />
            <span>DI Studio</span>
          </div>
          <p className="mono">Built on Design Intelligence by Ossama Mehmood. Generated copy and numbers are samples to replace before publishing.</p>
          <ul>
            <li><a href={REPO}>GitHub</a></li>
            <li><Link href="/studio">Studio</Link></li>
            <li><a href="https://ossamamehmood.com">ossamamehmood.com</a></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
