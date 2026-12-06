import Link from 'next/link';
import { Lockup } from './Logo';

export const REPO = 'https://github.com/ossamamehmood/Design-Intelligence';

/** The footer on every page of the site: product, developer and legal links in one place. */
export default function SiteFooter({ note }: { note?: string }) {
  return (
    <footer className="foot">
      <div className="wrap foot-grid">
        <div className="foot-brand">
          <Lockup size={22} />
          <p>Brief in. Finished design out. Websites, apps, brands, decks, posts and motion from one sentence, on free models.</p>
          {note && <p className="mono foot-note">{note}</p>}
        </div>
        <nav aria-label="Product">
          <h2>Product</h2>
          <ul>
            <li><Link href="/studio">Studio</Link></li>
            <li><Link href="/connect">Use DI in any AI</Link></li>
            <li><Link href="/skills">Skill builder</Link></li>
            <li><Link href="/brand">Brand</Link></li>
          </ul>
        </nav>
        <nav aria-label="Developers">
          <h2>Developers</h2>
          <ul>
            <li><Link href="/connect#http">HTTP API</Link></li>
            <li><a href="/api/openapi.json">OpenAPI</a></li>
            <li><a href="/api/health">Status</a></li>
            <li><a href={REPO}>GitHub</a></li>
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2>Legal</h2>
          <ul>
            <li><Link href="/terms">Terms of Service</Link></li>
            <li><Link href="/privacy">Privacy Policy</Link></li>
            <li><a href={`${REPO}/blob/main/SECURITY.md`}>Security</a></li>
          </ul>
        </nav>
      </div>
      <div className="wrap foot-base">
        <p className="mono">© {new Date().getFullYear()} Design Intelligence. Code released under the MIT licence.</p>
      </div>
    </footer>
  );
}
