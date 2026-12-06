'use client';
import { useMemo, useState } from 'react';
import { CATS, WALL, type Cat, type WallItem } from '@/lib/showcase';
import { interleave } from './DesignWall';
import WorkView, { useWorkView } from './WorkView';

type Tab = 'All' | Cat;
const TABS: Tab[] = ['All', ...CATS.filter((c) => WALL.some((w) => w.cat === c))];

/** Every showcase piece in a masonry grid, filterable by group. Images load as they scroll into view. */
export default function WorkGrid() {
  const [tab, setTab] = useState<Tab>('All');
  const view = useWorkView();
  const items = useMemo(() => (tab === 'All' ? interleave(WALL) : WALL.filter((w) => w.cat === tab)), [tab]);
  return (
    <>
      <div className="wall-tabs work-tabs" role="group" aria-label="Filter the work by format">
        {TABS.map((t) => (
          <button key={t} type="button" className={`wall-tab ${tab === t ? 'on' : ''}`} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t === 'All' ? 'All work' : t}
            <span className="mono">{t === 'All' ? WALL.length : WALL.filter((w) => w.cat === t).length}</span>
          </button>
        ))}
      </div>
      <ul className="work-grid" key={tab}>
        {items.map((it, i) => <Tile key={it.id} it={it} i={i} onOpen={view.show} />)}
      </ul>
      <WorkView {...view} />
    </>
  );
}

function Tile({ it, i, onOpen }: { it: WallItem; i: number; onOpen: (it: WallItem) => void }) {
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={it.src} alt={`${it.name}, ${it.kind.toLowerCase()}`} width={it.w} height={it.h} loading={i < 8 ? 'eager' : 'lazy'} decoding="async" />
      <span className="work-tile-cap"><b>{it.name}</b><span className="mono">{it.kind}{it.live ? ' · Live ↗' : ''}</span></span>
    </>
  );
  return (
    <li className="work-tile" style={{ aspectRatio: `${it.w} / ${Math.min(it.h, it.w * 2.2)}` }}>
      {it.live && it.href ? (
        <a href={it.href} target="_blank" rel="noopener" aria-label={`Open ${it.name}, a live site built with DI's skills`}>{body}</a>
      ) : (
        <button type="button" onClick={() => onOpen(it)} aria-label={`See the ${it.name} ${it.kind.toLowerCase()} full size`}>{body}</button>
      )}
      {it.live ? <span className="wall-live mono" aria-hidden="true">Live</span> : null}
    </li>
  );
}
