'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryItem } from '@/lib/showcase';

const GAP = 28; // px of arc between neighbouring cards

/**
 * The gallery ring: DI's work standing in a slow-turning 3D circle. Drag or swipe to spin it, use the arrows or the
 * keyboard to step, click the front piece to see it full size. The caption follows whichever piece faces you.
 * With reduced motion the ring holds still until you step it.
 */
export default function Orbit({ items }: { items: GalleryItem[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const cards = useRef<Array<HTMLLIElement | null>>([]);
  const [h, setH] = useState(340);
  const [front, setFront] = useState(0);
  const [open, setOpen] = useState<GalleryItem | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  // Card geometry: one height, widths from each piece's own shape, angles in proportion to width.
  const geo = useMemo(() => {
    const widths = items.map((it) => Math.round((h * it.w) / it.h));
    const total = widths.reduce((a, w) => a + w + GAP, 0);
    const radius = total / (2 * Math.PI);
    let acc = 0;
    const angles = widths.map((w) => {
      const a = ((acc + w / 2) / total) * 360;
      acc += w + GAP;
      return a;
    });
    return { widths, radius, angles };
  }, [items, h]);

  // Motion state lives in refs so the frame loop never re-renders React.
  const angle = useRef(0);
  const vel = useRef(0);
  const target = useRef<number | null>(null);
  const aim = useRef(0); // index the ring is turning to, so quick repeated steps add up
  const hover = useRef(false);
  const drag = useRef<{ x: number; a: number; t: number; moved: number } | null>(null);
  const still = useRef(false);
  const visible = useRef(true);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    still.current = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const size = () => setH(Math.round(Math.min(360, Math.max(210, el.clientWidth * 0.26))));
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { rootMargin: '200px 0px' });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  const paint = useCallback(() => {
    const r = ring.current;
    if (!r) return;
    r.style.setProperty('--a', `${-angle.current}deg`);
    let best = 0, bestCos = -2;
    geo.angles.forEach((a, i) => {
      const rel = ((a - angle.current) * Math.PI) / 180;
      const c = Math.cos(rel);
      const card = cards.current[i];
      if (card) {
        card.style.setProperty('--f', c.toFixed(3));
        card.style.zIndex = String(Math.round((c + 1) * 50));
      }
      if (c > bestCos) { bestCos = c; best = i; }
    });
    setFront((f) => (f === best ? f : best));
  }, [geo]);

  useEffect(() => {
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(64, now - last) / 16.67;
      last = now;
      if (visible.current && !drag.current) {
        if (target.current !== null) {
          const d = target.current - angle.current;
          angle.current += d * 0.12 * dt;
          if (Math.abs(d) < 0.05) { angle.current = target.current; target.current = null; }
        } else {
          angle.current += vel.current * dt;
          vel.current *= Math.pow(0.94, dt);
          if (!still.current && !hover.current && Math.abs(vel.current) < 0.08) angle.current += 0.07 * dt;
        }
      }
      paint();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paint]);

  // Turn piece i to the front, the shortest way round.
  const turnTo = (i: number) => {
    let a = geo.angles[i];
    while (a - angle.current > 180) a -= 360;
    while (a - angle.current < -180) a += 360;
    vel.current = 0;
    aim.current = i;
    target.current = a;
  };
  // Step from the piece in front, or from where the ring is already heading.
  const step = (dir: 1 | -1) => turnTo(((target.current !== null ? aim.current : front) + dir + items.length) % items.length);

  const onDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, a: angle.current, t: performance.now(), moved: 0 };
    target.current = null;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const next = d.a - dx * 0.18;
    const now = performance.now();
    vel.current = ((next - angle.current) / Math.max(1, now - d.t)) * 16.67;
    d.t = now;
    d.moved = Math.max(d.moved, Math.abs(dx));
    angle.current = next;
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (d && d.moved < 6) {
      // A tap, not a drag: open what was tapped if it faces us, otherwise turn it to the front.
      const li = (e.target as HTMLElement).closest('li');
      const i = li ? cards.current.indexOf(li as HTMLLIElement) : -1;
      if (i >= 0) {
        if (i === front) show(items[i]);
        else turnTo(i);
      }
    }
  };

  const show = (it: GalleryItem) => {
    setOpen(it);
    requestAnimationFrame(() => dialog.current?.showModal());
  };

  const cur = items[front];
  return (
    <div className="orbit">
      <div
        ref={stage}
        className="orbit-stage"
        style={{ ['--h' as string]: `${h}px`, ['--r' as string]: `${geo.radius}px` }}
        onPointerEnter={() => (hover.current = true)}
        onPointerLeave={() => (hover.current = false)}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(cur); }
        }}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Gallery of designs DI made. Use the left and right arrow keys to turn it, Enter to view the front piece."
      >
        <div className="orbit-floor" aria-hidden="true" />
        <div ref={ring} className="orbit-ring">
          <ul>
            {items.map((it, i) => (
              <li
                key={it.src}
                ref={(el) => { cards.current[i] = el; }}
                className="orbit-card"
                style={{ width: geo.widths[i], ['--t' as string]: `rotateY(${geo.angles[i]}deg) translateZ(var(--r))` }}
                aria-hidden={i !== front || undefined}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.src} alt={i === front ? `${it.name}, ${it.kind.toLowerCase()} made by DI` : ''} width={geo.widths[i]} height={h} loading="lazy" decoding="async" draggable={false} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="orbit-bar">
        <button type="button" className="orbit-btn" onClick={() => step(-1)} aria-label="Previous design">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
        <div className="orbit-cap" aria-live="polite">
          <p className="mono"><b>{cur.kind}</b><span>{String(front + 1).padStart(2, '0')} / {String(items.length).padStart(2, '0')}</span></p>
          <h3>{cur.name}</h3>
          <p className="orbit-brief">“{cur.brief}”</p>
        </div>
        <button type="button" className="orbit-btn" onClick={() => step(1)} aria-label="Next design">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </div>

      <dialog ref={dialog} className="orbit-view" onClose={() => setOpen(null)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
        {open && (
          <figure>
            <button type="button" className="orbit-close" onClick={() => dialog.current?.close()} aria-label="Close">×</button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.src} alt={`${open.name}, ${open.kind.toLowerCase()} made by DI`} />
            <figcaption>
              <span className="mono">{open.kind}</span>
              <b>{open.name}</b>
              <span>“{open.brief}”</span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </div>
  );
}
