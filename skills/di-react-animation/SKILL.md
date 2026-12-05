---
name: di-react-animation
description: Animation engineering for React and Next.js with DESIGN INTELLIGENCE - choosing between CSS, Motion (motion/react, formerly Framer Motion), GSAP with useGSAP and ScrollTrigger, the View Transitions API and CSS scroll timelines; variants and orchestration, layout and shared-element animation, AnimatePresence exits, springs, gestures, scroll-linked motion, page transitions, performance budgets, hydration safety and reduced motion. Use when the user wants React animations, page transitions, animated UI states, smooth interactions, Framer Motion or GSAP code in React, or a "premium feeling" React app.
license: Proprietary (owner's private repository)
compatibility: React 18/19, Next.js 14-16 App Router. Motion 11+ (`motion/react`), GSAP 3.12+ with @gsap/react. CSS options need no library.
---

# DI React animation

Motion in a product explains change. Ask of every animation: what changed, where did it come from, where did it go? If the answer is "nothing, it just looks cool", it belongs on the marketing page, not in the app.

## 1. Pick the lightest tool that does the job

| Need | Use | Why |
|---|---|---|
| Hover, press, focus, simple enter | CSS transitions | zero JS, compositor, no hydration risk |
| Reveal on scroll, progress bars, parallax | CSS `animation-timeline: view()/scroll()` | off main thread; finished state where unsupported |
| Mount/unmount, exit animations, lists | Motion `AnimatePresence` | React removes nodes; CSS can't animate an exit |
| Layout changes, shared elements, reorder | Motion `layout` / `layoutId` | FLIP measured for you |
| Route changes, before/after states | View Transitions API (`document.startViewTransition`, Next `unstable_ViewTransition` or React `<ViewTransition>`) | native snapshots, cross-fade + morph |
| Timelines, pinning, scrubbed scroll stories, SVG morph | GSAP + ScrollTrigger via `useGSAP` | sequencing and scroll control |
| Physics, drag, gestures | Motion `drag`, `useSpring`, `whileTap` | springs keep velocity |

Never mix two libraries on the same element. One owner per property.

## 2. Timing system

Put the system in tokens and use it everywhere (DI's `di_motion_system` generates one):

- Durations: micro 120-160 ms, small 200-280 ms, medium 320-420 ms, large 500-700 ms. Exits are ~20 % faster than enters.
- Easing: enter `cubic-bezier(.16,1,.3,1)`, exit `cubic-bezier(.4,0,1,1)`, move `cubic-bezier(.65,0,.35,1)`.
- Springs for anything the user drags or throws: `{ type: 'spring', stiffness: 380, damping: 32, mass: 1 }` (snappy UI), `{ stiffness: 140, damping: 20 }` (soft). `di_spring_easing` converts a spring to CSS `linear()`.
- Stagger lists 30-60 ms, cap the total at ~400 ms: after 8 items, stagger the first 8 and show the rest together.

## 3. Motion (motion/react) patterns

```tsx
'use client';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

const list = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };
const item = { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } } };

export function Results({ rows }: { rows: { id: string; name: string }[] }) {
  const reduce = useReducedMotion();
  return (
    <motion.ul variants={list} initial={reduce ? false : 'hidden'} animate="show">
      <AnimatePresence initial={false}>
        {rows.map((r) => (
          <motion.li key={r.id} variants={item} layout exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.18 } }}>{r.name}</motion.li>
        ))}
      </AnimatePresence>
    </motion.ul>
  );
}
```

- `layoutId` on a card and its expanded view gives a shared-element morph. Wrap in `LayoutGroup` when siblings move too.
- Animate `scale` on layout elements carefully: children distort. Use `layout="position"` for text-heavy elements.
- `useScroll({ target, offset: ['start end', 'end start'] })` + `useTransform` for scroll-linked values; prefer CSS scroll timelines when the effect is purely visual.
- Import from `motion/react` (current package). In server components, keep motion in a small client leaf.

## 4. GSAP in React

```tsx
'use client';
import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
gsap.registerPlugin(ScrollTrigger, useGSAP);

export function Story() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline({ scrollTrigger: { trigger: '.story', start: 'top top', end: '+=150%', scrub: 0.6, pin: true } })
        .from('.story h2', { yPercent: 40, opacity: 0 })
        .from('.story .card', { y: 80, opacity: 0, stagger: 0.12 }, '<0.2');
    });
  }, { scope: root });
  return <div ref={root}><section className="story">{/* ... */}</section></div>;
}
```

- `useGSAP` scopes selectors and reverts everything on unmount (no leaks on route change).
- Use `gsap.matchMedia()` for reduced motion and breakpoints.
- Pin only on desktop; pinned sections on phones feel broken.

## 5. Page and state transitions

- Route change: View Transitions with a 200-300 ms cross-fade plus one named element morphing (`view-transition-name: hero-image`). Give every name exactly one element per page.
- Loading: skeletons shaped like the content, a 150 ms delay before showing them (fast loads never flash), and a cross-fade to content.
- Optimistic UI: show the new state at once, animate it in, roll back with a short shake + message on failure.
- Toasts: enter from the edge nearest the action, 4-6 s, pause on hover, never cover the primary button.

## 6. Hydration and performance

- Never read `window` during render. Start animations in effects or with `initial={false}` so server and client markup match.
- Keep animated subtrees small; `will-change` only during the animation.
- Budget: 60 fps on a mid phone. Profile with Performance panel; anything over 4 ms of scripting per frame goes to CSS or gets removed.
- Large lists: animate only the visible window.

## 7. Accessibility

- `useReducedMotion()` (Motion), `gsap.matchMedia()`, or the CSS media query on every motion path. Replace movement with a short opacity fade, never with nothing at all for state changes.
- Never autoplay motion longer than 5 s without a pause control (WCAG 2.2.2).
- Focus moves with the content: after a route transition, focus the new page heading.

## 8. Ship check

- Every animation answers "what changed?"
- Exits exist and are faster than enters.
- Reduced motion tested. Keyboard path tested. No layout shift.
- Run `di_audit_design` on the rendered page.
