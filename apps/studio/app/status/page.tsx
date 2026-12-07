import type { Metadata } from 'next';
import Link from 'next/link';
import { Lockup } from '@/components/Logo';
import SiteFooter from '@/components/SiteFooter';
import ThemeToggle from '@/components/ThemeToggle';
import StatusLive from '@/components/StatusLive';
import { PROVIDERS } from '@/lib/providers';
import { liveCatalog } from '@/lib/liveCatalog';
import '../landing.css';
import '../legal.css';
import './status.css';

export const metadata: Metadata = {
  title: 'Status',
  description: 'Is DI up? Which free AI models are working right now, which are resting after an outage, and when each was last tested.',
  alternates: { canonical: '/status' },
};

// Rebuilt at most every 10 minutes from the latest measurements; the live part polls /api/health in the browser.
export const revalidate = 600;

type Row = { id: string; provider: string; model: string; ok: boolean; quality?: number; testedAt?: string; why?: string };

/** A short reason in plain words. Raw provider errors can carry request ids, so they never reach the page. */
function reason(err = ''): string {
  if (/429|rate/i.test(err)) return 'Rate limited';
  if (/timeout|timed out|stall/i.test(err)) return 'Too slow';
  if (/40[134]|auth|forbidden|not found/i.test(err)) return 'Not offered right now';
  if (/5\d\d|network|fetch/i.test(err)) return 'Provider error';
  return 'Failed the design test';
}

export default async function StatusPage() {
  const cat = await liveCatalog();
  const name = (id: string) => PROVIDERS.find((p) => p.id === id)?.name ?? id;
  const rows: Row[] = Object.entries(cat.models).map(([key, m]) => {
    const i = key.indexOf(':');
    const provider = key.slice(0, i);
    const errs = Object.values(m.kinds ?? {}).map((k) => k.error).filter(Boolean) as string[];
    return { id: key, provider, model: key.slice(i + 1), ok: !!m.ok, quality: m.quality, testedAt: m.testedAt, why: m.ok ? undefined : reason(m.error ?? errs[0]) };
  });
  const groups = [...new Set(rows.map((r) => r.provider))]
    .map((p) => ({ id: p, name: name(p), rows: rows.filter((r) => r.provider === p).sort((a, b) => Number(b.ok) - Number(a.ok) || (b.quality ?? 0) - (a.quality ?? 0)) }))
    .sort((a, b) => b.rows.filter((r) => r.ok).length - a.rows.filter((r) => r.ok).length);
  const working = rows.filter((r) => r.ok).length;

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="nav">
        <div className="nav-in">
          <Link href="/" className="brand" aria-label="Design Intelligence home"><Lockup size={26} /></Link>
          <nav aria-label="Site">
            <ul>
              <li><Link href="/work">Work</Link></li>
              <li><Link href="/skills">Skills</Link></li>
            </ul>
          </nav>
          <div className="nav-cta">
            <ThemeToggle />
            <Link href="/studio" className="btn btn-sm btn-primary">Open Studio</Link>
          </div>
        </div>
      </header>
      <main id="main" className="legal status-page">
        <header className="wrap legal-head">
          <p className="mono legal-kicker">Status</p>
          <h1>Is DI up?</h1>
          <p className="status-intro">DI designs on free AI models from several providers and races them, so one outage doesn&apos;t stop it. This page checks itself: the live check below runs in your browser, and the model list refreshes from DI&apos;s own tests twice a day.</p>
        </header>

        <div className="wrap">
        <StatusLive total={rows.length} working={working} />

        <section className="status-models" aria-labelledby="models-h">
          <div className="status-models-head">
            <h2 id="models-h">Free models</h2>
            <p className="mono">{working} of {rows.length} passed the last design test{cat.updatedAt ? ` · tested ${new Date(cat.updatedAt).toUTCString().slice(5, 22)} UTC` : ''}</p>
          </div>
          {groups.map((g) => (
            <div key={g.id} className="status-group" data-provider={g.id}>
              <h3>
                {g.name}
                <span className="mono">{g.rows.filter((r) => r.ok).length}/{g.rows.length} working</span>
              </h3>
              <ul>
                {g.rows.map((r) => (
                  <li key={r.id} className={r.ok ? 'ok' : 'off'}>
                    <span className="dot" aria-hidden />
                    <span className="model">{r.model}</span>
                    <span className="state">{r.ok ? 'Available' : r.why}</span>
                    <span className="mono q">{r.ok && r.quality ? `${Math.round(r.quality)}/100` : ''}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <p className="status-foot">
            Quality is the score from DI&apos;s own test: a real design is made, rendered and checked. Raw data: <a href="/api/health">/api/health</a>. History: <a href="https://github.com/ossamamehmood/Design-Intelligence/issues?q=label%3Auptime">uptime issues</a> on GitHub, opened and closed by the hourly check.
          </p>
        </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
