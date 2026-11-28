/**
 * DI Layout & Motion Foundations: spacing rhythm, radii, elevation, breakpoints, grid,
 * and motion tokens. Values are parametric so each creative direction gets its own feel
 * while staying on a 4px grid.
 */

export type Density = 'compact' | 'comfortable' | 'spacious';
export type RadiusStyle = 'sharp' | 'soft' | 'round';
export type ShadowStyle = 'none' | 'soft' | 'crisp' | 'hard';
export type MotionStyle = 'none' | 'subtle' | 'snappy' | 'expressive';
export type BorderStyle = 'hairline' | 'bold' | 'none';

export interface Foundations {
  density: Density;
  space: Record<string, number>; // px
  section: { mobile: number; desktop: number }; // vertical section padding px
  container: { max: number; gutterMobile: number; gutterDesktop: number };
  radius: { none: number; sm: number; md: number; lg: number; xl: number; pill: number };
  border: { width: number; style: BorderStyle };
  shadow: { sm: string; md: string; lg: string; style: ShadowStyle };
  breakpoints: Record<'sm' | 'md' | 'lg' | 'xl' | '2xl', number>;
  grid: Array<{ name: string; minWidth: number; columns: number; gutter: number; margin: number }>;
  motion: {
    style: MotionStyle;
    duration: { instant: number; fast: number; base: number; slow: number; emphasized: number };
    easing: { standard: [number, number, number, number]; enter: [number, number, number, number]; exit: [number, number, number, number]; emphasized: [number, number, number, number] };
  };
  touchTarget: number;
}

const SPACE_BASE = [0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128, 160];

export function buildFoundations(opts: {
  density?: Density;
  radius?: RadiusStyle;
  shadow?: ShadowStyle;
  motion?: MotionStyle;
  border?: BorderStyle;
  shadowTint?: string; // rgb triplet like "15, 23, 42"
}): Foundations {
  const density = opts.density ?? 'comfortable';
  const space: Record<string, number> = {};
  SPACE_BASE.forEach((v, i) => {
    space[String(i)] = v;
  });

  const section =
    density === 'compact' ? { mobile: 48, desktop: 72 } : density === 'spacious' ? { mobile: 80, desktop: 144 } : { mobile: 64, desktop: 112 };

  const radiusStyle = opts.radius ?? 'soft';
  const radius =
    radiusStyle === 'sharp'
      ? { none: 0, sm: 2, md: 4, lg: 6, xl: 8, pill: 999 }
      : radiusStyle === 'round'
        ? { none: 0, sm: 8, md: 14, lg: 20, xl: 28, pill: 999 }
        : { none: 0, sm: 6, md: 10, lg: 14, xl: 20, pill: 999 };

  const tint = opts.shadowTint ?? '15, 23, 42';
  const shadowStyle = opts.shadow ?? 'soft';
  const shadow =
    shadowStyle === 'none'
      ? { sm: 'none', md: 'none', lg: 'none' }
      : shadowStyle === 'hard'
        ? { sm: `2px 2px 0 rgb(${tint})`, md: `4px 4px 0 rgb(${tint})`, lg: `8px 8px 0 rgb(${tint})` }
        : shadowStyle === 'crisp'
          ? {
              sm: `0 1px 2px rgba(${tint}, 0.08)`,
              md: `0 1px 2px rgba(${tint}, 0.06), 0 4px 12px rgba(${tint}, 0.08)`,
              lg: `0 2px 4px rgba(${tint}, 0.06), 0 12px 32px rgba(${tint}, 0.12)`,
            }
          : {
              sm: `0 1px 3px rgba(${tint}, 0.06)`,
              md: `0 4px 16px rgba(${tint}, 0.07)`,
              lg: `0 18px 48px rgba(${tint}, 0.12)`,
            };

  const motionStyle = opts.motion ?? 'subtle';
  const scale = motionStyle === 'snappy' ? 0.7 : motionStyle === 'expressive' ? 1.35 : 1;
  const d = (ms: number) => (motionStyle === 'none' ? 0 : Math.round(ms * scale));

  return {
    density,
    space,
    section,
    container: { max: density === 'spacious' ? 1200 : 1160, gutterMobile: 20, gutterDesktop: 32 },
    radius,
    border: { width: opts.border === 'bold' ? 2 : opts.border === 'none' ? 0 : 1, style: opts.border ?? 'hairline' },
    shadow: { ...shadow, style: shadowStyle },
    breakpoints: { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 },
    grid: [
      { name: 'mobile', minWidth: 0, columns: 4, gutter: 16, margin: 20 },
      { name: 'tablet', minWidth: 768, columns: 8, gutter: 24, margin: 32 },
      { name: 'desktop', minWidth: 1024, columns: 12, gutter: 24, margin: 40 },
    ],
    motion: {
      style: motionStyle,
      duration: { instant: d(80), fast: d(140), base: d(220), slow: d(360), emphasized: d(520) },
      easing: {
        standard: [0.2, 0, 0, 1],
        enter: [0.05, 0.7, 0.1, 1],
        exit: [0.3, 0, 0.8, 0.15],
        emphasized: motionStyle === 'snappy' ? [0.34, 1.4, 0.64, 1] : [0.23, 1, 0.32, 1],
      },
    },
    touchTarget: 44,
  };
}

export const cubic = (c: [number, number, number, number]) => `cubic-bezier(${c.join(', ')})`;
