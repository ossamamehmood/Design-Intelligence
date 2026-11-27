import fs from 'node:fs';
import type { ContrastCheckResult, EvaluationReport } from '../types.js';
import { evaluateContrastPair } from './contrast.js';
import { auditAntiSlop } from './anti-slop.js';

export interface EvaluationInput {
  target: string;
  html?: string;
  css?: string;
  colorPairs?: Array<{ name: string; foreground: string; background: string }>;
}

/**
 * Objective Quality Control & Accessibility Evaluator.
 * Inspects real HTML, CSS, and color token pairs — never auto-approves without checks.
 */
export function evaluateDeliverable(input: EvaluationInput): EvaluationReport {
  const html = input.html ?? (fs.existsSync(input.target) ? fs.readFileSync(input.target, 'utf8') : '');
  const css = input.css ?? '';
  const combined = `${html}\n${css}`;

  const visualFindings: string[] = [];
  const uxFindings: string[] = [];
  const a11yFindings: string[] = [];
  const techFindings: string[] = [];
  const motionFindings: string[] = [];
  const recommendations: string[] = [];

  // 1. Accessibility & WCAG Contrast
  const contrastChecks: ContrastCheckResult[] = (input.colorPairs ?? []).map((p) =>
    evaluateContrastPair(p.name, p.foreground, p.background)
  );
  let a11yScore = 100;
  for (const c of contrastChecks) {
    if (!c.passesAA) {
      a11yScore -= 15;
      a11yFindings.push(`FAIL WCAG AA: ${c.name} (${c.foreground} on ${c.background}) ratio ${c.ratio}:1 < 4.5:1`);
      recommendations.push(`Increase contrast for "${c.name}" to at least 4.5:1.`);
    } else {
      a11yFindings.push(`PASS WCAG AA: ${c.name} ratio ${c.ratio}:1`);
    }
  }

  if (html) {
    if (!/<main[\s>]/i.test(html)) {
      a11yScore -= 10;
      a11yFindings.push('Missing <main> landmark element.');
      recommendations.push('Wrap primary page content in a semantic <main> landmark.');
    }
    const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
    if (h1Count !== 1) {
      a11yScore -= 10;
      a11yFindings.push(`Expected exactly 1 <h1> heading, found ${h1Count}.`);
      recommendations.push('Ensure a single <h1> defines the primary page topic.');
    }
    if (!/:focus-visible|focus-visible:/i.test(combined)) {
      a11yScore -= 10;
      a11yFindings.push('No :focus-visible keyboard focus indicator detected.');
      recommendations.push('Add explicit :focus-visible outline styles for keyboard navigation.');
    }
  }

  // 2. Motion & Reduced Motion
  let motionScore = 100;
  if (/animation|transition|@keyframes/i.test(combined)) {
    if (!/prefers-reduced-motion/i.test(combined)) {
      motionScore -= 30;
      motionFindings.push('Animations/transitions found without @media (prefers-reduced-motion: reduce) guard.');
      recommendations.push('Add @media (prefers-reduced-motion: reduce) to respect user motion preferences.');
    } else {
      motionFindings.push('PASS: prefers-reduced-motion media query present.');
    }
    if (/transition:\s*all\b/i.test(combined)) {
      motionScore -= 10;
      motionFindings.push('Avoid "transition: all"; animate explicit compositor properties (transform, opacity).');
    }
  } else {
    motionFindings.push('No CSS motion rules detected (static layout).');
  }

  // 3. Technical & Responsiveness
  let techScore = 100;
  if (html) {
    if (!/name=["']viewport["']/i.test(html)) {
      techScore -= 20;
      techFindings.push('Missing <meta name="viewport"> tag for responsive scaling.');
      recommendations.push('Add <meta name="viewport" content="width=device-width, initial-scale=1.0">.');
    } else {
      techFindings.push('PASS: Responsive viewport meta tag present.');
    }
    if (!/<!doctype html>/i.test(html)) {
      techScore -= 10;
      techFindings.push('Missing <!DOCTYPE html> declaration.');
    }
    if (!/<html[^>]*lang=/i.test(html)) {
      techScore -= 10;
      techFindings.push('Missing lang attribute on <html>.');
    }
  }

  // 4. Visual, UX/HCI & Anti-AI-Slop
  let visualScore = 95;
  let uxScore = 95;
  const slop = auditAntiSlop(html);
  if (!slop.clean) {
    uxScore -= slop.penaltyPoints;
    for (const f of slop.findings) {
      uxFindings.push(`FAIL Anti-Slop: ${f}`);
      recommendations.push(`Replace generic AI-slop copy: ${f}`);
    }
  } else {
    uxFindings.push('PASS: Zero AI-slop clichés or placeholder text detected.');
  }
  if (html && !/clamp\(|@media|grid-template|flex/i.test(combined)) {
    visualScore -= 15;
    visualFindings.push('No responsive grid/flex or fluid typography rules detected.');
  } else {
    visualFindings.push('PASS: Structured layout system (Grid/Flex/Fluid rules) detected.');
  }
  if (html && /<button|<a\s/i.test(html)) {
    uxFindings.push('PASS: Interactive controls present.');
  } else if (html) {
    uxScore -= 15;
    uxFindings.push('No interactive calls-to-action (<button> or <a>) detected.');
  }

  a11yScore = Math.max(0, a11yScore);
  motionScore = Math.max(0, motionScore);
  techScore = Math.max(0, techScore);
  visualScore = Math.max(0, visualScore);
  uxScore = Math.max(0, uxScore);

  const overallScore = Math.round((visualScore + uxScore + a11yScore + techScore + motionScore) / 5);
  const passed = overallScore >= 80 && contrastChecks.every((c) => c.passesAA);

  return {
    target: input.target,
    timestamp: new Date().toISOString(),
    passed,
    overallScore,
    categories: {
      visual: { score: visualScore, findings: visualFindings },
      uxAndHci: { score: uxScore, findings: uxFindings },
      accessibility: { score: a11yScore, contrastChecks, findings: a11yFindings },
      technical: { score: techScore, findings: techFindings },
      motion: { score: motionScore, findings: motionFindings },
    },
    recommendations,
  };
}
