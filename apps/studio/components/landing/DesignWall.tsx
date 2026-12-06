'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { WALL, type WallItem } from '@/lib/showcase';

/** The filter tabs, and which kinds of piece each one shows. */
const TABS = [
  { id: 'All', label: 'All work', kinds: [] as string[] },
  { id: 'Website', label: 'Websites', kinds: ['Website'] },
  { id: 'App', label: 'Apps', kinds: ['App'] },
  { id: 'Mobile', label: 'Mobile', kinds: ['Mobile'] },
  { id: 'Social', label: 'Social, print & brand', kinds: ['Social post', 'Story', 'Poster', 'Brand'] },
  { id: 'Deck', label: 'Decks', kinds: ['Deck'] },
] as const;
type Kind = (typeof TABS)[number]['id'];
const pick = (k: Kind) => {
  const t = TABS.find((x) => x.id === k)!;
  return k === 'All' ? WALL : WALL.filter((w) => (t.kinds as readonly string[]).includes(w.kind));
};

/** Card height on the wall, in px. Widths follow each piece's own aspect ratio. */
const ROW_H = 300;
const width = (it: Pick<WallItem, 'w' | 'h'>) => Math.round((ROW_H * it.w) / it.h);

/**
 * The design wall: every finished piece DI made for the showcase, drifting past in three rows that move against each
 * other. Hover a row to stop it; websites open live and everything else opens full size with its brief. Filter by format. With reduced motion the rows sit still and scroll
 * sideways instead.
 */
export default function DesignWall() {
  const [kind, setKind] = useState<Kind>('All');
  // Cards clipped by the wall never count as "in view" for native lazy loading, so they would drift in blank. Load the
  // whole wall (20 small files, shared by every copy) once it comes within a screen of the viewport instead.
  const wrap = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: '900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  const view = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<WallItem | null>(null);
  const show = (it: WallItem) => {
    setOpen(it);
    requestAnimationFrame(() => view.current?.showModal());
  };
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.id, pick(t.id).length])), []);

  const rows = useMemo(() => {
    const items = pick(kind);
    // Deal the pieces into three rows, mixing formats, then repeat each row until it is wider than a big screen so the
    // loop (two copies, shifted by half) never shows a gap.
    const order = kind === 'All' ? interleave(items) : items;
    const out: WallItem[][] = [[], [], []];
    order.forEach((it, i) => out[i % 3].push(it));
    return out.map((row, r) => {
      if (!row.length) row = order.slice(r % order.length, (r % order.length) + 1);
      const filled = [...row];
      let k = 0;
      while (filled.reduce((a, it) => a + width(it) + 20, 0) < 2400) filled.push(row[k++ % row.length]);
      return filled;
    });
  }, [kind]);

  return (
    <div className="wall-wrap" ref={wrap}>
      <div className="wrap wall-tabs" role="group" aria-label="Filter the work by format">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" className={`wall-tab ${kind === id ? 'on' : ''}`} aria-pressed={kind === id} onClick={() => setKind(id)}>
            {label}
            <span className="mono">{counts[id]}</span>
          </button>
        ))}
      </div>
      <div className="wall" key={kind}>
        <div className="wall-plane">
          {rows.map((row, r) => (
            <div key={r} className={`wall-row ${r % 2 ? 'rev' : ''}`} style={{ ['--dur' as string]: `${70 + r * 14}s` }}>
              <ul className="wall-track">
                {[0, 1].map((copy) =>
                  row.map((it, i) => <Card key={`${copy}-${i}`} it={it} hidden={copy === 1} eager={near} onOpen={show} />)
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <dialog ref={view} className="wall-view" onClose={() => setOpen(null)} onClick={(e) => e.target === view.current && view.current?.close()}>
        {open && (
          <figure>
            <button type="button" className="wall-close" onClick={() => view.current?.close()} aria-label="Close">×</button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.src} alt={`${open.name}, ${open.kind.toLowerCase()} made by DI`} />
            <figcaption>
              <span className="mono">{open.kind}</span>
              <b>{open.name}</b>
              {open.brief ? <span>“{open.brief}”</span> : null}
            </figcaption>
          </figure>
        )}
      </dialog>
    </div>
  );
}

function Card({ it, hidden, eager, onOpen }: { it: WallItem; hidden: boolean; eager: boolean; onOpen: (it: WallItem) => void }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={it.src} alt={hidden ? '' : `${it.name}, ${it.kind.toLowerCase()} made by DI`} width={width(it)} height={ROW_H} loading={eager ? 'eager' : 'lazy'} decoding="async" />
  );
  return (
    <li className={`wall-card k-${it.kind.split(' ')[0].toLowerCase()}`} style={{ aspectRatio: `${it.w} / ${it.h}` }} aria-hidden={hidden || undefined}>
      {it.href ? (
        <a href={it.href} target="_blank" rel="noopener" tabIndex={hidden ? -1 : undefined} aria-label={hidden ? undefined : `Open the ${it.name} page DI made, live`}>
          {img}
        </a>
      ) : (
        <button type="button" onClick={() => onOpen(it)} tabIndex={hidden ? -1 : undefined} aria-label={hidden ? undefined : `See the ${it.name} ${it.kind.toLowerCase()} full size`}>
          {img}
        </button>
      )}
      <span className="wall-cap mono"><b>{it.name}</b>{it.kind}{it.href ? ' ↗' : ' +'}</span>
    </li>
  );
}

/** Alternate formats so no row is all decks or all phones. */
function interleave(items: WallItem[]) {
  const groups = [['Website'], ['Social post', 'Story', 'Poster', 'Brand'], ['App'], ['Mobile'], ['Deck']].map((k) => items.filter((i) => k.includes(i.kind)));
  const out: WallItem[] = [];
  for (let i = 0; groups.some((g) => g.length > i); i++) for (const g of groups) if (g[i]) out.push(g[i]);
  return out;
}
