import Link from 'next/link';
import { Lockup } from './Logo';
import './site-footer.css';

export const REPO = 'https://github.com/ossamamehmood/Design-Intelligence';

type Item = { label: string; href: string };
const internal = (href: string) => href.startsWith('/') && !href.startsWith('/api/') && !href.includes('.');

const COLUMNS: { title: string; items: Item[] }[] = [
  {
    title: 'Product',
    items: [
      { label: 'Studio', href: '/studio' },
      { label: 'Canvas', href: '/canvas' },
      { label: 'Showcase', href: '/work' },
      { label: 'Skill builder', href: '/skills' },
      { label: 'Brand', href: '/brand' },
    ],
  },
  {
    title: 'Connect',
    items: [
      { label: 'Use DI in any AI', href: '/connect' },
      { label: 'MCP server', href: '/connect#apps' },
      { label: 'HTTP API', href: '/connect#http' },
      { label: 'OpenAPI', href: '/api/openapi.json' },
      { label: 'llms.txt', href: '/llms.txt' },
    ],
  },
  {
    title: 'Open source',
    items: [
      { label: 'GitHub', href: REPO },
      { label: 'Changelog', href: `${REPO}/blob/main/CHANGELOG.md` },
      { label: 'Report an issue', href: `${REPO}/issues` },
      { label: 'Contributing', href: `${REPO}/blob/main/AGENTS.md` },
      { label: 'Status', href: '/status' },
      { label: 'FAQ', href: '/#faq' },
    ],
  },
  {
    title: 'Legal',
    items: [
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Security', href: `${REPO}/blob/main/SECURITY.md` },
      { label: 'MIT licence', href: `${REPO}/blob/main/LICENSE` },
      { label: 'Third-party notices', href: `${REPO}/blob/main/THIRD-PARTY-NOTICES.md` },
    ],
  },
];

/** The one footer on every page of the site: product, connect, open-source and legal links in one place. */
export default function SiteFooter({ note }: { note?: string }) {
  return (
    <footer className="foot">
      <div className="foot-wrap foot-grid">
        <div className="foot-brand">
          <Link href="/" aria-label="Design Intelligence home"><Lockup size={22} /></Link>
          <p>Brief in. Finished design out. Websites, apps, brands, decks, posts and motion from one sentence, on free models.</p>
          {note && <p className="mono foot-note">{note}</p>}
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2>{col.title}</h2>
            <ul>
              {col.items.map((it) => (
                <li key={it.label}>{internal(it.href) ? <Link href={it.href}>{it.label}</Link> : <a href={it.href}>{it.label}</a>}</li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="foot-wrap foot-base">
        <p className="mono">© {new Date().getFullYear()} Design Intelligence. Code released under the MIT licence.</p>
        <ul aria-label="More">
          <li><Link href="/">Home</Link></li>
          <li><a href="/sitemap.xml">Sitemap</a></li>
          <li><a href={`${REPO}/blob/main/README.md`}>Docs</a></li>
        </ul>
      </div>
    </footer>
  );
}
