/**
 * Design System Bundle: concept -> verified color system + type system + foundations,
 * and the CSS custom-property layer every DI deliverable is built on.
 */
import { buildColorSystem, type ColorSystem, type SemanticTheme } from './color/palette.js';
import { hexToOklch, parseColor } from './color/oklch.js';
import { buildFoundations, cubic, type Foundations } from './layout/foundations.js';
import { buildTypeSystem, getFontPairing, FONT_PAIRINGS, type TypeSystem } from './typography/type-system.js';
import type { CreativeConcept } from './direction/concepts.js';
import type { Archetype } from './direction/archetypes.js';
import { motionProfileFor, type MotionIntensity, type MotionProfile } from './motion/motion-system.js';
import type { ShaderId } from './three/shaders.js';
import type { SceneId } from './three/scenes.js';

export type HeroVisualKind = 'mockup' | 'art' | 'shader' | 'scene';

export interface HeroVisualPlan {
  kind: HeroVisualKind;
  shader?: ShaderId;
  scene?: SceneId;
  /** Full-bleed animated background behind the hero copy (dark themes), protected by a computed scrim. */
  background?: ShaderId;
}

export interface DesignSystemBundle {
  name: string;
  concept: Pick<CreativeConcept, 'id' | 'title' | 'tagline' | 'archetypeId' | 'rationale'>;
  archetype: Archetype;
  mode: 'light' | 'dark';
  colors: ColorSystem;
  theme: SemanticTheme; // active (default-mode) theme
  type: TypeSystem;
  foundations: Foundations;
  motion: MotionProfile;
  visual?: HeroVisualPlan;
}

export function buildDesignSystem(name: string, concept: CreativeConcept, opts: { motion?: MotionIntensity | 'auto' } = {}): DesignSystemBundle {
  const a = concept.archetype;
  const colors = buildColorSystem(concept.colorInput);
  const pairing = getFontPairing(concept.fontPairingId) ?? FONT_PAIRINGS[0];
  const type = buildTypeSystem({ pairing, context: a.typeContext });
  const ink = parseColor(colors.themes.light.textPrimary);
  const shadowTint = a.shadow === 'hard' ? `${Math.round(ink.r * 255)}, ${Math.round(ink.g * 255)}, ${Math.round(ink.b * 255)}` : undefined;
  const foundations = buildFoundations({
    density: a.density,
    radius: a.radius,
    shadow: concept.mode === 'dark' && a.shadow === 'soft' ? 'none' : a.shadow,
    motion: a.motion,
    border: a.border,
    shadowTint,
  });
  return {
    name,
    concept: { id: concept.id, title: concept.title, tagline: concept.tagline, archetypeId: concept.archetypeId, rationale: concept.rationale },
    archetype: a,
    mode: concept.mode,
    colors,
    theme: colors.themes[concept.mode],
    type,
    foundations,
    motion: motionProfileFor(a.id, opts.motion ?? 'auto'),
  };
}

function themeVars(t: SemanticTheme, dataViz: string[]): string {
  const v: Array<[string, string]> = [
    ['canvas', t.canvas], ['surface', t.surface], ['surface-elevated', t.surfaceElevated], ['surface-sunken', t.surfaceSunken],
    ['border-subtle', t.borderSubtle], ['border-strong', t.borderStrong], ['text', t.textPrimary], ['text-secondary', t.textSecondary],
    ['text-muted', t.textMuted], ['text-inverse', t.textInverse], ['accent', t.accent], ['accent-hover', t.accentHover],
    ['accent-subtle', t.accentSubtle], ['on-accent', t.onAccent], ['accent-text', t.accentText], ['secondary', t.secondary],
    ['on-secondary', t.onSecondary], ['focus', t.focusRing], ['success', t.success], ['success-subtle', t.successSubtle],
    ['warning', t.warning], ['warning-subtle', t.warningSubtle], ['danger', t.danger], ['danger-subtle', t.dangerSubtle],
    ['info', t.info], ['info-subtle', t.infoSubtle], ['scrim', t.scrim],
  ];
  const lines = v.map(([k, val]) => `  --color-${k}: ${val};`);
  dataViz.forEach((c, i) => lines.push(`  --color-chart-${i + 1}: ${c};`));
  lines.push(`  color-scheme: ${t.mode};`);
  return lines.join('\n');
}

/** Fluid clamp() between two px values across the 360px → 1280px viewport range. */
export function fluid(minPx: number, maxPx: number, vMin = 360, vMax = 1280): string {
  const slope = (maxPx - minPx) / (vMax - vMin);
  const intercept = minPx - slope * vMin;
  return `clamp(${(minPx / 16).toFixed(3)}rem, ${(intercept / 16).toFixed(3)}rem + ${(slope * 100).toFixed(3)}vw, ${(maxPx / 16).toFixed(3)}rem)`;
}

/** CSS custom properties for both modes; default mode on :root, explicit overrides via [data-theme]. */
export function systemVariablesCss(b: DesignSystemBundle): string {
  const f = b.foundations;
  const ts = b.type;
  const other = b.mode === 'light' ? 'dark' : 'light';
  const scale = ts.steps
    .map((s) => `  --text-${s.name}: ${s.css};\n  --leading-${s.name}: ${s.lineHeight};\n  --tracking-${s.name}: ${s.letterSpacing};`)
    .join('\n');
  const space = Object.entries(f.space).map(([k, v]) => `  --space-${k}: ${v / 16}rem;`).join('\n');
  const brandScale = Object.entries(b.colors.scales.brand).map(([k, v]) => `  --brand-${k}: ${v};`).join('\n');
  const neutralScale = Object.entries(b.colors.scales.neutral).map(([k, v]) => `  --neutral-${k}: ${v};`).join('\n');
  const accentHue = Math.round(hexToOklch(b.theme.accent).h);
  return `/* ${b.name} — design tokens generated by DESIGN INTELLIGENCE (concept ${b.concept.id}: ${b.concept.title}) */
:root {
${themeVars(b.theme, b.colors.dataViz[b.mode])}
${brandScale}
${neutralScale}
  --accent-hue: ${accentHue};
  --font-display: ${ts.stacks.display};
  --font-body: ${ts.stacks.body};
  --font-mono: ${ts.stacks.mono};
  --heading-weight: ${ts.pairing.headingWeight};
  --heading-case: ${ts.pairing.displayCase === 'uppercase' ? 'uppercase' : 'none'};
${scale}
  --measure: ${ts.measure};
${space}
  --section-y: ${fluid(f.section.mobile, f.section.desktop)};
  --container-max: ${f.container.max / 16}rem;
  --gutter: clamp(${f.container.gutterMobile / 16}rem, 4vw, ${f.container.gutterDesktop / 16}rem);
  --radius-sm: ${f.radius.sm}px;
  --radius-md: ${f.radius.md}px;
  --radius-lg: ${f.radius.lg}px;
  --radius-xl: ${f.radius.xl}px;
  --radius-pill: ${f.radius.pill}px;
  --border-width: ${f.border.width}px;
  --shadow-sm: ${f.shadow.sm};
  --shadow-md: ${f.shadow.md};
  --shadow-lg: ${f.shadow.lg};
  --duration-fast: ${f.motion.duration.fast}ms;
  --duration-base: ${f.motion.duration.base}ms;
  --duration-slow: ${f.motion.duration.slow}ms;
  --ease-standard: ${cubic(f.motion.easing.standard)};
  --ease-enter: ${cubic(f.motion.easing.enter)};
  --ease-emphasized: ${cubic(f.motion.easing.emphasized)};
  --touch-target: ${f.touchTarget}px;
}
[data-theme="${b.mode}"] {
${themeVars(b.theme, b.colors.dataViz[b.mode])}
}
[data-theme="${other}"] {
${themeVars(b.colors.themes[other], b.colors.dataViz[other])}
}
`;
}
