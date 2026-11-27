import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { OrchestrationPlan } from '../types.js';
import { generateDesignTokens } from './tokens-generator.js';
import { generateBrandMarkSvg } from './svg-generator.js';
import { produceDeliverable, type ProducedDeliverable } from './scaffold-generator.js';

export type WorkflowKind =
  | 'brand-identity'
  | 'saas-product'
  | 'responsive-web'
  | 'design-system'
  | 'ux-research'
  | 'social-campaign'
  | 'motion-interactive'
  | 'frontend-components'
  | 'accessibility-audit'
  | 'client-deliverable';

export interface WorkflowOutput extends ProducedDeliverable {
  workflow: WorkflowKind;
  extraFiles: string[];
}

function makeSocialCardSvg(title: string, subtitle: string, w: number, h: number, bg: string, fg: string, accent: string): string {
  const esc = (s: string) => s.replace(/[<>&"']/g, '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}">
  <rect width="${w}" height="${h}" fill="${bg}" />
  <circle cx="${Math.round(w * 0.85)}" cy="${Math.round(h * 0.2)}" r="${Math.round(Math.min(w, h) * 0.18)}" fill="${accent}" opacity="0.22" />
  <rect x="64" y="64" width="56" height="6" rx="3" fill="${accent}" />
  <text x="64" y="${Math.round(h * 0.48)}" fill="${fg}" font-family="system-ui, sans-serif" font-size="${Math.round(w * 0.048)}" font-weight="700">${esc(title)}</text>
  <text x="64" y="${Math.round(h * 0.58)}" fill="${fg}" opacity="0.78" font-family="system-ui, sans-serif" font-size="${Math.round(w * 0.024)}">${esc(subtitle.slice(0, 72))}</text>
</svg>
`;
}

/**
 * Multi-Discipline Production Engine:
 * Executes real workflows across Brand, SaaS, Web, Design Systems, UX Research,
 * Social Campaigns, Motion, Components, Accessibility, and Client Deliverables.
 */
export function executeWorkflow(config: DIConfig, plan: OrchestrationPlan, workflow: WorkflowKind): WorkflowOutput {
  const base = produceDeliverable(config, plan);
  const extraFiles: string[] = [];
  const tokens = generateDesignTokens(plan);
  const colors = tokens.w3cTokens.color as Record<string, { $value: string }>;
  const bg = colors.canvas.$value;
  const fg = colors.textPrimary.$value;
  const accent = colors.accentPrimary.$value;
  const accent2 = colors.accentSecondary.$value;

  if (workflow === 'brand-identity' || workflow === 'social-campaign' || workflow === 'client-deliverable') {
    const sqPath = path.join(base.outputDir, 'social-1080x1080.svg');
    const ogPath = path.join(base.outputDir, 'social-1200x630.svg');
    const storyPath = path.join(base.outputDir, 'social-1080x1920.svg');
    fs.writeFileSync(sqPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1080, 1080, bg, fg, accent), 'utf8');
    fs.writeFileSync(ogPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1200, 630, bg, fg, accent2), 'utf8');
    fs.writeFileSync(storyPath, makeSocialCardSvg(plan.brief.title, plan.brief.description, 1080, 1920, bg, fg, accent), 'utf8');
    extraFiles.push(sqPath, ogPath, storyPath);
  }

  if (workflow === 'saas-product' || workflow === 'design-system' || workflow === 'frontend-components') {
    const componentsPath = path.join(base.outputDir, 'components.tsx');
    const tsx = `import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'ghost';
}

export function DIButton({ variant = 'primary', children, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      style={{
        minHeight: 44,
        padding: '0 20px',
        borderRadius: 999,
        fontWeight: 600,
        cursor: 'pointer',
        background: variant === 'primary' ? 'var(--di-accent-primary)' : 'transparent',
        color: variant === 'primary' ? 'var(--di-on-accent)' : 'var(--di-text-primary)',
        border: variant === 'ghost' ? '1px solid var(--di-border-subtle)' : 'none',
      }}
    >
      {children}
    </button>
  );
}
`;
    fs.writeFileSync(componentsPath, tsx, 'utf8');
    extraFiles.push(componentsPath);
  }

  if (workflow === 'ux-research') {
    const uxPath = path.join(base.outputDir, 'ux-research-audit.json');
    const uxReport = {
      title: plan.brief.title,
      methodology: ['Nielsen 10 Heuristics', 'Norman Affordance/Feedback Audit', 'Fitts & Hick Cognitive Load Check'],
      hciConsiderations: plan.creativeDirection.hciConsiderations,
      appliedSkillRules: plan.appliedSkillRules,
      evidenceNote: 'No user quotes or test metrics fabricated; heuristics derived from brief and DI Brain.',
    };
    fs.writeFileSync(uxPath, JSON.stringify(uxReport, null, 2), 'utf8');
    extraFiles.push(uxPath);
  }

  if (workflow === 'motion-interactive') {
    const motionPath = path.join(base.outputDir, 'motion-choreography.css');
    const motionCss = `@keyframes di-stagger-enter {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
}
.card {
  animation: di-stagger-enter 320ms var(--di-ease-out) both;
}
@media (prefers-reduced-motion: reduce) {
  .card { animation: none; }
}
`;
    fs.writeFileSync(motionPath, motionCss, 'utf8');
    extraFiles.push(motionPath);
  }

  // Ensure brand mark is always fresh
  fs.writeFileSync(base.svgPath, generateBrandMarkSvg(plan.brief.title, accent, accent2), 'utf8');

  return { ...base, workflow, extraFiles };
}
