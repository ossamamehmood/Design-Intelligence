/**
 * Multi-platform design token export.
 * One DesignSystemBundle -> W3C DTCG (2025.10 format) JSON, CSS, SCSS, Tailwind v4/v3,
 * SwiftUI, Android XML (light + night), Jetpack Compose, and a flat JSON map.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseColor } from '../color/oklch.js';
import type { SemanticTheme } from '../color/palette.js';
import { systemVariablesCss, type DesignSystemBundle } from '../system.js';

const ROLE_KEYS: Array<keyof Omit<SemanticTheme, 'mode'>> = [
  'canvas', 'surface', 'surfaceElevated', 'surfaceSunken', 'borderSubtle', 'borderStrong', 'textPrimary', 'textSecondary',
  'textMuted', 'textInverse', 'accent', 'accentHover', 'accentSubtle', 'onAccent', 'accentText', 'secondary', 'onSecondary',
  'focusRing', 'success', 'successSubtle', 'warning', 'warningSubtle', 'danger', 'dangerSubtle', 'info', 'infoSubtle',
];

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const snake = (s: string) => kebab(s).replace(/-/g, '_');
const pascal = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function dtcgColor(hex: string) {
  const c = parseColor(hex);
  return { colorSpace: 'srgb', components: [r3(c.r), r3(c.g), r3(c.b)], alpha: 1, hex: hex.toLowerCase() };
}

export function buildDtcgTokens(b: DesignSystemBundle, mode?: 'light' | 'dark'): Record<string, unknown> {
  const scales: Record<string, unknown> = {};
  for (const [scaleName, scale] of Object.entries(b.colors.scales)) {
    const group: Record<string, unknown> = { $type: 'color' };
    for (const [step, hex] of Object.entries(scale)) group[step] = { $value: dtcgColor(hex) };
    scales[scaleName] = group;
  }
  const themeFor = (t: SemanticTheme) => {
    const group: Record<string, unknown> = { $type: 'color' };
    for (const k of ROLE_KEYS) group[kebab(k)] = { $value: dtcgColor(t[k] as string) };
    return group;
  };
  const ts = b.type;
  const f = b.foundations;
  const typography: Record<string, unknown> = {};
  for (const s of ts.steps) {
    typography[s.name] = {
      $type: 'typography',
      $value: {
        fontFamily: s.name.match(/^(2xl|3xl|4xl|5xl|6xl)$/) ? '{font.family.display}' : '{font.family.body}',
        fontSize: { value: s.maxPx, unit: 'px' },
        fontWeight: s.weight,
        // DTCG dimensions allow px/rem only: convert the em tracking at the step's max size.
        letterSpacing: { value: Math.round((parseFloat(s.letterSpacing) || 0) * s.maxPx * 100) / 100, unit: 'px' },
        lineHeight: s.lineHeight,
      },
      $extensions: { 'ai.designintelligence': { fluid: s.css, minPx: s.minPx } },
    };
  }
  const space: Record<string, unknown> = { $type: 'dimension' };
  for (const [k, v] of Object.entries(f.space)) space[k] = { $value: { value: v, unit: 'px' } };
  const radius: Record<string, unknown> = { $type: 'dimension' };
  for (const [k, v] of Object.entries(f.radius)) radius[k] = { $value: { value: v, unit: 'px' } };

  const doc: Record<string, unknown> = {
    $description: `${b.name} design tokens — DESIGN INTELLIGENCE concept ${b.concept.id} (${b.concept.title}). Format: W3C Design Tokens Community Group 2025.10.`,
    color: {
      ...scales,
      ...(mode ? { semantic: themeFor(b.colors.themes[mode]) } : { light: themeFor(b.colors.themes.light), dark: themeFor(b.colors.themes.dark) }),
    },
    font: {
      family: {
        $type: 'fontFamily',
        display: { $value: [ts.pairing.display.family, ...ts.pairing.display.fallback.split(',').map((s) => s.trim().replace(/"/g, ''))] },
        body: { $value: [ts.pairing.body.family, ...ts.pairing.body.fallback.split(',').map((s) => s.trim().replace(/"/g, ''))] },
        mono: { $value: [ts.pairing.mono.family, ...ts.pairing.mono.fallback.split(',').map((s) => s.trim().replace(/"/g, ''))] },
      },
      weight: { $type: 'fontWeight', regular: { $value: 400 }, medium: { $value: 500 }, heading: { $value: ts.pairing.headingWeight } },
    },
    typography,
    space,
    radius,
    duration: {
      $type: 'duration',
      fast: { $value: { value: f.motion.duration.fast, unit: 'ms' } },
      base: { $value: { value: f.motion.duration.base, unit: 'ms' } },
      slow: { $value: { value: f.motion.duration.slow, unit: 'ms' } },
    },
    easing: {
      $type: 'cubicBezier',
      standard: { $value: f.motion.easing.standard },
      enter: { $value: f.motion.easing.enter },
      exit: { $value: f.motion.easing.exit },
      emphasized: { $value: f.motion.easing.emphasized },
    },
  };
  return doc;
}

function flatMap(b: DesignSystemBundle): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [scaleName, scale] of Object.entries(b.colors.scales)) for (const [step, hex] of Object.entries(scale)) out[`color.${scaleName}.${step}`] = hex;
  for (const mode of ['light', 'dark'] as const) for (const k of ROLE_KEYS) out[`color.${mode}.${kebab(k)}`] = b.colors.themes[mode][k] as string;
  for (const s of b.type.steps) out[`font.size.${s.name}`] = `${s.maxPx}px`;
  out['font.family.display'] = b.type.pairing.display.family;
  out['font.family.body'] = b.type.pairing.body.family;
  out['font.family.mono'] = b.type.pairing.mono.family;
  for (const [k, v] of Object.entries(b.foundations.radius)) out[`radius.${k}`] = `${v}px`;
  for (const [k, v] of Object.entries(b.foundations.space)) out[`space.${k}`] = `${v}px`;
  return out;
}

export function scssTokens(b: DesignSystemBundle): string {
  const lines = [`// ${b.name} — generated by DESIGN INTELLIGENCE`];
  for (const [k, v] of Object.entries(flatMap(b))) lines.push(`$${k.replace(/\./g, '-')}: ${/^\d/.test(v) || v.startsWith('#') ? v : `"${v}"`};`);
  lines.push('', '$di-themes: (');
  for (const mode of ['light', 'dark'] as const) {
    lines.push(`  ${mode}: (`);
    for (const k of ROLE_KEYS) lines.push(`    ${kebab(k)}: ${b.colors.themes[mode][k]},`);
    lines.push('  ),');
  }
  lines.push(');');
  return lines.join('\n') + '\n';
}

export function tailwindV4Theme(b: DesignSystemBundle): string {
  const t = b.theme;
  const lines = [`/* ${b.name} — Tailwind CSS v4 theme (import after "tailwindcss") */`, '@theme {'];
  for (const [scaleName, scale] of Object.entries(b.colors.scales)) for (const [step, hex] of Object.entries(scale)) lines.push(`  --color-${scaleName}-${step}: ${hex};`);
  for (const k of ROLE_KEYS) lines.push(`  --color-${kebab(k)}: ${t[k]};`);
  lines.push(`  --font-display: ${b.type.stacks.display};`, `  --font-sans: ${b.type.stacks.body};`, `  --font-mono: ${b.type.stacks.mono};`);
  for (const s of b.type.steps) lines.push(`  --text-${s.name}: ${s.css};`, `  --text-${s.name}--line-height: ${s.lineHeight};`);
  for (const [k, v] of Object.entries(b.foundations.radius)) if (k !== 'none') lines.push(`  --radius-${k}: ${v}px;`);
  lines.push('}');
  const other = b.mode === 'light' ? 'dark' : 'light';
  lines.push('', `[data-theme="${other}"] {`);
  for (const k of ROLE_KEYS) lines.push(`  --color-${kebab(k)}: ${b.colors.themes[other][k]};`);
  lines.push('}');
  return lines.join('\n') + '\n';
}

export function tailwindV3Config(b: DesignSystemBundle): string {
  const colors: Record<string, unknown> = {};
  for (const [scaleName, scale] of Object.entries(b.colors.scales)) colors[scaleName] = scale;
  for (const k of ROLE_KEYS) colors[kebab(k)] = `var(--color-${kebab(k)})`;
  const fontSize: Record<string, [string, { lineHeight: string; letterSpacing: string }]> = {};
  for (const s of b.type.steps) fontSize[s.name] = [s.css, { lineHeight: String(s.lineHeight), letterSpacing: s.letterSpacing === '0' ? '0em' : s.letterSpacing }];
  const config = {
    theme: {
      extend: {
        colors,
        fontFamily: {
          display: [b.type.pairing.display.family, 'sans-serif'],
          sans: [b.type.pairing.body.family, 'sans-serif'],
          mono: [b.type.pairing.mono.family, 'monospace'],
        },
        fontSize,
        borderRadius: Object.fromEntries(Object.entries(b.foundations.radius).map(([k, v]) => [k, `${v}px`])),
      },
    },
  };
  return `/** ${b.name} — Tailwind CSS v3 config generated by DESIGN INTELLIGENCE. Pair with tokens.css for the CSS variables. */\n/** @type {import('tailwindcss').Config} */\nmodule.exports = ${JSON.stringify(config, null, 2)};\n`;
}

export function swiftTokens(b: DesignSystemBundle): string {
  const comp = (hex: string) => {
    const c = parseColor(hex);
    return `red: ${r3(c.r)}, green: ${r3(c.g)}, blue: ${r3(c.b)}`;
  };
  const lines = [
    `// ${b.name} — SwiftUI design tokens generated by DESIGN INTELLIGENCE`,
    'import SwiftUI',
    '#if canImport(UIKit)',
    'import UIKit',
    '#endif',
    '',
    'public enum DIColor {',
  ];
  for (const k of ROLE_KEYS) {
    const l = b.colors.themes.light[k] as string;
    const d = b.colors.themes.dark[k] as string;
    lines.push(
      `  public static let ${k} = Color(dynamicLight: Color(${comp(l)}), dark: Color(${comp(d)}))`
    );
  }
  lines.push('}', '');
  lines.push('public enum DIFont {');
  for (const s of b.type.steps) lines.push(`  public static let size${pascal(s.name.replace(/^(\d)/, 'x$1'))}: CGFloat = ${s.maxPx}`);
  lines.push(`  public static let display = "${b.type.pairing.display.family}"`, `  public static let body = "${b.type.pairing.body.family}"`, '}', '');
  lines.push('public enum DIRadius {');
  for (const [k, v] of Object.entries(b.foundations.radius)) lines.push(`  public static let ${k}: CGFloat = ${v}`);
  lines.push('}', '');
  lines.push(
    'extension Color {',
    '  init(dynamicLight light: Color, dark: Color) {',
    '    #if canImport(UIKit)',
    '    self = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(dark) : UIColor(light) })',
    '    #else',
    '    self = light',
    '    #endif',
    '  }',
    '}'
  );
  return lines.join('\n') + '\n';
}

export function androidColorsXml(b: DesignSystemBundle, mode: 'light' | 'dark'): string {
  const lines = ['<?xml version="1.0" encoding="utf-8"?>', `<!-- ${b.name} (${mode}) — generated by DESIGN INTELLIGENCE -->`, '<resources>'];
  for (const k of ROLE_KEYS) lines.push(`    <color name="di_${snake(k)}">${(b.colors.themes[mode][k] as string).toUpperCase()}</color>`);
  if (mode === 'light') for (const [step, hex] of Object.entries(b.colors.scales.brand)) lines.push(`    <color name="di_brand_${step}">${hex}</color>`);
  lines.push('</resources>');
  return lines.join('\n') + '\n';
}

export function androidDimensXml(b: DesignSystemBundle): string {
  const lines = ['<?xml version="1.0" encoding="utf-8"?>', '<resources>'];
  for (const s of b.type.steps) lines.push(`    <dimen name="di_text_${s.name.replace(/^(\d)/, 'x$1')}">${Math.round(s.maxPx)}sp</dimen>`);
  for (const [k, v] of Object.entries(b.foundations.space)) lines.push(`    <dimen name="di_space_${k}">${v}dp</dimen>`);
  for (const [k, v] of Object.entries(b.foundations.radius)) lines.push(`    <dimen name="di_radius_${k}">${Math.min(v, 999)}dp</dimen>`);
  lines.push('</resources>');
  return lines.join('\n') + '\n';
}

export function composeTheme(b: DesignSystemBundle): string {
  const hexArgb = (hex: string) => `0xFF${hex.replace('#', '').toUpperCase()}`;
  const L = b.colors.themes.light;
  const D = b.colors.themes.dark;
  const scheme = (t: SemanticTheme, fn: string) => `val DI${pascal(t.mode)}Colors = ${fn}(
    primary = Color(${hexArgb(t.accent)}),
    onPrimary = Color(${hexArgb(t.onAccent)}),
    secondary = Color(${hexArgb(t.secondary)}),
    onSecondary = Color(${hexArgb(t.onSecondary)}),
    background = Color(${hexArgb(t.canvas)}),
    onBackground = Color(${hexArgb(t.textPrimary)}),
    surface = Color(${hexArgb(t.surface)}),
    onSurface = Color(${hexArgb(t.textPrimary)}),
    onSurfaceVariant = Color(${hexArgb(t.textSecondary)}),
    outline = Color(${hexArgb(t.borderStrong)}),
    outlineVariant = Color(${hexArgb(t.borderSubtle)}),
    error = Color(${hexArgb(t.danger)}),
)`;
  return `// ${b.name} — Jetpack Compose Material 3 color schemes generated by DESIGN INTELLIGENCE
package design.intelligence.tokens

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.ui.graphics.Color

${scheme(L, 'lightColorScheme')}

${scheme(D, 'darkColorScheme')}
`;
}

export interface TokenPackage {
  dir: string;
  files: string[];
}

export function writeTokenPackage(b: DesignSystemBundle, outDir: string): TokenPackage {
  const dir = path.join(outDir, 'tokens');
  fs.mkdirSync(path.join(dir, 'android', 'values'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'android', 'values-night'), { recursive: true });
  const files: Array<[string, string]> = [
    ['tokens.json', JSON.stringify(buildDtcgTokens(b), null, 2)],
    ['tokens.light.json', JSON.stringify(buildDtcgTokens(b, 'light'), null, 2)],
    ['tokens.dark.json', JSON.stringify(buildDtcgTokens(b, 'dark'), null, 2)],
    ['tokens.flat.json', JSON.stringify(flatMap(b), null, 2)],
    ['tokens.css', systemVariablesCss(b)],
    ['_tokens.scss', scssTokens(b)],
    ['tailwind.theme.css', tailwindV4Theme(b)],
    ['tailwind.config.js', tailwindV3Config(b)],
    ['DITokens.swift', swiftTokens(b)],
    [path.join('android', 'values', 'di_colors.xml'), androidColorsXml(b, 'light')],
    [path.join('android', 'values-night', 'di_colors.xml'), androidColorsXml(b, 'dark')],
    [path.join('android', 'values', 'di_dimens.xml'), androidDimensXml(b)],
    ['DITheme.kt', composeTheme(b)],
  ];
  const written: string[] = [];
  for (const [rel, content] of files) {
    const p = path.join(dir, rel);
    fs.writeFileSync(p, content, 'utf8');
    written.push(p);
  }
  return { dir, files: written };
}
