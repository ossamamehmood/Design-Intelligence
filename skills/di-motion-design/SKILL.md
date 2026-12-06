---
name: di-motion-design
description: Design and ship purposeful web motion and motion graphics with DESIGN INTELLIGENCE — per-brand motion languages, physically based springs compiled to CSS linear(), scroll reveals, split-text headlines, count-ups, chart draw-ons, magnetic buttons, View Transitions, and frame-perfect MP4 videos (logo sting, kinetic type, product reel, stat counter, 9:16 story). Use when the user asks for animation, micro-interactions, motion design, easing, springs, scroll effects, page transitions, animated logos, motion graphics, social video or "make it feel alive".
license: MIT
compatibility: Requires DI (Node.js 22.12+). MP4 export needs a Chromium-based browser with WebCodecs (Chrome/Edge 94+). No ffmpeg, no After Effects.
---

# DI motion design

Motion exists to explain change, direct attention and give feedback. Decoration that loops forever is not motion design. DI ships a complete motion language per brand. Use it instead of hand-writing keyframes.

## 1. Pick the motion language

```bash
npx tsx src/cli.ts call di_motion_system '{"archetype":"dark-tech-luxe","intensity":"auto"}'
```

It returns the profile (reveal style, stagger, springs, hover physics, marquee, parallax, count-ups), the generated CSS and the runtime JS. `intensity` is `auto | none | subtle | expressive`. `auto` is `subtle` for civic/accessible and data-dense products and `expressive` elsewhere. Full projects apply this automatically:

```bash
npx tsx src/cli.ts project "<brief>" --motion expressive
```

## 2. Springs, not guesses

```bash
npx tsx src/cli.ts call di_spring_easing '{"preset":"bouncy"}'
npx tsx src/cli.ts call di_spring_easing '{"stiffness":260,"damping":20,"mass":1}'
```

Returns `easing` (CSS `linear(...)`), `durationMs` (the real settling time), `overshootPct` and a `cubic-bezier` fallback. Presets: `gentle`, `smooth`, `snappy`, `bouncy`, `wobbly`, `heavy`. Use the spring's own duration; never pair a spring with an arbitrary one.

## 3. Rules DI enforces (and you should too)

- **Animate only compositor properties:** `transform`, `opacity`, `filter`, `clip-path`. Never width/height/top/left/margin/padding, and never `transition: all`. The QA rules are `motion-layout-property` and `motion-transition-all`.
- **Content is visible without JavaScript.** Reveals hide content only under a `.js` class the runtime sets.
- **`prefers-reduced-motion: reduce`** removes movement. Shaders and 3D render one still frame, count-ups show their final value, and marquees wrap and stop.
- **Anything that moves for more than 5 s needs a pause control** (WCAG 2.2.2). DI adds one to live shader and 3D heroes and to marquees, and the choice is remembered across pages. The QA rule is `pause-control`.
- **Durations:** micro-feedback takes 120–220 ms, entrances 400–800 ms and stagger 40–120 ms per item (capped at 8 items). Quiet luxury moves slower; data products move faster and less.
- **Split text keeps one clean screen-reader copy.** The animated words are `aria-hidden`.
- **Count-ups keep the final value in the DOM** and skip values like "24/7".

## 4. Motion graphics → MP4

```bash
npx tsx src/cli.ts project "<brief>" --deliverables motion --motion-templates logo-sting,social-story
npx tsx src/cli.ts call di_motion_video '{"brief":"<brief>","template":"kinetic-type"}'
```

Templates: `logo-sting` (1920×1080), `kinetic-type` (1080×1350), `product-reel` (1920×1080), `stat-counter` (1080×1080) and `social-story` (1080×1920). Every frame is captured at an exact time (deterministic, no dropped frames), encoded as H.264 with WebCodecs, muxed to a faststart MP4, then played back and verified. A poster JPG is saved too. Also shipped: the editable HTML timeline, brand loaders and a Lottie badge.

## 5. Review checklist

1. Does each motion answer "what changed?" or "look here"? If not, remove it.
2. Is there one hero moment per screen, with everything else quieter?
3. Do repeated interactions feel instant (under 200 ms) and physically consistent (same spring family)?
4. Run `di_audit_design` and confirm that motion and performance score 100 and `pause-control` is absent.

## 6. Films, promos and openers

- **Frame 0 is never empty** and already moving. No static title card to open.
- **One subject per shot**, one thing to read. Interface appears one component at a time, large enough to read on a phone.
- **No dead holds.** A result stays on screen until it can be read, with a little idle life (a drift, a breathing light), then turns into the next object. No cross-fades through an empty frame.
- **The biggest word names the benefit or the product**, never the problem or the input.
- **The background is never one flat colour.** Two layers at least (a base plus light, grain or a soft shape), from the palette, and it keeps moving.
- **Build the poster frame first.** One frame worth keeping as the thumbnail, planned before the rest.
- **Vertical and square cuts are re-laid out, never cropped.** Stack the composition, wrap type to two or three words a line, move the camera vertically.
- **Deterministic rendering.** No `Date.now()` or `Math.random()` in the render path, and changing numbers use tabular figures with a fixed width so the layout doesn't jitter.
- **Check frames, not vibes.** Look at the start, the key beats and the last frame before rendering the full video.
- **Facts stay true.** No invented customer logos, testimonials or numbers presented as real.

Sources: ideas from Leonxlnx/cinetic, bangtutorial/bang-motion and iart-ai/kinetic-typography-skills (MIT), vendored in `external-skills/`.
