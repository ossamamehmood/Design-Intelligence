'use client';
import type { GalleryItem } from '@/lib/showcase';

/**
 * A bento of standout pieces. A soft light follows the pointer over each tile and the tile leans toward it a little.
 * Touch and reduced motion get the same grid, lit evenly and flat.
 */
export default function Spotlight({ items }: { items: GalleryItem[] }) {
  const move = (e: React.PointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== 'mouse') return;
    const tile = (e.target as HTMLElement).closest('li');
    if (!tile) return;
    const r = tile.getBoundingClientRect();
    tile.style.setProperty('--lx', `${e.clientX - r.left}px`);
    tile.style.setProperty('--ly', `${e.clientY - r.top}px`);
    tile.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`);
    tile.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 6}deg`);
  };
  const leave = (e: React.PointerEvent<HTMLLIElement>) => {
    e.currentTarget.style.removeProperty('--rx');
    e.currentTarget.style.removeProperty('--ry');
  };
  return (
    <ul className="spot" onPointerMove={move}>
      {items.map((it, i) => (
        <li key={it.src} className={`spot-tile s-${it.shape ?? 'tall'}`} onPointerLeave={leave} data-reveal style={{ ['--i' as string]: i % 4 }}>
          <div className="spot-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.src} alt={`${it.name}, ${it.kind.toLowerCase()} made by DI`} loading="lazy" decoding="async" width={it.w} height={it.h} />
            <span className="spot-cap"><b>{it.name}</b><span className="mono">{it.kind}</span></span>
          </div>
        </li>
      ))}
    </ul>
  );
}
