'use client';
import { useState } from 'react';
import { SHOWCASE } from '@/lib/showcase';

/** Five real briefs. Pick one on the left, see the full page DI made from it on the right. */
export default function WorkGallery() {
  const [i, setI] = useState(0);
  const s = SHOWCASE[i];
  return (
    <div className="wg">
      <div className="wg-list" role="tablist" aria-label="Showcase pages" aria-orientation="vertical">
        {SHOWCASE.map((x, n) => (
          <button
            key={x.id}
            id={`wg-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={n === i}
            aria-controls="wg-panel"
            className={`wg-item ${n === i ? 'on' : ''}`}
            onClick={() => setI(n)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); const k = (n + 1) % SHOWCASE.length; setI(k); document.getElementById(`wg-tab-${SHOWCASE[k].id}`)?.focus(); }
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); const k = (n + SHOWCASE.length - 1) % SHOWCASE.length; setI(k); document.getElementById(`wg-tab-${SHOWCASE[k].id}`)?.focus(); }
            }}
          >
            <span className="wg-n mono">{String(n + 1).padStart(2, '0')}</span>
            <span className="wg-name">{x.name}</span>
            <span className="wg-time mono">{x.secs.toFixed(1)} s</span>
            <span className="wg-brief">{x.brief}</span>
          </button>
        ))}
      </div>

      <div id="wg-panel" className="wg-panel" role="tabpanel" aria-labelledby={`wg-tab-${s.id}`}>
        <div className="wg-browser">
          <div className="wg-bar" aria-hidden="true">
            <span className="lc-dots"><i /><i /><i /></span>
            <span className="wg-url mono">{s.url}</span>
            <span className="mono wg-w">1440</span>
          </div>
          <div className="wg-shot" tabIndex={0} aria-label={`${s.name} page, scroll to see all of it`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={s.id} src={`/showcase/${s.id}-long.webp`} alt={`The full ${s.name} landing page DI made from the brief`} width={960} height={4800} />
          </div>
        </div>
        <dl className="wg-meta">
          <div><dt className="mono">Direction</dt><dd>{s.direction}</dd></div>
          <div><dt className="mono">Type</dt><dd>{s.type}</dd></div>
          <div><dt className="mono">Palette</dt><dd className="wg-pal">{s.palette.map((c) => <i key={c} style={{ background: c }} title={c} />)}</dd></div>
          <div><dt className="mono">Model</dt><dd>{s.model}</dd></div>
          <div className="wg-open"><a href={`/showcase/${s.id}.html`} target="_blank" rel="noopener" className="btn btn-sm btn-ghost">Open the live page ↗</a></div>
        </dl>
      </div>
    </div>
  );
}
