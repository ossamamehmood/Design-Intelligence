import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { PersonalDesignProfile, ProjectInventoryItem } from '../types.js';
import type { KnowledgeStore } from './store.js';

/**
 * Evidence-backed Personal Design Profile & Previous Project Knowledge Library
 * extracted directly from inspected repositories and local workspaces:
 * - ossamamehmood/Minimsam
 * - ossamamehmood/LeadPure (and local LeadPure-AI)
 * - ossamamehmood/NEXORA
 * - ossamamehmood/holoflux-gesture-engine
 * - ossamamehmood/CODSOFT
 * - ossamamehmood/ossamamehmood.github.io
 */
export const PREVIOUS_PROJECT_INVENTORY: ProjectInventoryItem[] = [
  {
    id: 'proj-minimsam',
    name: 'Minimsam',
    repoUrl: 'https://github.com/ossamamehmood/Minimsam',
    techStack: ['Next.js 16.2.9', 'React 19.2.4', 'TypeScript 5', 'Tailwind CSS v4', 'Three.js', 'GSAP 3.15', 'Framer Motion 12', 'Lenis', 'Puppeteer'],
    designSystem: {
      colors: {
        backgroundDark: '#050505',
        brandCyan: '#02FEDC',
        brandViolet: '#5A5CFF',
        brandMagenta: '#F502FD',
        glassSurface: 'rgba(20, 20, 20, 0.4)',
      },
      fonts: ['Space Grotesk (headings)', 'Inter (body)'],
      aesthetics: ['Liquid Glass (SVG #lensFilter)', 'Dark Mode Futuristic', 'Energy Gradient Accents'],
      motionStack: ['GSAP', 'Framer Motion', 'Lenis Smooth Scroll', 'Three.js'],
    },
    reusableComponents: ['AntigravityEngine (Three.js)', 'SmoothScroll (Lenis)', 'Liquid Glass CSS primitives', 'Energy Gradient borders & text'],
    workflows: ['8-Agent Ecosystem Pipeline (.agents/AGENTS.md)', 'Conversion-Engineered Funnel Architecture'],
    skills: ['ui-ux-pro-max', 'spline-3d-integration'],
    technicalStrengths: ['Next.js 16 App Router', 'prefers-reduced-motion compliance', 'GPU-friendly glassmorphism'],
    designStrengths: ['Strong visual identity', 'High-contrast dark canvas', 'Cohesive Space Grotesk + Inter pairing'],
    limitations: ['Heavy 3D/motion stack requires careful performance budgeting on low-end mobile'],
    diApplications: ['Multi-agent orchestration blueprint', 'Liquid Glass SVG filter pattern', 'Agency/SaaS high-conversion landing patterns'],
  },
  {
    id: 'proj-leadpure',
    name: 'LeadPure / LeadPure-AI',
    repoUrl: 'https://github.com/ossamamehmood/LeadPure',
    localPath: path.join(os.homedir(), '.gemini', 'antigravity', 'scratch', 'LeadPure-AI'),
    techStack: ['React 19.3.1', 'TypeScript 5.9.3', 'Vite 8.1', 'Tailwind CSS v4', 'Express 5', 'Motion 12', 'Three.js', 'react-virtuoso', 'xlsx', 'Web Workers'],
    designSystem: {
      colors: {
        darkBg: '#07080F',
        lightBg: '#EDF2F9',
        brandBlue: '#5A5CFF',
        brandCyan: '#02FEDC',
        brandPink: '#F502FD',
        brandTeal: '#10B981',
      },
      fonts: ['Space Grotesk (display)', 'Plus Jakarta Sans (sans)', 'JetBrains Mono (mono)'],
      aesthetics: ['Glossy Dual-Theme (Dark + Light)', 'View Transitions API', 'Data-Heavy Precision'],
      motionStack: ['Motion (cubic-bezier(0.23, 1, 0.32, 1))', 'Three.js BackgroundMotion'],
    },
    reusableComponents: [
      'GlossyCard', 'LiquidSpotlightCard', 'SpatialTiltCard', 'KineticText',
      'MagneticButton', 'MotionPrimitives', 'TraceAddressText', 'ResultsDashboard',
      'MappingSection', 'DataPreviewModal', 'xlsxWorker (Web Worker)',
    ],
    workflows: ['Privacy-first browser-local hygiene', 'Chunked resumable SMTP/DNS checks', 'Deterministic test suites (test-engine, test-determinism, test-acceptance)'],
    skills: ['agents/agents.md', 'agents/architecture.md', 'agents/testing_requirements.md'],
    technicalStrengths: ['Virtualized large-table rendering (react-virtuoso)', 'Off-thread XLSX parsing', 'Strict deterministic verification'],
    designStrengths: ['Calibrated dark/light dual themes', 'Clean data-dense dashboard UX', 'Clear validation & risk-isolation states'],
    limitations: ['Express server + Vite setup requires Node 22+'],
    diApplications: ['Reusable glossy/motion UI primitives', 'Data-heavy table & validation UX patterns', 'Deterministic testing discipline'],
  },
  {
    id: 'proj-nexora',
    name: 'NEXORA',
    repoUrl: 'https://github.com/ossamamehmood/NEXORA',
    techStack: ['Tauri 2', 'Rust 2021', 'React 19', 'TypeScript', 'Tailwind CSS', 'SQLite'],
    designSystem: {
      colors: {
        brandMint: '#02FEDC',
        brandIndigo: '#5A5CFF',
        brandMagenta: '#F502FD',
        darkPrimary: '#08090D',
        darkSecondary: '#11131A',
        darkSurface: '#171A23',
        lightPrimary: '#F4F6FB',
        lightSecondary: '#FFFFFF',
      },
      fonts: ['Inter'],
      aesthetics: ['Precision Desktop Utility', 'Layered Dark/Light Surfaces', 'Safety-First UX'],
      motionStack: ['CSS transitions'],
    },
    reusableComponents: ['Sidebar', 'Header', 'MetricCard', 'Typed Tauri IPC Bridge with Browser Mock Fallback'],
    workflows: ['Preview -> Approval -> Quarantine Staging -> Audit & 14-day Recovery'],
    skills: [],
    technicalStrengths: ['Immutable path safety boundaries', 'Typed IPC with browser fallback for fast UI testing', 'SQLite persistence'],
    designStrengths: ['Clear 4-tier dark surface hierarchy (#08090D -> #11131A -> #171A23 -> #1F2330)', 'Trustworthy system-operation UX'],
    limitations: ['Windows-specific system APIs in Rust core'],
    diApplications: ['Desktop app surface hierarchy', 'Safe preview/approval/rollback UX pattern', 'Browser-fallback IPC architecture'],
  },
  {
    id: 'proj-holoflux',
    name: 'holoflux-gesture-engine',
    repoUrl: 'https://github.com/ossamamehmood/holoflux-gesture-engine',
    techStack: ['Three.js', 'MediaPipe', 'GLSL Shaders', 'Web Audio API', 'HTML/JS'],
    designSystem: {
      colors: {},
      fonts: [],
      aesthetics: ['Interactive 3D', 'Generative Particle Art', 'Multimodal Gesture UI'],
      motionStack: ['Three.js', 'GLSL Shaders', '60fps Particle Physics'],
    },
    reusableComponents: ['55,000+ particle GLSL system', 'MediaPipe hand-tracking loop', 'Procedural audio feedback'],
    workflows: ['Real-time multimodal gesture-to-3D interaction'],
    skills: [],
    technicalStrengths: ['High-density GPU particle rendering in single-file web deliverable'],
    designStrengths: ['Experimental spatial/generative creative coding'],
    limitations: ['Requires camera permission for hand tracking'],
    diApplications: ['3D & Spatial Designer capability', 'Creative coding & GLSL shader reference'],
  },
  {
    id: 'proj-codsoft',
    name: 'CODSOFT',
    repoUrl: 'https://github.com/ossamamehmood/CODSOFT',
    techStack: ['Figma (.fig)', 'UI/UX Design'],
    designSystem: {
      colors: {},
      fonts: [],
      aesthetics: ['UI/UX Internship Deliverables'],
      motionStack: [],
    },
    reusableComponents: ['CodSoft Internship.fig (2.07MB Figma source file in repo)'],
    workflows: ['Structured UI/UX task submissions'],
    skills: [],
    technicalStrengths: [],
    designStrengths: ['Archived .fig source file available for direct inspection'],
    limitations: ['Binary .fig requires Figma import or Figma API to inspect frames'],
    diApplications: ['Early UI/UX evolution benchmark'],
  },
];

export const PERSONAL_DESIGN_PROFILE: PersonalDesignProfile = {
  owner: 'Ossama Mehmood',
  updatedAt: new Date().toISOString(),
  confirmedPreferences: {
    visualLanguage: [
      'Deep dark canvases (#050505, #07080F, #08090D) paired with calibrated light-mode counterparts (#EDF2F9, #F4F6FB) — confirmed across Minimsam, LeadPure-AI, and NEXORA.',
      'Signature tri-stop energy accent spectrum (#02FEDC cyan/mint -> #5A5CFF indigo/violet -> #F502FD magenta) used as project-specific brand signature in Minimsam, LeadPure-AI, and NEXORA (must NOT be forced onto unrelated client brands).',
      'Liquid Glass / translucent layered surfaces with subtle 1px specular borders and soft ambient glow — confirmed in Minimsam and LeadPure-AI.',
    ],
    colorSystems: [
      {
        name: 'Ossama Starter Team Library (Figma)',
        tokens: { ink: '#0E0E2C', surface: '#FAFAFA', iris: '#5D5FEF', fuchsia: '#EF5DA8', sky: '#56CCF2', blue: '#007BE5' },
        context: 'Figma Starter Team Library (fileKey g4oG7218x0sE41QHFmqwyx) — precursor to Minimsam/LeadPure/NEXORA palette',
      },
      {
        name: 'Minimsam / LeadPure / NEXORA Signature Dark',
        tokens: { bg: '#07080F', surface: '#171A23', accentCyan: '#02FEDC', accentIndigo: '#5A5CFF', accentMagenta: '#F502FD', text: '#F8FAFC' },
        context: 'Personal flagship SaaS, agency, and desktop utility products',
      },
      {
        name: 'LeadPure / NEXORA Calibrated Light',
        tokens: { bg: '#EDF2F9', surface: '#FFFFFF', text: '#0F172A', muted: '#525B75', accent: '#5A5CFF' },
        context: 'Data-heavy productivity and desktop utilities requiring high-daylight readability',
      },
    ],
    typography: [
      { role: 'Display / Headings', families: ['Space Grotesk', 'Work Sans', 'Inter'], evidence: 'Minimsam & LeadPure-AI (Space Grotesk); Figma Starter Library (Inter 72/38px Bold, Work Sans 34px Bold)' },
      { role: 'Body / UI', families: ['Plus Jakarta Sans', 'Inter'], evidence: 'LeadPure-AI (Plus Jakarta Sans), Minimsam, NEXORA & Figma Starter Library (Inter 14px/12px/11px)' },
      { role: 'Technical / Data', families: ['JetBrains Mono'], evidence: 'LeadPure-AI index.css' },
    ],
    layoutAndComposition: [
      'Balanced grid centering with strict side margins and generous vertical rhythm.',
      'Layered surface hierarchy (primary canvas -> secondary -> card -> elevated).',
      'Data-dense views use virtualized lists, clear status pills, and progressive disclosure.',
    ],
    uiUxPhilosophy: [
      'Conversion-engineered and psychology-driven UX over pure decoration (Minimsam).',
      'Privacy-first, transparent, and reversible workflows with preview/approval/quarantine (LeadPure, NEXORA).',
      'Truthful live telemetry and clear error/validation feedback states.',
    ],
    motionAndInteraction: [
      'Spring/cubic-bezier(0.23, 1, 0.32, 1) easing for crisp, non-sluggish settles.',
      'GSAP + Motion + Lenis + Three.js for flagship web experiences; restrained CSS transitions for desktop utilities.',
      'Explicit @media (prefers-reduced-motion: reduce) accessibility support.',
    ],
    engineeringStack: [
      'React 19 + TypeScript 5 + Tailwind CSS v4 + Vite / Next.js 16.',
      'Tauri 2 + Rust + SQLite for native Windows desktop apps (NEXORA).',
      'Multi-agent development workflows (.agents/AGENTS.md) and deterministic test suites.',
    ],
  },
  inferredPatterns: [
    'Preference for high-craft custom UI primitives (GlossyCard, SpatialTiltCard, MagneticButton) over generic unstyled templates.',
    'Strong affinity for combining creative 3D/motion polish with practical engineering reliability.',
  ],
  recurringStrengths: [
    'Cohesive design-to-code execution (design tokens in Tailwind v4 match visual intent).',
    'Safety, privacy, and deterministic testing integrated into UX flows.',
    'Full-spectrum capability spanning brand/UI/UX, 3D WebGL, and native desktop.',
  ],
  growthOpportunities: [
    'Expand systematic non-dark/non-neon aesthetic range (e.g., Editorial, Swiss Print, Warm Minimalist) for diverse client brands.',
    'Automate Figma portfolio token/component extraction once FIGMA_ACCESS_TOKEN is connected.',
    'Add automated Playwright + WCAG contrast/visual regression gates to every deliverable.',
  ],
  evolutionNotes: [
    '2021–2023: Portfolio sites, UI/UX internship work (CODSOFT), Java/C++ desktop & web foundations.',
    '2025–2026: Advanced 3D/WebGL creative coding (holoflux-gesture-engine), Next.js 16 + Liquid Glass (Minimsam), Tauri 2 + Rust (NEXORA), and React 19 + deterministic AI/data workflows (LeadPure-AI).',
  ],
};

export function seedPersonalAndProjectKnowledge(config: DIConfig, store: KnowledgeStore): number {
  let count = 0;

  // Store Personal Design Profile JSON in private data dir
  fs.writeFileSync(
    path.join(config.privateDataDir, 'personal-design-profile.json'),
    JSON.stringify(PERSONAL_DESIGN_PROFILE, null, 2),
    'utf8'
  );
  fs.writeFileSync(
    path.join(config.privateDataDir, 'previous-projects-inventory.json'),
    JSON.stringify(PREVIOUS_PROJECT_INVENTORY, null, 2),
    'utf8'
  );

  // Index Personal Design Profile into private knowledge store
  store.upsert({
    id: 'personal-profile-core',
    domain: 'personal',
    category: 'design_profile',
    title: 'Ossama Mehmood — Personal Design Identity & Philosophy',
    summary: 'Confirmed typography, color, layout, UX philosophy, motion, and engineering preferences.',
    content: JSON.stringify(PERSONAL_DESIGN_PROFILE, null, 2),
    tags: ['personal-profile', 'space-grotesk', 'plus-jakarta-sans', 'inter', 'liquid-glass', 'dark-mode', 'conversion-ux'],
    source: { type: 'local_project', ref: 'Minimsam + LeadPure-AI + NEXORA', confidence: 'confirmed' },
  });
  count++;

  // Index each previous project into private knowledge store
  for (const proj of PREVIOUS_PROJECT_INVENTORY) {
    store.upsert({
      id: proj.id,
      domain: 'previous_projects',
      category: 'project_knowledge',
      title: `Previous Project: ${proj.name}`,
      summary: `${proj.techStack.slice(0, 4).join(', ')} — ${proj.designStrengths.join('; ') || proj.diApplications.join('; ')}`,
      content: JSON.stringify(proj, null, 2),
      tags: [
        proj.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        ...proj.techStack.map((t) => t.toLowerCase().split(' ')[0]),
        ...proj.designSystem.aesthetics.map((a) => a.toLowerCase().split(' ')[0]),
      ],
      source: { type: 'github', ref: proj.repoUrl || proj.localPath || proj.name, confidence: 'confirmed' },
    });
    count++;
  }

  return count;
}
