'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CATS, WALL, type Cat, type WallItem } from '@/lib/showcase';
import WorkView, { useWorkView } from './WorkView';

type Tab = 'All' | Cat;
const TABS: Tab[] = ['All', ...CATS.filter((c) => WALL.some((w) => w.cat === c))];
/** The "All" wall shows a mix of the best pieces; every piece is on /work. */
const ALL_CAP = 84;

/** Card height on the wall, in px. Widths follow each piece's own aspect ratio. */
const ROW_H = 300;
const width = (it: Pick<WallItem, 'w' | 'h'>) => Math.round((ROW_H * it.w) / it.h);

export const pick = (t: Tab) => (t === 'All' ? interleave(WALL).slice(0, ALL_CAP) : WALL.filter((w) => w.cat === t));

/**
 * The design wall: finished pieces drifting past in three rows that move against each other, each row its own pieces.
 * Hover a row to stop it; live sites open in a new tab and everything else opens full size with its brief. With
 * reduced motion the rows sit still and scroll sideways instead.
 */
export default function DesignWall() {
  const [tab, setTab] = useState<Tab>('All');
  // Cards clipped by the wall never count as "in view" for native lazy loading, so they would drift in blank. Load the
  // wall once it comes within a screen of the viewport instead.
  const wrap = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el || near) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setNear(true), { rootMargin: '900px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  const view = useWorkView();
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t, t === 'All' ? WALL.length : pick(t).length])), []);

  const rows = useMemo(() => {
    const items = pick(tab);
    // Deal the pieces into three rows so no piece shows twice on screen. A row only repeats (as the hidden second copy
    // the loop needs, or to fill a short filter) when there are too few pieces to cover a wide screen.
    const out: WallItem[][] = [[], [], []];
    items.forEach((it, i) => out[i % 3].push(it));
    return out
      .filter((row) => row.length)
      .map((row) => {
        const filled = [...row];
        let k = 0;
        while (filled.reduce((a, it) => a + width(it) + 20, 0) < 2400) filled.push(row[k++ % row.length]);
        return filled;
      });
  }, [tab]);

  return (
    <div className="wall-wrap" ref={wrap}>
      <div className="wrap wall-tabs" role="group" aria-label="Filter the work by format">
        {TABS.map((t) => (
          <button key={t} type="button" className={`wall-tab ${tab === t ? 'on' : ''}`} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === 'All' ? 'All work' : t}
            <span className="mono">{counts[t]}</span>
          </button>
        ))}
      </div>
      <div className="wall" key={tab}>
        <div className="wall-plane">
          {rows.map((row, r) => (
            <div key={r} className={`wall-row ${r % 2 ? 'rev' : ''}`} style={{ ['--dur' as string]: `${Math.max(60, row.length * 7) + r * 12}s` }}>
              <ul className="wall-track">
                {[0, 1].map((copy) => row.map((it, i) => <Card key={`${copy}-${i}`} it={it} hidden={copy === 1} eager={near} onOpen={view.show} />))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="wrap wall-cta">
        <Link href="/work" className="btn btn-primary">Browse all {WALL.length} designs<span aria-hidden="true"> →</span></Link>
        <p className="mono">Filter by format, open any piece full size with its brief.</p>
      </div>
      <WorkView {...view} />
    </div>
  );
}

function Card({ it, hidden, eager, onOpen }: { it: WallItem; hidden: boolean; eager: boolean; onOpen: (it: WallItem) => void }) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={eager ? it.src : undefined} data-src={it.src} alt={hidden ? '' : `${it.name}, ${it.kind.toLowerCase()}`} width={width(it)} height={ROW_H} decoding="async" />
  );
  const label = it.live ? `Open ${it.name}, a live site built with DI's skills` : it.href ? `Open the ${it.name} page DI made, live` : `See the ${it.name} ${it.kind.toLowerCase()} full size`;
  return (
    <li className={`wall-card ${it.h > it.w * 1.6 ? 'k-tall' : ''}`} style={{ aspectRatio: `${it.w} / ${it.h}` }} aria-hidden={hidden || undefined}>
      {it.live && it.href ? (
        <a href={it.href} target="_blank" rel="noopener" tabIndex={hidden ? -1 : undefined} aria-label={hidden ? undefined : label}>{img}</a>
      ) : (
        <button type="button" onClick={() => onOpen(it)} tabIndex={hidden ? -1 : undefined} aria-label={hidden ? undefined : label}>{img}</button>
      )}
      {it.live ? <span className="wall-live mono" aria-hidden="true">Live</span> : null}
      <span className="wall-cap mono"><b>{it.name}</b>{it.kind}{it.live ? ' ↗' : ' +'}</span>
    </li>
  );
}

/** Alternate groups so no stretch of a row is all decks or all phones; live sites lead. */
export function interleave(items: WallItem[]) {
  const live = items.filter((i) => i.live && i.cat === 'Websites');
  const groups = CATS.map((c) => items.filter((i) => i.cat === c && !live.includes(i)));
  const out: WallItem[] = [];
  for (let i = 0; groups.some((g) => g.length > i); i++) for (const g of groups) if (g[i]) out.push(g[i]);
  // Spread the live sites across the first stretch of every row.
  live.forEach((it, n) => out.splice(n * 3, 0, it));
  return out;
}
