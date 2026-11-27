import crypto from 'node:crypto';
import type { KnowledgeStore } from '../knowledge/store.js';
import { searchKnowledge } from '../knowledge/search.js';
import type { SkillDiscoveryEngine } from '../ingestion/skill-discovery.js';
import type { OrchestrationPlan, SpecialistAgent, TaskBrief } from '../types.js';
import { SPECIALIST_AGENTS, getSpecialistById } from '../agents/registry.js';

function selectSpecialistsForBrief(brief: TaskBrief): SpecialistAgent[] {
  const text = `${brief.title} ${brief.description} ${brief.platform ?? ''} ${(brief.deliverables ?? []).join(' ')}`.toLowerCase();
  const ids = new Set<string>(['research-knowledge-specialist', 'accessibility-specialist', 'visual-evaluation-specialist']);

  if (/brand|logo|identity|poster|graphic|print|editorial|typography/.test(text) || brief.platform === 'brand') {
    ids.add('creative-director');
    ids.add('brand-identity-designer');
    ids.add('graphic-designer');
    ids.add('typography-specialist');
  }
  if (/dashboard|saas|app|product|table|form|ux|hci|workflow/.test(text) || brief.platform === 'desktop' || brief.platform === 'mobile') {
    ids.add('product-designer');
    ids.add('ux-designer');
    ids.add('hci-specialist');
    ids.add('ui-designer');
    ids.add('design-system-architect');
    ids.add('frontend-engineer');
    ids.add('design-qa-specialist');
  }
  if (/web|landing|site|marketing|portfolio|ecommerce/.test(text) || brief.platform === 'web') {
    ids.add('creative-director');
    ids.add('web-designer');
    ids.add('ui-designer');
    ids.add('frontend-engineer');
    ids.add('design-qa-specialist');
  }
  if (/motion|anim|gsap|scroll|3d|three|webgl|shader|interactive/.test(text) || brief.platform === 'motion' || brief.platform === '3d') {
    ids.add('motion-designer');
    ids.add('animation-specialist');
    ids.add('creative-developer');
    if (/3d|three|webgl|shader|spatial/.test(text) || brief.platform === '3d') {
      ids.add('3d-spatial-designer');
    }
  }

  // Fallback baseline if brief is very general
  if (ids.size <= 3) {
    ids.add('creative-director');
    ids.add('ui-designer');
    ids.add('ux-designer');
    ids.add('frontend-engineer');
  }

  return Array.from(ids)
    .map((id) => getSpecialistById(id))
    .filter((a): a is SpecialistAgent => Boolean(a));
}

function chooseCreativeDirection(brief: TaskBrief): OrchestrationPlan['creativeDirection'] {
  const text = `${brief.title} ${brief.description} ${brief.brandTone ?? ''}`.toLowerCase();

  if (/editorial|magazine|luxury|journal|publishing/.test(text)) {
    return {
      recommendedStyle: 'Editorial Modernism',
      rationale: 'Long-form credibility and strong typographic hierarchy fit editorial/publishing contexts.',
      colorStrategy: 'Warm paper light canvas (#FAF8F5) with deep ink (#141413) and restrained terracotta/ochre accent.',
      typographyStrategy: 'Expressive serif or geometric display paired with clean sans-serif body at 65ch measure.',
      motionStrategy: 'Subtle reveal transitions (300ms ease-out) with zero distracting continuous loops.',
      hciConsiderations: ['Clear reading hierarchy', 'High contrast >= 7:1 for body prose', 'Minimal cognitive clutter'],
    };
  }

  if (/brutal|indie|zine|experimental|bold/.test(text)) {
    return {
      recommendedStyle: 'Neo-Brutalism',
      rationale: 'High-character raw geometry and bold contrast suit creative/indie positioning.',
      colorStrategy: 'High-contrast off-white (#F6F5F0) or stark black with single saturated primary accent and crisp 2px borders.',
      typographyStrategy: 'Heavy grotesk display headings with monospace metadata.',
      motionStrategy: 'Snappy 150ms spring/stepped micro-interactions.',
      hciConsiderations: ['Maintain WCAG AA >= 4.5:1 contrast despite bold fills', 'Clear focus rings'],
    };
  }

  if (/fintech|health|medical|enterprise|b2b|clean|minimal|light/.test(text)) {
    return {
      recommendedStyle: 'Swiss Grid + Calibrated Light Precision',
      rationale: 'Trust, scannability, and zero visual fatigue are paramount for enterprise/fintech/health workflows.',
      colorStrategy: 'Clean neutral light canvas (#F8FAFC / #FFFFFF) with deep slate text (#0F172A) and disciplined indigo/teal semantic accents.',
      typographyStrategy: 'Inter / Plus Jakarta Sans with tabular-nums for all metrics and tables.',
      motionStrategy: 'Purposeful 180–240ms cubic-bezier(0.23, 1, 0.32, 1) state transitions.',
      hciConsiderations: ['Fitts\'s Law >= 44px touch targets', 'Error prevention & clear validation states', 'Keyboard-first navigation'],
    };
  }

  // Default for AI/SaaS/creative tech platforms (informed by personal portfolio without forcing neon blindly)
  return {
    recommendedStyle: 'Layered Dark Precision & Translucent Glass',
    rationale: 'Matches technical/AI product context with clear 4-tier surface depth and high-contrast focal hierarchy.',
    colorStrategy: 'Deep neutral dark canvas (#07080F) with layered surfaces (#11131A, #171A23), crisp #F8FAFC text, and a focused primary accent.',
    typographyStrategy: 'Space Grotesk for display headings (-0.02em tracking), Plus Jakarta Sans / Inter for UI body, JetBrains Mono for telemetry.',
    motionStrategy: 'GPU-composited transforms with cubic-bezier(0.23, 1, 0.32, 1) and @media (prefers-reduced-motion: reduce).',
    hciConsiderations: ['Progressive disclosure (Hick\'s Law)', 'Visible system status', 'WCAG AA >= 4.5:1 text contrast'],
  };
}

export class DIOrchestrator {
  private store: KnowledgeStore;
  private skillEngine: SkillDiscoveryEngine;

  constructor(store: KnowledgeStore, skillEngine: SkillDiscoveryEngine) {
    this.store = store;
    this.skillEngine = skillEngine;
  }

  plan(brief: TaskBrief): OrchestrationPlan {
    const query = `${brief.title} ${brief.description} ${brief.platform ?? ''} ${brief.brandTone ?? ''}`;
    const retrievedKnowledge = searchKnowledge(this.store, query, { limit: 8, excludeClient: true });
    const matchedSkills = this.skillEngine.findRelevantSkills(query, 8);
    const selectedSpecialists = selectSpecialistsForBrief(brief);
    const creativeDirection = chooseCreativeDirection(brief);

    const appliedSkillRules: Array<{ skill: string; rules: string[] }> = [];
    for (const s of matchedSkills.filter((sk) => sk.securityStatus === 'clean').slice(0, 4)) {
      const entry = this.store.getById(`skill-${s.name}`);
      if (!entry) continue;
      const rules = entry.content
        .split(/\r?\n/)
        .filter((l) => l.startsWith('- '))
        .map((l) => l.slice(2).trim())
        .slice(0, 4);
      if (rules.length > 0) {
        appliedSkillRules.push({ skill: s.name, rules });
      }
    }

    return {
      taskId: `di-${crypto.randomBytes(4).toString('hex')}`,
      brief,
      selectedSpecialists,
      matchedSkills,
      appliedSkillRules,
      retrievedKnowledge,
      creativeDirection,
      steps: [
        '1. Understand problem, audience, and constraints',
        '2. Synthesize retrieved personal, project, and global HCI/design knowledge',
        '3. Generate W3C design tokens & accessible palette',
        '4. Produce brand/UI/web deliverable with responsive grid & reduced-motion support',
        '5. Run automated WCAG contrast, accessibility, technical, and visual evaluation',
        '6. Record validated learnings into persistent KnowledgeStore',
      ],
      successCriteria: [
        'All primary text/background pairs pass WCAG 2.2 AA (>= 4.5:1)',
        'Semantic HTML landmarks and keyboard focus-visible states present',
        'prefers-reduced-motion media query enforced',
        'Evaluation overallScore >= 80/100',
      ],
    };
  }
}

export function listAllSpecialists(): SpecialistAgent[] {
  return SPECIALIST_AGENTS;
}
