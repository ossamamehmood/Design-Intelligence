/**
 * Motion & Animation Engine:
 * Combines Emil Kowalski's UI physics (<300ms, no scale(0), active 0.97),
 * GSAP timeline principles, compositor-only rules, and Bodymovin Lottie JSON generation.
 */

export interface MotionArtifactBundle {
  css: string;
  runtimeJs: string;
  lottieJson: Record<string, unknown>;
}

export function generateMotionArtifacts(brandHex: string): MotionArtifactBundle {
  const cleanHex = brandHex.startsWith('#') ? brandHex : '#5A5CFF';
  const r = parseInt(cleanHex.slice(1, 3), 16) / 255 || 0.35;
  const g = parseInt(cleanHex.slice(3, 5), 16) / 255 || 0.36;
  const b = parseInt(cleanHex.slice(5, 7), 16) / 255 || 1.0;

  const css = `/* DI Motion Choreography — Compositor-Only (transform, opacity) */
:root {
  --di-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --di-ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --di-duration-micro: 140ms;
  --di-duration-ui: 240ms;
  --di-duration-hero: 480ms;
}

@keyframes di-rise-in {
  from { opacity: 0; transform: translateY(14px) scale(0.96); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.di-reveal {
  opacity: 0;
  transform: translateY(14px) scale(0.96);
  transition: opacity var(--di-duration-hero) var(--di-ease-out), transform var(--di-duration-hero) var(--di-ease-out);
}
.di-reveal.is-visible {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.cta, button {
  transition: transform var(--di-duration-micro) var(--di-ease-out), opacity var(--di-duration-micro) var(--di-ease-out);
}
.cta:active, button:active {
  transform: scale(0.97);
}

@media (prefers-reduced-motion: reduce) {
  .di-reveal, .di-reveal.is-visible {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
    animation: none !important;
  }
  .cta:active, button:active { transform: none !important; }
}
`;

  const runtimeJs = `// DI Progressive Motion Runtime with reduced-motion guard
(function () {
  var els = document.querySelectorAll('.card, .hero, .di-reveal');
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    els.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }
  els.forEach(function (el, idx) {
    el.classList.add('di-reveal');
    el.style.transitionDelay = Math.min(idx * 45, 240) + 'ms';
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08 });
  els.forEach(function (el) { io.observe(el); });
})();
`;

  // Valid Bodymovin v5.9.0 Lottie JSON vector pulse badge
  const lottieJson = {
    v: '5.9.0',
    fr: 60,
    ip: 0,
    op: 120,
    w: 120,
    h: 120,
    nm: 'DI-Pulse-Mark',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'PulseRing',
        sr: 1,
        ks: {
          o: { a: 1, k: [{ t: 0, s: [100], e: [40] }, { t: 60, s: [40], e: [100] }, { t: 120, s: [100] }] },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 1, k: [{ t: 0, s: [92, 92, 100], e: [106, 106, 100] }, { t: 60, s: [106, 106, 100], e: [92, 92, 100] }, { t: 120, s: [92, 92, 100] }] },
        },
        shapes: [
          {
            ty: 'el',
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [64, 64] },
            nm: 'Circle',
          },
          {
            ty: 'st',
            c: { a: 0, k: [r, g, b, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 6 },
            nm: 'Stroke',
          },
        ],
        ip: 0,
        op: 120,
        st: 0,
      },
    ],
  };

  return { css, runtimeJs, lottieJson };
}
