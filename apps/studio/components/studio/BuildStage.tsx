'use client';
/**
 * What people see while DI designs: never the code. The chosen direction (brand name in its own display font,
 * palette, type pairing) appears first, then a wireframe of the format assembles block by block as the model writes,
 * with the build steps ticking off, a clock and short tips about what they can do next.
 */
import { useEffect, useMemo, useState } from 'react';
import type { PlanInfo } from '@/lib/client/store';

export const STEPS = ['Reading your brief', 'Choosing a direction', 'Setting type and colour', 'Laying out the page', 'Writing the copy', 'Placing photos and detail', 'Checking the design'] as const;

/** Roughly how long a finished design of each kind is, in characters, so progress can be estimated. */
const EXPECTED: Record<string, number> = { landing: 26000, app: 16000, dashboard: 18000, mobile: 12000, deck: 22000, carousel: 16000, email: 12000, system: 16000, brand: 14000 };

/** Which build step we're on, from what has arrived so far. */
export function buildStep(s: { plan: boolean; model: boolean; chars: number; kind: string; done?: boolean }): { step: number; progress: number } {
  // Past 90% of the usual length the bar keeps creeping towards 97% instead of claiming it's done, so a longer design
  // than usual still shows movement and never reaches "Checking the design" while the model is writing.
  const e = EXPECTED[s.kind] ?? 9000;
  const p = s.chars <= 0.9 * e ? s.chars / e : 0.9 + 0.07 * (1 - Math.exp(-(s.chars - 0.9 * e) / e));
  if (s.done) return { step: STEPS.length, progress: 1 };
  if (!s.plan) return { step: 0, progress: 0.03 };
  if (!s.model && !s.chars) return { step: 1, progress: 0.08 };
  if (!s.chars) return { step: 2, progress: 0.12 };
  const step = p < 0.3 ? 3 : p < 0.65 ? 4 : 5;
  return { step, progress: 0.12 + p * 0.88 };
}

const TIPS = [
  'When it is ready, click any part of the design and describe a change. Only that part is redesigned.',
  'A free vision model looks at every finished design and suggests one fix you can apply in a click.',
  'Export to Figma, PowerPoint, PDF, PNG or clean HTML from the top bar.',
  'Turn on “3 directions” to get three different takes on the same brief and keep the best.',
  'Paste a website link or a DESIGN.md as a reference and DI designs in that style.',
  'The theme panel changes colour, light or dark, corners and fonts without touching the words.',
  'DI states only what your brief says: no made-up prices, offers, reviews or numbers.',
  'Every design works on phones: DI checks it at 390 px for overlaps and clipped text.',
  'Photos are generated for your brief by free image models, without watermarks.',
  'You can use DI from Claude, ChatGPT, Cursor or any MCP client. See “Use DI anywhere”.',
];

function blocksFor(kind: string, fixed: boolean): Array<{ x: number; y: number; w: number; h: number; t: 'bg' | 'line' | 'head' | 'img' | 'btn' | 'card' }> {
  if (!fixed)
    return [
      { x: 4, y: 2, w: 16, h: 3, t: 'line' },
      { x: 62, y: 2, w: 34, h: 3, t: 'line' },
      { x: 4, y: 12, w: 52, h: 7, t: 'head' },
      { x: 4, y: 21, w: 40, h: 7, t: 'head' },
      { x: 4, y: 31, w: 44, h: 3, t: 'line' },
      { x: 4, y: 38, w: 18, h: 5, t: 'btn' },
      { x: 58, y: 11, w: 38, h: 34, t: 'img' },
      { x: 4, y: 52, w: 92, h: 3, t: 'line' },
      { x: 4, y: 60, w: 29, h: 18, t: 'card' },
      { x: 35.5, y: 60, w: 29, h: 18, t: 'card' },
      { x: 67, y: 60, w: 29, h: 18, t: 'card' },
      { x: 4, y: 84, w: 60, h: 6, t: 'head' },
      { x: 4, y: 93, w: 22, h: 4, t: 'btn' },
    ];
  if (kind === 'deck')
    return [
      { x: 0, y: 0, w: 100, h: 100, t: 'bg' },
      { x: 7, y: 10, w: 20, h: 4, t: 'line' },
      { x: 7, y: 22, w: 54, h: 12, t: 'head' },
      { x: 7, y: 37, w: 40, h: 12, t: 'head' },
      { x: 7, y: 60, w: 36, h: 4, t: 'line' },
      { x: 58, y: 22, w: 35, h: 60, t: 'img' },
      { x: 7, y: 84, w: 18, h: 4, t: 'line' },
    ];
  return [
    { x: 0, y: 0, w: 100, h: 100, t: 'bg' },
    { x: 8, y: 6, w: 22, h: 3, t: 'line' },
    { x: 8, y: 14, w: 80, h: 10, t: 'head' },
    { x: 8, y: 26, w: 62, h: 10, t: 'head' },
    { x: 8, y: 40, w: 84, h: 34, t: 'img' },
    { x: 8, y: 79, w: 56, h: 3, t: 'line' },
    { x: 8, y: 87, w: 30, h: 6, t: 'btn' },
  ];
}

function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function BuildStage({ plan, kind, width, height, chars, model, started, modelLine }: { plan: PlanInfo | null; kind: string; width: number; height: number | null; chars: number; model: boolean; started: number; modelLine?: string }) {
  const [now, setNow] = useState(() => Date.now());
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    const u = setInterval(() => setTip((i) => i + 1), 6500);
    return () => {
      clearInterval(t);
      clearInterval(u);
    };
  }, []);
  const { step, progress } = buildStep({ plan: !!plan, model, chars, kind });
  const blocks = useMemo(() => blocksFor(kind, !!height), [kind, height]);
  const shown = Math.round(progress * blocks.length + 0.5);
  const pal = plan?.concept.palette ?? {};
  const accent = pal.accent ?? 'var(--signal)';
  const canvas = pal.canvas ?? pal.background ?? 'var(--ink-2)';
  const surface = pal.border ?? pal.surface ?? 'rgba(127,127,127,.25)';
  const second = pal.secondary ?? accent;
  const text = pal.text ?? 'var(--paper)';
  const ratio = height ? width / height : 16 / 10;
  const fontUrl = plan?.concept.fonts.url;
  const fill: Record<string, string> = { bg: canvas, line: `color-mix(in srgb, ${text} 28%, transparent)`, head: `color-mix(in srgb, ${text} 75%, transparent)`, img: `color-mix(in srgb, ${second} 38%, ${surface})`, btn: accent, card: surface };

  return (
    <div className="build" role="status" aria-live="polite" aria-label={`${STEPS[Math.min(step, STEPS.length - 1)]}, ${Math.round(progress * 100)} percent`}>
      {fontUrl && <link rel="stylesheet" href={fontUrl} />}
      <div className="build-head">
        <span className="mono small">{plan ? plan.concept.title : 'New design'}</span>
        <b style={plan ? { fontFamily: `'${plan.concept.fonts.display}', var(--font-display)` } : undefined}>{plan ? plan.brandName : 'Reading your brief…'}</b>
        {plan && (
          <span className="build-meta mono small">
            <span className="build-swatches" aria-hidden="true">
              {Object.values(pal).slice(0, 6).map((c, i) => <i key={i} style={{ background: c, animationDelay: `${i * 90}ms` }} />)}
            </span>
            {plan.concept.fonts.display} + {plan.concept.fonts.body}
          </span>
        )}
      </div>

      <div className="build-body">
        <div className="build-frame" style={{ aspectRatio: String(ratio), background: height ? 'transparent' : canvas }} aria-hidden="true">
          {blocks.map((b, i) => (
            <span key={i} className={`bb bb-${b.t} ${i < shown ? 'on' : ''}`} style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%`, background: fill[b.t], transitionDelay: `${(i % 3) * 60}ms` }} />
          ))}
          <span className="build-scan" />
        </div>

        <div className="build-side">
          <ol className="build-steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
                <span className="dot" aria-hidden="true" />
                {s}
              </li>
            ))}
          </ol>
          <div className="build-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(progress * 100)}%`, background: accent }} />
          </div>
          <p className="mono small build-time">
            {clock(now - started)}
            {modelLine ? ` · ${modelLine}` : ''}
          </p>
          <p className="build-tip" key={tip}>
            <span className="mono small">Tip</span> {TIPS[tip % TIPS.length]}
          </p>
        </div>
      </div>
    </div>
  );
}

/** One line over the live preview: the step, a thin bar and the clock. */
export function BuildPill({ kind, chars, started, label, accent }: { kind: string; chars: number; started: number; label: string; accent?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const { step, progress } = buildStep({ plan: true, model: true, chars, kind });
  return (
    <div className="refining build-pill mono" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{STEPS[Math.min(step, STEPS.length - 1)]}</span>
      <span className="build-bar small" aria-hidden="true"><i style={{ width: `${Math.round(progress * 100)}%`, background: accent ?? 'var(--signal)' }} /></span>
      <span>{clock(now - started)}</span>
      <span className="sr-only">{label}</span>
    </div>
  );
}
