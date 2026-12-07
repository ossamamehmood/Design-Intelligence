'use client';
/** Export to a new GitHub repository (and GitHub Pages) with the visitor's own token, held only while the dialog is open. */
import { useEffect, useRef, useState } from 'react';
import { exportToGitHub, repoName, type RepoResult } from '@/lib/client/github';

export default function GitHubDialog({ open, onClose, html, title, kind }: { open: boolean; onClose: () => void; html: string; title: string; kind: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [priv, setPriv] = useState(false);
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState<RepoResult | { error: string } | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setName(repoName(title));
      setOut(null);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open, title]);

  const close = () => {
    setToken('');
    onClose();
  };

  return (
    <dialog ref={ref} className="dlg" onClose={close} aria-labelledby="gh-title">
      <div className="dlg-head">
        <div>
          <h2 id="gh-title">New GitHub repository</h2>
          <p>DI creates the repository in your account, adds the design as index.html with a README, and turns on GitHub Pages so it goes live. Your token goes straight from this browser to GitHub. DI never sees or keeps it.</p>
        </div>
        <button type="button" className="icon-btn" onClick={close} aria-label="Close">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <form
        className="gh-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setOut(await exportToGitHub({ token, name, title, kind, html, isPrivate: priv, pages: !priv }));
          setBusy(false);
        }}
      >
        <label className="fld">
          <span>GitHub token</span>
          <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="ghp_… or github_pat_…" required />
          <small className="muted">
            A <a href="https://github.com/settings/tokens/new?scopes=public_repo&description=DI%20export" target="_blank" rel="noopener">classic token with public_repo</a> works. Fine-grained tokens need Administration, Contents and Pages set to write.
          </small>
        </label>
        <label className="fld">
          <span>Repository name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="toggle">
          <input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} />
          <span>
            <b>Private</b>
            <small>Private repositories skip GitHub Pages on free GitHub plans.</small>
          </span>
        </label>
        <button type="submit" className="btn btn-signal" disabled={busy || !token.trim() || !name.trim()}>{busy ? 'Creating…' : 'Create repository'}</button>
        {out && ('error' in out ? (
          <p className="key-msg bad" role="alert">{out.error}</p>
        ) : (
          <p className="key-msg ok" role="status">
            Created <a href={out.url} target="_blank" rel="noopener">{out.repo}</a>.{out.pages ? <> Live in about a minute at <a href={out.pages} target="_blank" rel="noopener">{out.pages}</a>.</> : null}
          </p>
        ))}
      </form>
    </dialog>
  );
}
