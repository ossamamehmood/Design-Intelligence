'use client';
import { useState } from 'react';
import { SHOWCASE } from '@/lib/showcase';

/** Full pages to scroll: live sites people shipped with DI's skills, then one-shot pages from the Studio. */
export default function WorkGallery() {
  const [i, setI] = useState(0);
  const s = SHOWCASE[i];
  if (!s) return null;
  const go = (k: number) => {
    setI(k);
    document.getElementById(`wg-tab-${SHOWCASE[k].id}`)?.focus();
  };
  return (
    <div className="wg">
      <div className="wg-list" role="tablist" aria-label="Pages to scroll" aria-orientation="vertical">
        {SHOWCASE.map((x, n) => (
          <button
            key={x.id}
            id={`wg-tab-${x.id}`}
            type="button"
            role="tab"
            aria-selected={n === i}
            aria-controls="wg-panel"
            tabIndex={n === i ? 0 : -1}
            className={`wg-item ${n === i ? 'on' : ''}`}
            onClick={() => setI(n)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go((n + 1) % SHOWCASE.length); }
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go((n + SHOWCASE.length - 1) % SHOWCASE.length); }
            }}
          >
            <span className="wg-n mono">{String(n + 1).padStart(2, '0')}</span>
            <span className="wg-name">{x.name}</span>
            <span className={`wg-time mono ${x.live ? 'wg-live' : ''}`}>{x.live ? 'Live' : x.secs ? `${Math.round(x.secs)} s` : ''}</span>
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
            <img key={s.id} src={s.long} alt={`The full ${s.name} page`} width={960} height={4800} />
          </div>
        </div>
        <dl className="wg-meta">
          {s.live ? (
            <div><dt className="mono">Made with</dt><dd>DI&apos;s skills, shipped as a real product</dd></div>
          ) : (
            <>
              {s.direction ? <div><dt className="mono">Direction</dt><dd>{s.direction}</dd></div> : null}
              {s.type ? <div><dt className="mono">Type</dt><dd>{s.type}</dd></div> : null}
            </>
          )}
          {s.palette.length ? <div><dt className="mono">Palette</dt><dd className="wg-pal">{s.palette.map((c) => <i key={c} style={{ background: c }} title={c} />)}</dd></div> : null}
          <div className="wg-open"><a href={s.href} target="_blank" rel="noopener" className="btn btn-sm btn-ghost">{s.live ? 'Visit the live site ↗' : 'Open the live page ↗'}</a></div>
        </dl>
      </div>
    </div>
  );
}
