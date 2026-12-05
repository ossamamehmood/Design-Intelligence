'use client';
import { useEffect, useRef } from 'react';

/**
 * The brand's topographic field, alive: contour rings that breathe around a focal point, with one gradient line
 * travelling outward like the README banner. Canvas 2D, ~30 fps, paused off-screen, a still frame for reduced motion.
 */
export default function Field({ rings = 30, focus = [0.68, 0.46], className = '' }: { rings?: number; focus?: [number, number]; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, dpr = 1, raf = 0, visible = true, last = 0;
    const target = { x: focus[0], y: focus[1] }, cur = { x: focus[0], y: focus[1] };
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const noise = (a: number, i: number, t: number) =>
      Math.sin(a * 2 + i * 0.7 + t * 0.9) * 0.55 + Math.sin(a * 3 - i * 0.43 + t * 0.6) * 0.3 + Math.sin(a * 5 + i * 1.3 - t * 1.1) * 0.15;
    const draw = (time: number) => {
      const t = time / 1000;
      cur.x += (target.x - cur.x) * 0.04; cur.y += (target.y - cur.y) * 0.04;
      const cx = w * cur.x, cy = h * cur.y;
      const unit = Math.max(w, h) / 46;
      ctx.clearRect(0, 0, w, h);
      const hot = (t * 2.2) % (rings + 8);
      for (let i = 0; i < rings; i++) {
        const r = unit * (1.6 + i * 1.05);
        const amp = unit * (0.25 + i * 0.07);
        ctx.beginPath();
        for (let k = 0; k <= 96; k++) {
          const a = (k / 96) * Math.PI * 2;
          const rr = r + amp * noise(a, i, t * 0.35);
          const x = cx + Math.cos(a) * rr * 1.2, y = cy + Math.sin(a) * rr * 0.82;
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.closePath();
        const d = Math.abs(i - hot);
        if (d < 1) {
          const g = ctx.createLinearGradient(cx - r * 1.2, cy, cx + r * 1.2, cy);
          g.addColorStop(0, 'rgba(2,254,220,.9)'); g.addColorStop(0.5, 'rgba(90,92,255,.9)'); g.addColorStop(1, 'rgba(245,2,253,.9)');
          ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.globalAlpha = 1 - d;
        } else {
          ctx.strokeStyle = 'rgb(167,176,194)'; ctx.lineWidth = 1; ctx.globalAlpha = 0.04 + 0.2 * (1 - i / rings);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || time - last < 33) return;
      last = time; draw(time);
    };
    size();
    if (reduce) draw(4000);
    else raf = requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => { size(); if (reduce) draw(4000); });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(cv);
    const move = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      if (e.clientY > r.bottom || e.clientY < r.top) return;
      target.x = focus[0] + ((e.clientX - r.left) / r.width - 0.5) * 0.08;
      target.y = focus[1] + ((e.clientY - r.top) / r.height - 0.5) * 0.08;
    };
    addEventListener('pointermove', move, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener('pointermove', move); };
  }, [rings, focus]);
  return <canvas ref={ref} className={`field ${className}`} aria-hidden="true" />;
}
