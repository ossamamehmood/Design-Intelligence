'use client';
import { useCallback, useRef, useState } from 'react';
import type { WallItem } from '@/lib/showcase';

/** State for the full-size view, shared by the wall and the /work grid. */
export function useWorkView() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<WallItem | null>(null);
  const show = useCallback((it: WallItem) => {
    setOpen(it);
    requestAnimationFrame(() => ref.current?.showModal());
  }, []);
  return { ref, open, setOpen, show };
}

/** One piece full size, with its brief. Tall pieces scroll inside the frame. */
export default function WorkView({ ref, open, setOpen }: ReturnType<typeof useWorkView>) {
  return (
    <dialog ref={ref} className="wall-view" onClose={() => setOpen(null)} onClick={(e) => e.target === ref.current && ref.current?.close()}>
      {open && (
        <figure>
          <button type="button" className="wall-close" onClick={() => ref.current?.close()} aria-label="Close">×</button>
          <div className={`wall-view-img ${open.h > open.w * 1.9 ? 'tall' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.full} alt={`${open.name}, ${open.kind.toLowerCase()}`} width={open.w} height={open.h} />
          </div>
          <figcaption>
            <span className="mono">{open.kind}</span>
            <b>{open.name}</b>
            {open.brief ? <span>“{open.brief}”</span> : null}
            {open.href ? <a href={open.href} target="_blank" rel="noopener" className="btn btn-sm btn-ghost">{open.live ? 'Visit the site ↗' : 'Open the page ↗'}</a> : null}
          </figcaption>
        </figure>
      )}
    </dialog>
  );
}
