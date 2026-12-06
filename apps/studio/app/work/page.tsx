import type { Metadata } from 'next';
import Link from 'next/link';
import { RevealInit } from '@/components/landing/Interactive';
import WorkGrid from '@/components/landing/WorkGrid';
import { Lockup } from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import { CATS, WALL } from '@/lib/showcase';
import '../landing.css';

export const metadata: Metadata = {
  title: 'Work',
  description: 'Every piece in the Design Intelligence showcase: websites, apps, dashboards, phones, posts, stories, posters, covers, brands, logos, decks, ads and emails, made from one-line briefs on free models.',
  alternates: { canonical: '/work' },
};

export default function Work() {
  const cats = CATS.filter((c) => WALL.some((w) => w.cat === c)).length;
  return (
    <>
      <RevealInit />
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Site">
            <ul>
              <li><Link href="/#work">Featured</Link></li>
              <li><Link href="/#how">How it works</Link></li>
              <li><Link href="/skills">Skills</Link></li>
              <li><Link href="/brand">Brand</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>
      <main id="main">
        <section className="sec work-page canvas-bg">
          <div className="wrap">
            <header className="sec-head" data-reveal>
              <p className="frame-label mono"><span>03</span>All work</p>
              <h1>Every piece, one brief each.</h1>
              <p className="sub">{WALL.length} pieces in {cats} groups. Each one came from a one-line brief on free models and is shown as it came out. The sites marked Live are real products people shipped with DI&apos;s skills. Tap any piece to see it full size with its brief.</p>
            </header>
            <WorkGrid />
          </div>
        </section>
      </main>
      <SiteFooter note="Showcase for Design Intelligence." />
    </>
  );
}
