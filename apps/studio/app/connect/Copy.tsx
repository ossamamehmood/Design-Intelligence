'use client';
import { useState } from 'react';

/** What a snippet is, for the label on its title bar. */
const kindOf = (code: string) =>
  /^https?:\/\//.test(code) ? 'URL' : code.startsWith('{') ? 'JSON' : code.startsWith('[') ? 'TOML' : 'Terminal';

/** A code block with a title bar and a copy button. */
export default function Copy({ code, label }: { code: string; label: string }) {
  const [done, setDone] = useState(false);
  const kind = kindOf(code);
  return (
    <div className={`c-code k-${kind.toLowerCase()}`}>
      <div className="c-code-bar">
        <span className="c-code-kind mono">
          {kind === 'Terminal' ? <b aria-hidden="true">$</b> : null}
          {kind}
        </span>
        <button
          type="button"
          className={`c-copy mono ${done ? 'done' : ''}`}
          aria-label={`Copy ${label}`}
          onClick={() => {
            void navigator.clipboard?.writeText(code).then(() => {
              setDone(true);
              setTimeout(() => setDone(false), 1600);
            });
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {done ? (
              <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <>
                <rect x="5.5" y="5.5" width="8" height="8" rx="1.8" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M10.5 3.5v-.2A1.3 1.3 0 0 0 9.2 2H3.8A1.3 1.3 0 0 0 2.5 3.3v5.4a1.3 1.3 0 0 0 1.3 1.3h.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
              </>
            )}
          </svg>
          <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="mono" tabIndex={0}><code>{code}</code></pre>
    </div>
  );
}
