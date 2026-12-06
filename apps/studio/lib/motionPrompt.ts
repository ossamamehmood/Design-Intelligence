/**
 * "Animate this": the instruction DI's motion agent gives a model to add motion to a finished design. It keeps
 * the layout, words and colours, and writes motion that DI can export (CSS animations on a clock, so a video,
 * HyperFrames project or Lottie plays exactly what the page plays) and that the motion critic will pass.
 */
export const ANIMATE = `Add purposeful motion to this design. Keep the layout, every word, the colours, the fonts and the photos exactly as they are; only add motion.
- One signature moment: the headline or hero element arrives first (by 0.8 s) with a confident move (a 24-48 px rise, a clip-path wipe or a scale from 0.96), the rest follows in reading order, staggered 60-120 ms.
- Everything has arrived by 2.5 s. Then it holds still, except at most one quiet ambient move on a decorative element (a slow drift, a soft pulse): a cycle of 4 s or less that runs 2 or 3 times and stops. Nothing loops forever.
- Use CSS @keyframes on load with animation-fill-mode: both and a finite iteration count. Animate only transform, opacity, filter and clip-path. No JavaScript timers, no scroll triggers for the first screen.
- A clip-path wipe ends at clip-path: none, never at inset(0): inset(0) slices off descenders (g, y, p) and italic overhangs. Start it from an inset with room to spare, like inset(0 100% -20% 0).
- Text never passes over other text, and nothing leaves its box or the frame at any moment of the animation.
- Every element that animates ends fully visible.
- Add @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } } so people who turn motion off see the finished design.
- Easing: cubic-bezier(0.2, 0.8, 0.2, 1) for arrivals; nothing bounces more than once.`;

/** The motion critic's findings, as the fix instruction a model gets. */
export const MOTION_FIX = (issues: string[]) => `Fix the motion in this design without changing layout, words or colours:\n${issues.map((i) => `- ${i}`).join('\n')}`;
