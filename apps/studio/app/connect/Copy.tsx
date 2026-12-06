'use client';
import { useState } from 'react';

/** A code block with a copy button. */
export default function Copy({ code, label }: { code: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="c-code">
      <pre className="mono"><code>{code}</code></pre>
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        aria-label={`Copy ${label}`}
        onClick={() => {
          void navigator.clipboard?.writeText(code).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          });
        }}
      >
        {done ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
