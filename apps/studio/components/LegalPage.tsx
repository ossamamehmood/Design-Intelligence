import Link from 'next/link';
import { Lockup } from './Logo';
import SiteFooter from './SiteFooter';
import ThemeToggle from './ThemeToggle';

export interface LegalSection {
  id: string;
  title: string;
  body: React.ReactNode;
}

/** Layout for the Terms of Service and the Privacy Policy: a contents list beside the text, one section per heading. */
export default function LegalPage({ title, intro, updated, sections }: { title: string; intro: React.ReactNode; updated: string; sections: LegalSection[] }) {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Legal">
            <ul>
              <li><Link href="/terms">Terms</Link></li>
              <li><Link href="/privacy">Privacy</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>
      <main id="main" className="legal">
        <div className="wrap legal-head">
          <p className="mono legal-kicker">Legal</p>
          <h1>{title}</h1>
          <p className="legal-updated mono">Last updated {updated}</p>
          <div className="legal-intro">{intro}</div>
        </div>
        <div className="wrap legal-grid">
          <nav className="legal-toc" aria-label="On this page">
            <p className="mono">On this page</p>
            <ol>
              {sections.map((s) => (
                <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>
              ))}
            </ol>
          </nav>
          <article className="legal-body">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`}>
                <h2 id={`${s.id}-h`}><span className="mono">{String(i + 1).padStart(2, '0')}</span>{s.title}</h2>
                {s.body}
              </section>
            ))}
          </article>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
