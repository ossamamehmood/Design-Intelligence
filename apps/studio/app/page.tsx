import Link from 'next/link';
import brain from '@/lib/brain.json';
import { KINDS } from '@/lib/prompt';
import Field from '@/components/landing/Field';
import Film from '@/components/landing/Film';
import HeroDemo from '@/components/landing/HeroDemo';
import { SHOWCASE } from '@/lib/showcase';
import { CompareSlider, InstallTabs, Marquee, RevealInit } from '@/components/landing/Interactive';
import { Lockup, Logo } from '@/components/Logo';
import './landing.css';

const REPO = 'https://github.com/ossamamehmood/Design-Intelligence';

const CLIENTS = ['Claude Code', 'Claude Desktop', 'ChatGPT', 'Cursor', 'Codex', 'Gemini CLI', 'VS Code', 'GitHub Copilot', 'Windsurf', 'Zed', 'Cline', 'Ollama', 'LM Studio'].map((name) => ({ name }));
const FREE = ['DeepSeek', 'Qwen', 'Kimi', 'GLM', 'Llama', 'Mistral', 'Nemotron', 'MiniMax', 'ERNIE', 'Gemma'].map((name) => ({ name, free: true }));

const STEPS = [
  { at: '0.0 s', t: 'Read the brief', d: 'Brand, audience, tone, colours and constraints come out word for word. Your words are the spec; nothing gets "improved" away.', chips: ['Kiln', 'Lisbon', 'warm', 'hands-on'] },
  { at: '0.4 s', t: 'Pick a direction', d: 'Thirteen design directions are scored against the brief and against what people rated highest. One committed choice, with two runners-up kept in your pocket.', chips: ['Editorial warmth', '92 / 100'] },
  { at: '0.6 s', t: 'Solve the system', d: 'Colour in OKLCH with every text pair solved to WCAG AA, a fluid type scale, spacing, radius and motion tokens. All before a single pixel.', chips: ['AA 12.6:1', 'Fraunces + Inter', '1.25 scale'] },
  { at: '0.8 s', t: 'Load the right skills', d: `A router picks from ${brain.skillCount} vetted design skills for this exact job, so the model writes inside a playbook instead of guessing.`, chips: ['di-landing-pages', 'di-typography'] },
  { at: '1-25 s', t: 'Race the free models', d: 'Three free models write at once. A judge scores the copy, the best answer wins, and a busy model gets swapped mid-flight without you noticing.', chips: ['Qwen', 'DeepSeek', 'Kilo'] },
  { at: '25-30 s', t: 'Check and fix', d: 'The page renders in a real browser at 390, 820 and 1440 px. Contrast, overflow, tap targets and template clichés get caught and fixed before you see them.', chips: ['0 issues', '390 · 820 · 1440'] },
];

const SKILLS = [
  { n: 'di-landing-pages', d: 'One promise per page, hero patterns, a section library, conversion and launch checklists.', fresh: true },
  { n: 'di-react-motion-kit', d: 'Split-text reveals, spotlight cards, magnetic buttons, aurora and grid backgrounds, in React and CSS.', fresh: true },
  { n: 'di-react-animation', d: 'Motion, GSAP and View Transitions in React: timing tokens, exits, layout, hydration-safe.', fresh: true },
  { n: 'di-vercel-grade-ui', d: 'The quiet precision of developer tools: hairlines, states, keyboard paths, honest loading.', fresh: true },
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
  'Every brief deserves a designer.',
  'Most AI tools just start typing. Same template. Same gradient. Same page as everyone else.',
  'Design Intelligence starts thinking. It reads your brief, picks a direction, and solves the colour, the type, and the layout.',
  'Then it checks every page in a real browser, and fixes what breaks before you ever see it.',
  'Websites. Brands. Decks. Posts. Even video.',
  'Free models, no keys. And it works inside Claude, ChatGPT, Cursor, or any AI you already use.',
  'Design Intelligence. Brief in. Finished design out.',
];

function Arrow() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export default function Home() {
  return (
    <>
      <RevealInit />
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={30} /></Link>
          <nav aria-label="Primary">
            <ul>
              <li><a href="#work">Work</a></li>
              <li><a href="#how">How it thinks</a></li>
              <li><a href="#skills">Skills</a></li>
              <li><a href="#film">Film</a></li>
              <li><Link href="/brand">Brand</Link></li>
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
        {/* ------------------------------------------------------------------ hero */}
        <section className="hero">
          <Field focus={[0.74, 0.42]} />
          <div className="hero-glow" aria-hidden="true" />
          <div className="wrap hero-in">
            <div className="hero-copy">
              <p className="eyebrow hero-rise" style={{ ['--i' as string]: 0 }}>Free · No API keys · Works inside any AI</p>
              <h1 className="hero-title">
                {'Brief in.'.split(' ').map((w, i) => <span key={i} className="w" style={{ ['--i' as string]: i + 1 }}>{w} </span>)}
                <br />
                {'Finished design out.'.split(' ').map((w, i) => <span key={i} className="w grad" style={{ ['--i' as string]: i + 3 }}>{w} </span>)}
              </h1>
              <p className="lede hero-rise" style={{ ['--i' as string]: 6 }}>
                Design Intelligence reads your brief, picks a direction and solves the colour, type and layout. Then it checks every page in a real browser and fixes what breaks, before you see it.
              </p>
              <div className="hero-cta hero-rise" style={{ ['--i' as string]: 7 }}>
                <Link href="/studio" className="btn btn-signal">Start designing<Arrow /></Link>
                <a href="#film" className="btn btn-ghost play-btn">
                  <span className="play-dot" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg></span>
                  Watch the film <span className="mono dim">0:42</span>
                </a>
              </div>
              <dl className="hero-stats hero-rise" style={{ ['--i' as string]: 8 }}>
                <div><dt>18-30 s</dt><dd>per finished page</dd></div>
                <div><dt>0</dt><dd>keys or accounts needed</dd></div>
                <div><dt>{brain.skillCount}</dt><dd>design skills, routed per job</dd></div>
              </dl>
            </div>
            <div className="hero-demo hero-rise" style={{ ['--i' as string]: 4 }}>
              <HeroDemo />
            </div>
          </div>
        </section>

        <section className="band" aria-label="Works inside these tools, with these free models">
          <p className="mono band-label">Works inside</p>
          <Marquee items={[...CLIENTS, ...FREE]} />
        </section>

        {/* ------------------------------------------------------------------ work */}
        <section id="work" className="work">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">The proof</p>
              <h2>Five briefs. Five pages. <span className="grad">One try each.</span></h2>
              <p className="sub">Every page below came straight out of DI on free models, in under 31 seconds, untouched. Hover to scroll the page, or open it live.</p>
            </div>
            <ul className="work-grid">
              {SHOWCASE.map((s, i) => (
                <li key={s.id} className={`work-card ${i < 2 ? 'big' : ''}`} data-reveal style={{ ['--i' as string]: i % 3 }}>
                  <a href={`/showcase/${s.id}.html`} target="_blank" rel="noopener" aria-label={`Open the ${s.name} page DI made, in a new tab`}>
                    <div className="work-bar" aria-hidden="true"><i /><i /><i /><span className="mono">{s.url}</span><em className="mono">{s.secs.toFixed(1)} s</em></div>
                    <div className="work-shot">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/showcase/${s.id}-long.webp`} alt={`The ${s.name} landing page, generated by DI`} loading="lazy" width={960} height={4800} />
                    </div>
                    <div className="work-meta">
                      <div>
                        <b>{s.name}</b>
                        <span className="mono">{s.direction} · {s.type}</span>
                      </div>
                      <span className="work-pal" aria-hidden="true">{s.palette.map((c) => <i key={c} style={{ background: c }} />)}</span>
                    </div>
                    <p className="work-brief">“{s.brief}”</p>
                    <p className="work-model mono">{s.model} <span>Open live ↗</span></p>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------------ film */}
        <section id="film" className="film-sec">
          <Field focus={[0.5, 0.55]} rings={26} className="soft" />
          <div className="wrap">
            <div className="section-head center" data-reveal>
              <p className="eyebrow">The launch film</p>
              <h2>Forty-two seconds. <span className="grad">Made with DI’s own skills.</span></h2>
              <p className="sub">Built in code with Remotion, voiced by Kokoro (an open model that runs offline) and scored by a few hundred lines of Python. The project ships in the repo, so your agent can make one too.</p>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}><Film /></div>
            <details className="transcript" data-reveal style={{ ['--i' as string]: 2 }}>
              <summary className="mono">Read the transcript</summary>
              {TRANSCRIPT.map((l) => <p key={l}>{l}</p>)}
            </details>
          </div>
        </section>

        {/* ------------------------------------------------------------------ how */}
        <section id="how" className="how">
          <div className="wrap how-in">
            <div className="how-head" data-reveal>
              <p className="eyebrow">How it thinks</p>
              <h2>A creative director <span className="grad">before</span> a code generator.</h2>
              <p className="sub">Most AI design tools start typing. DI decides first, then holds the model to its decisions. Here is one real run, Kiln, second by second.</p>
              <Link href="/studio" className="btn btn-ghost">Try a brief<Arrow /></Link>
            </div>
            <ol className="rail" data-rail>
              {STEPS.map((s) => (
                <li key={s.t} data-step>
                  <span className="at mono">{s.at}</span>
                  <span className="node" aria-hidden="true" />
                  <div className="step-body" data-at={s.at}>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>
                    <div className="chips">{s.chips.map((c) => <span key={c} className="mono">{c}</span>)}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------------ compare */}
        <section className="slop">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">No slop</p>
              <h2>Same prompt. <span className="grad">Different standards.</span></h2>
              <p className="sub">Purple gradients on everything, centred everything, emoji icons and lorem ipsum get caught before you ever see them. Drag to compare.</p>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}><CompareSlider /></div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ what it makes */}
        <section id="make" className="make">
          <div className="wrap">
            <div className="section-head" data-reveal>
              <p className="eyebrow">What it makes</p>
              <h2>From a logo to a <span className="grad">launch</span>.</h2>
            </div>
            <div className="bento">
              <article className="cell c-web" data-reveal>
                <div className="cell-copy"><h3>Websites and apps</h3><p>Responsive pages with motion, shader skies and real copy. Checked at three widths.</p></div>
                <div className="phones" aria-hidden="true">
                  {['tidewell', 'kiln', 'orbit'].map((id) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={id} src={`/showcase/${id}-mobile.webp`} alt="" loading="lazy" width={390} height={844} />
                  ))}
                </div>
              </article>
              <article className="cell c-brand" data-reveal style={{ ['--i' as string]: 1 }}>
                <div className="mono-tile" aria-hidden="true">K</div>
                <div className="pal" aria-hidden="true">{['#F7F4EF', '#9A523C', '#FFF4F1', '#211F1C'].map((c) => <i key={c} style={{ background: c }} />)}</div>
                <div className="cell-copy"><h3>Brands</h3><p>Logo concepts, lockups, palettes, type and guidelines as PDF.</p></div>
              </article>
              <article className="cell c-motion" data-reveal style={{ ['--i' as string]: 2 }}>
                <div className="spin-lens" aria-hidden="true"><Logo size={96} tile={false} /></div>
                <div className="cell-copy"><h3>Motion and video</h3><p>Logo stings, reels and launch films as MP4, Lottie or Remotion code.</p></div>
              </article>
              <article className="cell c-check" data-reveal style={{ ['--i' as string]: 1 }}>
                <div className="cell-copy"><h3>Checked, not hoped</h3><p>Every page is audited in a real browser and fixed.</p></div>
                <ul className="audit" aria-label="Checks DI runs">
                  {['Contrast 4.5:1 or better', 'No overflow at 390 px', 'Tap targets 44 px', 'Headings in order', 'Images sized, zero shift'].map((c) => <li key={c}>{c}</li>)}
                </ul>
              </article>
              <article className="cell c-export" data-reveal style={{ ['--i' as string]: 2 }}>
                <div className="cell-copy"><h3>Out to anything</h3><p>Editable Figma layers, React, clean HTML, PNG, PDF, SVG and design tokens.</p></div>
                <div className="layers" aria-hidden="true">
                  {['Frame · Hero', 'Text · Headline', 'Frame · Features', 'Vector · Logo', 'Text · Button'].map((l, n) => <span key={l} style={{ ['--d' as string]: n }}>{l}</span>)}
                </div>
              </article>
            </div>
            <ul className="kinds" data-reveal>
              {KINDS.map((k) => <li key={k.id}><Link href={`/studio?kind=${k.id}`}>{k.label}</Link></li>)}
              <li><Link href="/studio">Something else? Describe it.</Link></li>
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------------ models */}
        <section id="models" className="models">
          <div className="wrap models-in">
            <div data-reveal>
              <p className="eyebrow">Any AI, or none</p>
              <h2>Free models first. <span className="grad">Your key when you want it.</span></h2>
              <p className="sub">DI ships with a pool of free models that needs no key and no sign-up. It tests them on real designs, races the best three for every page and swaps out any that get busy. Paste your own key for premium models; the free pool stays as backup.</p>
              <ul className="checks">
                <li>Use it inside Claude, ChatGPT, Gemini, Cursor, Codex or Copilot over MCP</li>
                <li>Or call it over REST, OpenAPI or plain function calling</li>
                <li>Local models through Ollama and LM Studio</li>
                <li>Keys stay in your browser, never on a server</li>
              </ul>
            </div>
            <div className="orbit" data-reveal style={{ ['--i' as string]: 1 }} aria-hidden="true">
              <div className="orbit-ring r1" /><div className="orbit-ring r2" />
              {['Claude', 'ChatGPT', 'Cursor', 'Gemini', 'Codex'].map((c, i, a) => <span key={c} className="chip o1" style={{ ['--k' as string]: i / a.length }}>{c}</span>)}
              {['DeepSeek', 'Qwen', 'Kimi', 'GLM', 'Llama', 'Mistral', 'Copilot'].map((c, i, a) => <span key={c} className="chip o2" style={{ ['--k' as string]: i / a.length }}>{c}</span>)}
              <div className="orbit-core"><Logo size={120} /></div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ skills */}
        <section id="skills" className="skills">
          <div className="wrap">
            <div className="skills-head">
              <div data-reveal>
                <p className="eyebrow">Skills any AI can call</p>
                <h2>The playbooks are <span className="grad">yours too.</span></h2>
                <p className="sub">Everything DI knows lives in plain Markdown skills with an MCP server and a REST API on top. Any model can search them, load them and run their scripts, so your agent designs the way DI does.</p>
              </div>
              <pre className="call mono" data-reveal style={{ ['--i' as string]: 1 }}><code>
                <span className="c">{'// from Claude, ChatGPT, Cursor or a local model'}</span>{'\n'}
                <span className="f">di_search_skills</span>{'({ query: "landing page hero motion" })\n'}
                <span className="c">{'→ di-landing-pages, di-react-motion-kit, di-scroll-motion'}</span>{'\n\n'}
                <span className="f">di_load_skill</span>{'({ name: "di-landing-pages" })\n'}
                <span className="f">di_run_skill_script</span>{'({ name: "di-remotion-video",\n  script: "voiceover.py" })'}
              </code></pre>
            </div>
            <ul className="skill-grid">
              {SKILLS.map((s, i) => (
                <li key={s.n} data-reveal style={{ ['--i' as string]: i % 4 }}>
                  <span className="mono">{s.n}{s.fresh && <em>New</em>}</span>
                  <p>{s.d}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------------------ learn */}
        <section className="learn">
          <div className="wrap learn-in">
            <div data-reveal>
              <p className="eyebrow">Learns on its own</p>
              <h2>Every rating makes the <span className="grad">next</span> design better.</h2>
              <p className="sub">DI watches what people keep: the direction they pick, what they export, what they rate and which models deliver. Every two hours it retrains, evolves new strategies and puts them live. No briefs, names or keys are kept.</p>
            </div>
            <ol className="loop" data-reveal style={{ ['--i' as string]: 1 }}>
              {[['Observe', 'Picks, exports, ratings, model results'], ['Retrain', 'Every 2 hours, bounded and spam-resistant'], ['Evolve', 'New strategies compete; winners get traffic'], ['Improve', 'Live for everyone, no deploy needed']].map(([t, d], i) => (
                <li key={t}><span className="mono">{String(i + 1).padStart(2, '0')}</span><b>{t}</b><small>{d}</small></li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------------------------ build */}
        <section id="build" className="build">
          <div className="wrap build-in">
            <div data-reveal>
              <p className="eyebrow">For developers and agents</p>
              <h2>The same brain, inside <span className="grad">your</span> agent.</h2>
              <p className="sub">DI is a skill pack and an MCP server for Claude Code, Cursor, Codex, Gemini CLI, VS Code and more. One line installs it all.</p>
            </div>
            <div data-reveal style={{ ['--i' as string]: 1 }}><InstallTabs /></div>
          </div>
        </section>

        {/* ------------------------------------------------------------------ final */}
        <section className="final">
          <div className="final-ring" aria-hidden="true" />
          <div className="wrap">
            <div className="final-mark" data-reveal><Logo size={88} /></div>
            <h2 data-reveal style={{ ['--i' as string]: 1 }}>Stop shipping <span className="grad">defaults.</span></h2>
            <p className="sub" data-reveal style={{ ['--i' as string]: 2 }}>Type one brief. Get a page you’d be happy to put your name on.</p>
            <div className="final-cta" data-reveal style={{ ['--i' as string]: 3 }}>
              <Link href="/studio" className="btn btn-signal">Open DI Studio<Arrow /></Link>
              <a href={REPO} className="btn btn-ghost">Star on GitHub</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap foot-in">
          <Lockup size={26} />
          <p className="mono">Design Intelligence by Ossama Mehmood. Showcase pages are unedited DI output; their copy and numbers are samples.</p>
          <ul>
            <li><Link href="/studio">Studio</Link></li>
            <li><Link href="/brand">Brand</Link></li>
            <li><a href="#film">Film</a></li>
            <li><a href={REPO}>GitHub</a></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
