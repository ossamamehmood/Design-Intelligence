---
name: di-react-motion-kit
description: A React Bits-style kit of animated components with DESIGN INTELLIGENCE - split, blur, shiny, gradient, decrypt and rotating text; aurora, beams, grid, noise and particle backgrounds; magnetic buttons, tilt and spotlight cards, click sparks, docks, marquees, counters and stacked cards. Every component is original, dependency-light (React + CSS, Motion optional), themable from design tokens, accessible and reduced-motion safe. Use when the user asks for React Bits, animated React components, a "wow" hero, text effects, animated backgrounds, interactive cards, or wants a landing page or app to feel alive in React, Next.js or any JSX framework.
license: Proprietary (owner's private repository)
compatibility: React 18+ or 19, Next.js App Router ('use client' on interactive parts). CSS-only fallbacks work in any framework. Pairs with di-react-animation for orchestration and di-scroll-motion for scroll timelines.
---

# DI React motion kit

Animated components are seasoning. One signature effect per viewport, everything else calm. If two effects compete for the eye, delete one.

## 1. Rules every component follows

- **Tokens, not literals.** Colours come from `--color-accent`, `--color-text` and friends, durations from `--m-*` motion tokens. A component never hard-codes a brand colour.
- **Reduced motion is a design, not an off switch.** Under `prefers-reduced-motion: reduce` show the finished state (full text, static gradient, still background). Check with `window.matchMedia('(prefers-reduced-motion: reduce)')` in effects and a CSS media query for CSS motion.
- **Text stays text.** Split text into spans for animation but keep `aria-label` on the parent with the whole string and `aria-hidden` on the pieces, so screen readers read one sentence, not letters.
- **Compositor only.** Animate `transform`, `opacity`, `filter` and `clip-path`. Never `width`, `top` or `box-shadow` per frame.
- **Pause what you can't see.** Canvas and rAF loops stop when off screen (`IntersectionObserver`) and when the tab is hidden (`document.visibilityState`).
- **Exports get a still frame.** Under a `.di-still` (or `[data-still]`) root, every component renders its end state, so screenshots, Figma and print look designed.

## 2. Text effects

| Effect | Feels | Use for | Build |
|---|---|---|---|
| Split rise | confident | hero headlines | words in `inline-block` spans, `translateY(0.6em)` + opacity, stagger 40-80 ms |
| Blur in | soft, premium | dark tech, luxury | same split, from `filter: blur(10px)` |
| Shiny sweep | product, metallic | one word or a badge | `background: linear-gradient(110deg, text 40%, white 50%, text 60%)`, `background-clip: text`, animate `background-position` |
| Gradient flow | brand energy | one highlight word, never a paragraph | 3-stop brand gradient, `background-size: 200%`, slow 8-12 s loop |
| Decrypt | technical, AI | short labels, numbers, codes | scramble characters from a set, settle left to right in 600-900 ms |
| Rotating words | "for X, Y and Z" | the one variable part of a headline | fixed-width slot (`min-width` in `ch`), roll vertically with clip |
| Count up | proof | figures | rAF from 0 with ease-out, `font-variant-numeric: tabular-nums` so width never jumps |

```tsx
'use client';
import { useEffect, useRef } from 'react';

/** Words rise in on first view. Screen readers get the sentence once. */
export function SplitRise({ text, as: Tag = 'h1', stagger = 60, className = '' }: { text: string; as?: 'h1' | 'h2' | 'p'; stagger?: number; className?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (el.dataset.in = '1', io.disconnect()), { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref as never} aria-label={text} className={`split-rise ${className}`}>
      {text.split(' ').map((w, i) => (
        <span key={i} aria-hidden="true" style={{ ['--i' as string]: i, ['--st' as string]: `${stagger}ms` }}>{w} </span>
      ))}
    </Tag>
  );
}
```

```css
.split-rise span{display:inline-block;opacity:0;transform:translateY(.6em);transition:opacity .7s var(--ease-out,cubic-bezier(.16,1,.3,1)),transform .7s var(--ease-out,cubic-bezier(.16,1,.3,1));transition-delay:calc(var(--i)*var(--st))}
.split-rise[data-in] span,.di-still .split-rise span{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.split-rise span{opacity:1;transform:none;transition:none}}
.shiny{background:linear-gradient(110deg,var(--color-text) 40%,#fff 50%,var(--color-text) 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 3.5s linear infinite}
@keyframes shine{to{background-position:-250% 0}}
```

## 3. Backgrounds

Pick one, keep it behind a contrast scrim, and fade it into the page with a mask.

- **Aurora**: 3 large blurred radial gradients in the brand colours drifting on 18-30 s loops (`transform` only). Cheapest premium look.
- **Beams**: 1-2 px vertical lines with a travelling highlight (`background-position` loop), masked at top and bottom. Reads as "infrastructure".
- **Grid / dots**: `background-image` lines every 48-64 px, radial mask so it fades out from the hero focus. Add a spotlight that follows the pointer (`--x`, `--y` custom properties set on `pointermove`).
- **Noise**: an inline SVG `feTurbulence` at 4-8 % opacity over gradients removes banding and adds tactility.
- **Particles / flow field**: canvas, at most ~120 particles on mobile, `devicePixelRatio` capped at 2, paused off screen. For shaders use di-web-3d.
- **Contours**: topographic SVG paths with a slow `stroke-dashoffset` drift. Calm, "thinking", great for AI and data brands.

Contrast rule: text over any animated background must pass WCAG at the background's brightest frame. Compute the scrim from the brightest colour, not the average (DI's `scrimAlphaFor` does this).

## 4. Interaction components

| Component | Behaviour | Guardrails |
|---|---|---|
| Magnetic button | follows the pointer up to 6-10 px inside a 1.5x hit radius, springs back | disable on touch and reduced motion; never move the label out of the button |
| Tilt card | `rotateX/rotateY` up to 6-8 deg from pointer position, `perspective: 900px` | no tilt on touch; keep text flat with `transform-style` off on the copy |
| Spotlight card | radial highlight at the pointer, border lights up via mask | highlight uses `--color-accent` at 10-18 % |
| Click spark | 8 short lines burst from the click point, 400 ms | purely decorative, `pointer-events:none` |
| Dock | icons scale with distance from pointer (max 1.4x) | keyboard focus scales too |
| Marquee | duplicated track, `translateX(-50%)` loop, mask edges | pause on hover and focus; reduced motion becomes a wrapped list |
| Stack cards | cards pinned with `position: sticky` and offset `top`, scale down as the next arrives | each card needs a solid background |
| Bento reveal | cells rise with 60-80 ms stagger on view | one cell gets the hero treatment |

```tsx
'use client';
import { useRef } from 'react';
/** Pointer-following highlight; the border lights where the pointer is. */
export function SpotlightCard({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty('--x', `${e.clientX - r.left}px`);
    ref.current!.style.setProperty('--y', `${e.clientY - r.top}px`);
  };
  return <div ref={ref} onPointerMove={move} className="spot">{children}</div>;
}
```

```css
.spot{position:relative;border-radius:20px;background:var(--color-surface);border:1px solid var(--color-border-subtle);isolation:isolate}
.spot::before{content:"";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(420px circle at var(--x,50%) var(--y,50%),color-mix(in srgb,var(--color-accent) 16%,transparent),transparent 60%);opacity:0;transition:opacity .3s;z-index:-1}
.spot:hover::before{opacity:1}
```

## 5. Composition recipes

- **AI / dev tool hero**: grid + spotlight background, split-rise headline with one gradient-flow word, a live product window that types and updates, count-up stats.
- **Premium consumer**: aurora + noise, blur-in headline, tilt card product shot, magnetic primary button.
- **Editorial**: no background effect; split-rise only on the H1, scroll-inked statement (di-scroll-motion), stack cards for chapters.
- **Data product**: beams background, decrypt on numbers, count-ups, bento reveal.

## 6. Ship check

- One signature effect per viewport. Name it before building.
- Lighthouse: no layout shift from animated text (reserve width with `ch` or tabular numbers).
- Keyboard: every interactive effect has a focus equivalent.
- Run DI's audit (`di_audit_design`) and look at the page in still mode: it must look finished with all motion off.
