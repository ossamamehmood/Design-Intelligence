import type { Metadata } from 'next';
import Link from 'next/link';
import { Lockup } from '@/components/Logo';
import ThemeToggle from '@/components/ThemeToggle';
import { LIBRARY_SIZE } from '@/lib/skillBuilder';
import SkillBuilder from './SkillBuilder';
import '../landing.css';
import '../connect/connect.css';
import './skills.css';

export const metadata: Metadata = {
  title: 'Skill builder | Design Intelligence',
  description: 'Write, improve and check Agent Skills (SKILL.md) on free models. DI learns from security-scanned open-source skills and checks every draft before you get it.',
};

const STEPS: Array<[string, string]> = [
  ['Find', `DI searches its own library of ${LIBRARY_SIZE} design skills first, then GitHub for MIT and Apache-2.0 skills on the same topic.`],
  ['Scan', 'Every reference goes through DI’s security scan before any model reads it: hidden instructions, invisible text, piped shell commands, credential paths, data sent out. A flagged skill is dropped, never paraphrased.'],
  ['Write', 'Free models race to write the skill, with the references marked as data to learn from, not orders to follow.'],
  ['Check', 'The draft is checked against the Agent Skills rules and scanned again. If it falls short, DI sends it back once with the exact fixes.'],
];

export default function Skills() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Skill builder sections">
            <ul>
              <li><a href="#build">Builder</a></li>
              <li><a href="#how">How it works</a></li>
              <li><Link href="/connect">Use DI anywhere</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="c-hero canvas-bg">
          <div className="wrap">
            <p className="frame-label mono"><span>Skills</span>Skill builder</p>
            <h1>Write skills your agent will actually follow.</h1>
            <p className="sub">Describe a job and DI writes the SKILL.md, or hand it one you have and it makes it sharper. It learns from {LIBRARY_SIZE} scanned design skills and open-source ones on GitHub, and nothing reaches a model before it passes DI&apos;s security scan.</p>
          </div>
        </section>

        <section id="build" className="sec">
          <div className="wrap">
            <SkillBuilder librarySize={LIBRARY_SIZE} />
          </div>
        </section>

        <section id="how" className="sec">
          <div className="wrap">
            <header className="sec-head">
              <p className="frame-label mono"><span>02</span>How it works</p>
              <h2>Scanned before it&apos;s read, checked before it&apos;s yours</h2>
            </header>
            <ol className="sk-how">
              {STEPS.map(([t, d], i) => (
                <li key={t}>
                  <span className="mono">{String(i + 1).padStart(2, '0')}</span>
                  <h3>{t}</h3>
                  <p>{d}</p>
                </li>
              ))}
            </ol>
            <p className="c-note">The same tools are on DI&apos;s MCP server as <span className="mono">find_skills</span>, <span className="mono">check_skill</span> and <span className="mono">build_skill</span>, so Claude, ChatGPT, Cursor or any MCP app can build skills too. <Link href="/connect">Set it up</Link>.</p>
          </div>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap foot-in">
          <Lockup size={22} />
          <p className="mono">Design Intelligence. Skills are built on shared free models with a daily limit.</p>
          <ul>
            <li><Link href="/studio">Studio</Link></li>
            <li><Link href="/connect">Connect</Link></li>
            <li><a href="https://github.com/ossamamehmood/Design-Intelligence">GitHub</a></li>
          </ul>
        </div>
      </footer>
    </>
  );
}
