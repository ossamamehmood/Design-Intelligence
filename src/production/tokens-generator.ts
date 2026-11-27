import type { OrchestrationPlan } from '../types.js';

export interface DesignTokenBundle {
  w3cTokens: Record<string, unknown>;
  css: string;
  colorPairs: Array<{ name: string; foreground: string; background: string }>;
}

export function generateDesignTokens(plan: OrchestrationPlan): DesignTokenBundle {
  const style = plan.creativeDirection.recommendedStyle;

  let palette = {
    bgCanvas: '#07080F',
    bgSurface: '#11131A',
    bgElevated: '#171A23',
    textPrimary: '#F8FAFC',
    textMuted: '#9BA3B4',
    accentPrimary: '#5A5CFF',
    accentSecondary: '#02FEDC',
    onAccent: '#FFFFFF',
    borderSubtle: 'rgba(255, 255, 255, 0.10)',
    fontDisplay: '"Space Grotesk", system-ui, sans-serif',
    fontBody: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
    radiusCard: '16px',
  };

  if (style.includes('Editorial')) {
    palette = {
      bgCanvas: '#FAF8F5',
      bgSurface: '#FFFFFF',
      bgElevated: '#F2EFE9',
      textPrimary: '#141413',
      textMuted: '#57534E',
      accentPrimary: '#9A3412',
      accentSecondary: '#B45309',
      onAccent: '#FFFFFF',
      borderSubtle: 'rgba(20, 20, 19, 0.12)',
      fontDisplay: '"Instrument Serif", Georgia, serif',
      fontBody: '"Plus Jakarta Sans", system-ui, sans-serif',
      radiusCard: '8px',
    };
  } else if (style.includes('Neo-Brutalism')) {
    palette = {
      bgCanvas: '#F6F5F0',
      bgSurface: '#FFFFFF',
      bgElevated: '#FEF08A',
      textPrimary: '#0A0A0A',
      textMuted: '#404040',
      accentPrimary: '#1D4ED8',
      accentSecondary: '#DC2626',
      onAccent: '#FFFFFF',
      borderSubtle: '#0A0A0A',
      fontDisplay: '"Space Grotesk", system-ui, sans-serif',
      fontBody: '"Inter", system-ui, sans-serif',
      radiusCard: '4px',
    };
  } else if (style.includes('Swiss Grid')) {
    palette = {
      bgCanvas: '#F8FAFC',
      bgSurface: '#FFFFFF',
      bgElevated: '#EEF2F6',
      textPrimary: '#0F172A',
      textMuted: '#475569',
      accentPrimary: '#4338CA',
      accentSecondary: '#0F766E',
      onAccent: '#FFFFFF',
      borderSubtle: 'rgba(15, 23, 42, 0.12)',
      fontDisplay: '"Inter", system-ui, sans-serif',
      fontBody: '"Inter", system-ui, sans-serif',
      radiusCard: '12px',
    };
  }

  const w3cTokens = {
    $schema: 'https://tr.designtokens.org/format/',
    color: {
      canvas: { $value: palette.bgCanvas, $type: 'color' },
      surface: { $value: palette.bgSurface, $type: 'color' },
      elevated: { $value: palette.bgElevated, $type: 'color' },
      textPrimary: { $value: palette.textPrimary, $type: 'color' },
      textMuted: { $value: palette.textMuted, $type: 'color' },
      accentPrimary: { $value: palette.accentPrimary, $type: 'color' },
      accentSecondary: { $value: palette.accentSecondary, $type: 'color' },
    },
    typography: {
      fontDisplay: { $value: palette.fontDisplay, $type: 'fontFamily' },
      fontBody: { $value: palette.fontBody, $type: 'fontFamily' },
    },
    radius: {
      card: { $value: palette.radiusCard, $type: 'dimension' },
    },
  };

  const css = `:root {
  --di-bg-canvas: ${palette.bgCanvas};
  --di-bg-surface: ${palette.bgSurface};
  --di-bg-elevated: ${palette.bgElevated};
  --di-text-primary: ${palette.textPrimary};
  --di-text-muted: ${palette.textMuted};
  --di-accent-primary: ${palette.accentPrimary};
  --di-accent-secondary: ${palette.accentSecondary};
  --di-on-accent: ${palette.onAccent};
  --di-border-subtle: ${palette.borderSubtle};
  --di-font-display: ${palette.fontDisplay};
  --di-font-body: ${palette.fontBody};
  --di-radius-card: ${palette.radiusCard};
  --di-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
}
`;

  const colorPairs = [
    { name: 'Primary text on canvas', foreground: palette.textPrimary, background: palette.bgCanvas },
    { name: 'Muted text on surface', foreground: palette.textMuted, background: palette.bgSurface },
    { name: 'Button text on primary accent', foreground: palette.onAccent, background: palette.accentPrimary },
  ];

  return { w3cTokens, css, colorPairs };
}
