---
name: di-scroll-motion
description: Scroll-driven and kinetic web motion with DESIGN INTELLIGENCE - CSS scroll timelines and view timelines, word-by-word kinetic headlines, scroll "ink" statements, marquee tickers, parallax and count-ups, tuned by a per-brand motion personality (calm, smooth, snappy, bold), with zero JavaScript where possible and a guaranteed still frame for design-tool, SVG and print exports. Use when the user wants a page that moves as you scroll, animated or kinetic typography, a futuristic or "alive" landing page, an Awwwards-style scroll story, or motion that must also export cleanly as a static design.
license: Proprietary (owner's private repository)
compatibility: Pure CSS (Chrome/Edge 115+, Safari 26+ for scroll timelines; everything else gets the finished state). With DI Studio, composed landing pages and graphics apply this automatically.
---

# DI scroll and kinetic motion

Scroll motion is choreography the reader controls. Their thumb is the playhead, so the page should never move faster than they do, never hide content they have scrolled past, and never block a click.

## 1. Pick a motion personality, not effects

One brand, one personality. DI Studio maps each direction to one of four and drives every animation from the same variables, so a page never mixes a bouncy card with a slow fade.

| Personality | Feels like | Rise `--m-y` | Word stagger `--m-word` | Use for |
|---|---|---|---|---|
| calm | a museum wall | 16px | 70ms | quiet luxury, editorial, nordic, civic |
| smooth | a good camera move | 26px + soft blur | 80ms | dark tech, soft organic, gallery |
| snappy | a well-made tool | 12px | 40ms | Swiss precision, data-dense products |
| bold | a stadium screen | 56px + scale | 60ms | sport, brutalist, playful pop, retro |

- Always set motion through custom properties (`--m-y`, `--m-scale`, `--m-blur`, `--m-load`, `--m-word`) on the root, so one switch changes the whole page and the reduced-motion and still modes can zero them in one place.
- Never give two sections different easing families. Pick one enter curve and one exit curve per brand.

## 2. Scroll-driven animation in CSS

Use `animation-timeline: view()` for reveals and `scroll()` for progress. It runs on the compositor and needs no scroll listener.

```css
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal { animation: rise linear both; animation-timeline: view(); animation-range: entry 0% cover 30%; }
  }
}
@keyframes rise { from { opacity: 0; transform: translateY(var(--m-y)) scale(var(--m-scale, 1)); } }
```

- Always wrap scroll timelines in `@supports` and `prefers-reduced-motion: no-preference`, so older browsers and people who asked for less motion get the finished layout, not a hidden one.
- Always finish a reveal by `cover 30%` at the latest. Content still fading in at the middle of the screen reads as broken.
- Never animate `width`, `height`, `top`, `left`, `margin` or `padding` on scroll. Use `transform`, `opacity`, `clip-path` and `filter` only.
- Never scroll-jack (no wheel listeners, no forced snap on long pages, no pinned sections longer than one screen).
- A box with `overflow: hidden` is a scroll container, so `view()` inside it measures against that box and never moves. For slides and clipped cards, name the box's own timeline (`view-timeline: --slide`) and point its children at it (`animation-timeline: --slide`), or clip with `overflow: clip`.

## 3. Kinetic headlines

Split the hero headline into words, not letters, and stagger them once on load.

```html
<h1 class="kin"><span class="w" style="--i:0">Coffee</span> <span class="w" style="--i:1">roasted</span> …</h1>
```
```css
.kin .w { display: inline-block; animation: rise var(--m-load) var(--ease-enter) both; animation-delay: calc(.04s + var(--i) * var(--m-word)); }
```

- Keep the real words and the spaces between them in the DOM, so screen readers and copy-paste read one clean sentence. If you ever split into letters, put the sentence in an aria-label and mark the letter spans aria-hidden.
- Never split into letters for body copy or headlines over 12 words; the stagger becomes a wait.
- Keep the highlighted word (`<em class="hl">`) inside its word span so the highlight moves with it.

## 4. Statement "ink"

A single bold sentence whose words darken as it crosses the viewport makes the reader feel the line. Set each word's opacity from a view timeline on the paragraph (`view-timeline-name: --say`) with a per-word range. Use it once per page, for the one sentence that carries the positioning.

## 5. Marquees and tickers

- Use a marquee only for logos, short proof points or a festival lineup, never for sentences people must read.
- Duplicate the track once and animate `translateX(-50%)` for a seamless loop; pause on hover and focus.
- Anything that moves longer than 5 seconds needs a pause control or must stop under reduced motion (WCAG 2.2.2). DI's tickers wrap into a static row when motion is reduced.

## 6. The still frame (Figma, SVG, Adobe, print)

Motion lives in the HTML only. Every export must capture the finished design.

- Always provide a still switch: DI uses `.di-still` (and `.di-capturing` during export) on `<html>` to set every animation and transition to `none`, show every revealed element at full opacity, and wrap marquees.
- Never let an export capture a mid-animation frame. Set the still class, wait two animation frames, then capture.
- Never rely on motion to convey information. If the meaning disappears in the still frame, it was decoration.

## 7. Review checklist

1. Freeze the page (`document.documentElement.classList.add('di-still')`): is everything visible and in place?
2. Turn on reduced motion: does nothing move and nothing stay hidden?
3. Scroll fast from top to bottom: is every section readable by the time it reaches the middle of the screen?
4. Is there one hero motion moment, with the rest quieter?
5. Run `npm run layout` in DI Studio; it audits in the still state.
