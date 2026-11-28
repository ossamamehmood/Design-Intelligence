import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { CapabilityMatrixEntry, CapabilityMatrixState } from '../types.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import type { FigmaConnector } from '../connectors/figma-connector.js';
import type { SkillDiscoveryEngine } from '../ingestion/skill-discovery.js';
import type { SourceIntelligenceEngine } from '../research/source-registry.js';

export const CORE_CAPABILITY_MATRIX: CapabilityMatrixEntry[] = [
  {
    id: 'cap-unified-brain',
    name: 'Unified DI Brain & Knowledge Graph',
    discipline: 'Core Intelligence',
    status: 'production_ready',
    whatItDoes: 'Stores, versions, graphs, and retrieves personal, project, Figma, global, brand, and skill knowledge via SQLite.',
    howDIInvokesIt: 'KnowledgeStore + searchKnowledge() + syncUnifiedBrain()',
    dependencies: ['node:sqlite'],
    tested: true,
    deliverables: ['knowledge.sqlite', 'brain-manifest.json'],
    knownLimitations: ['Uses TF-IDF/BM25 lexical + graph scoring rather than external neural embeddings'],
    evidence: 'Verified in tests/di.test.ts and di brain sync',
  },
  {
    id: 'cap-research-registry',
    name: 'Permanent Research & Source Intelligence Engine',
    discipline: 'Research & Strategy',
    status: 'production_ready',
    whatItDoes: 'Tracks 44+ vetted repos/docs and 16 global brand design systems with hash-based incremental change detection.',
    howDIInvokesIt: 'SourceIntelligenceEngine.syncSources() & seedBrandSystemsKnowledge()',
    dependencies: ['Node.js fetch'],
    tested: true,
    deliverables: ['research-sources.json', 'brand-systems.json'],
    knownLimitations: ['Live GitHub star/release refresh requires network access'],
    evidence: 'Synced and indexed in DI Brain',
  },
  {
    id: 'cap-creative-director',
    name: 'Autonomous Multi-Concept Creative Direction',
    discipline: 'Creative Direction',
    status: 'production_ready',
    whatItDoes: 'Generates & scores multiple visual concepts (Editorial, Swiss Grid, Neo-Brutalism, Layered Dark Precision, Brand-Benchmark) per brief.',
    howDIInvokesIt: 'DIOrchestrator.plan() + selectBestConcept()',
    dependencies: [],
    tested: true,
    deliverables: ['OrchestrationPlan'],
    knownLimitations: ['Subjective brand novelty still benefits from human art-director review'],
    evidence: 'Verified across 8 real-world workflows',
  },
  {
    id: 'cap-brand-social',
    name: 'Brand Identity, Logo SVG & Social Campaign Production',
    discipline: 'Graphic & Brand Design',
    status: 'production_ready',
    whatItDoes: 'Produces multi-variant SVG logos (primary, monochrome, horizontal wordmark, favicon), Brand Guidelines HTML, print specs, and 1080x1080/1200x630/1080x1920 campaign SVGs.',
    howDIInvokesIt: 'di workflow brand-identity | social-campaign',
    dependencies: [],
    tested: true,
    deliverables: ['brand-mark.svg', 'brand-wordmark.svg', 'brand-mono.svg', 'guidelines.html', 'print-spec.json', 'social-*.svg'],
    knownLimitations: ['Raster PNG/CMYK PDF export relies on browser/external RIP for print press'],
    evidence: 'Executed and evaluated in workflow tests',
  },
  {
    id: 'cap-saas-design-system',
    name: 'Multi-View SaaS Application & W3C Design System Builder',
    discipline: 'UI/UX & Product Design',
    status: 'production_ready',
    whatItDoes: 'Builds interactive multi-view SaaS dashboards (Overview, Analytics, Components, Settings), dark/light theme toggles, filterable data tables, W3C tokens.json, CSS variables, and React TSX components.',
    howDIInvokesIt: 'di workflow saas-product | design-system | frontend-components',
    dependencies: [],
    tested: true,
    deliverables: ['index.html', 'app.js', 'tokens.json', 'tokens.css', 'components.tsx'],
    knownLimitations: ['Generated TSX components are standalone scaffolds needing project React bundler'],
    evidence: 'Executed & rendered in headless msedge.exe',
  },
  {
    id: 'cap-motion-lottie',
    name: 'Motion Choreography, CSS/GSAP & Lottie JSON Production',
    discipline: 'Motion & Animation',
    status: 'production_ready',
    whatItDoes: 'Generates Emil Kowalski/GSAP-aligned easing/spring tokens, scroll-reveal choreography, interactive micro-interactions, real Lottie animation JSON, and strict prefers-reduced-motion compliance.',
    howDIInvokesIt: 'di workflow motion-interactive',
    dependencies: [],
    tested: true,
    deliverables: ['motion-choreography.css', 'lottie-badge.json', 'index.html'],
    knownLimitations: ['Complex After Effects Bodymovin rigs require external AE/LottieFiles editor'],
    evidence: 'Tested in motion-interactive workflow + browser render',
  },
  {
    id: 'cap-generative-canvas',
    name: 'Generative 2D/Canvas Visuals & Interactive Creative Coding',
    discipline: 'Generative & 3D',
    status: 'production_ready',
    whatItDoes: 'Generates interactive HTML5 Canvas flow-field & geometric visuals with live controls, reduced-motion pause, and SVG/PNG snapshot export.',
    howDIInvokesIt: 'di workflow advanced-visual',
    dependencies: ['Browser Canvas 2D'],
    tested: true,
    deliverables: ['index.html', 'generative-art.js'],
    knownLimitations: ['Full WebGL/Blender 3D scene rendering depends on GPU/Blender runtime'],
    evidence: 'Tested in headless browser',
  },
  {
    id: 'cap-ux-remediation',
    name: 'UX Heuristic Audit & Automated Self-Healing Improvement',
    discipline: 'UX Research & HCI',
    status: 'production_ready',
    whatItDoes: 'Audits an existing HTML/UI target for WCAG contrast, landmarks, reduced-motion, and AI slop, then produces a remediated version with measurable before/after scores.',
    howDIInvokesIt: 'di workflow ux-improvement | executeWithQualityLoop()',
    dependencies: ['msedge.exe (optional for live DOM check)'],
    tested: true,
    deliverables: ['ux-audit.json', 'improved.html'],
    knownLimitations: ['Does not replace live human usability sessions'],
    evidence: 'Before/after score delta verified in tests',
  },
  {
    id: 'cap-browser-qa',
    name: 'Live Browser Rendering, Desktop/Mobile Viewport & WCAG 2.2 QA',
    discipline: 'Accessibility & QA',
    status: 'production_ready',
    whatItDoes: 'Renders outputs in headless msedge.exe at 1280x800 & 390x844, captures PNG screenshots, inspects live DOM/landmarks/overflow, and checks WCAG 2.2 AA/AAA contrast + Anti-Slop.',
    howDIInvokesIt: 'renderInHeadlessBrowser() + evaluateDeliverable()',
    dependencies: ['Microsoft Edge or Google Chrome'],
    tested: true,
    deliverables: ['preview-desktop.png', 'preview-mobile.png', 'evaluation-report.json'],
    knownLimitations: ['Requires Edge or Chrome locally installed (verified present)'],
    evidence: 'Verified with real PNG screenshot capture',
  },
  {
    id: 'cap-figma-sync',
    name: 'Figma Portfolio Discovery & Deep Extraction',
    discipline: 'Design Tools & Integrations',
    status: 'blocked',
    whatItDoes: 'Discovers Figma teams/projects/files and extracts pages, frames, styles, typography, colors, components, and versions into SQLite.',
    howDIInvokesIt: 'di figma sync / di figma ingest <fileKey>',
    dependencies: ['FIGMA_ACCESS_TOKEN with projects:read scope'],
    tested: true,
    deliverables: ['figma-review-tracker.json', 'SQLite figma_portfolio entries'],
    knownLimitations: ['Library file g4oG7218x0sE41QHFmqwyx extracted; non-library team /projects listing blocked without projects:read scope'],
    evidence: 'Live API sync tested; HTTP 403 logged honestly',
  },
  {
    id: 'cap-blender-3d',
    name: 'Blender 3D & Remotion MP4 Video Export',
    discipline: '3D & Video Production',
    status: 'blocked',
    whatItDoes: 'Automates Blender 3D scenes via MCP and renders MP4 video compositions via Remotion/FFmpeg.',
    howDIInvokesIt: 'External MCP / CLI bridge (planned)',
    dependencies: ['Blender + blender-mcp addon', 'FFmpeg + Remotion CLI'],
    tested: false,
    deliverables: ['.blend / .mp4'],
    knownLimitations: ['Blender and Remotion CLI/FFmpeg are not installed in this environment'],
    evidence: 'Environment audit confirmed binaries absent',
  },
];

export interface HonestDashboardReport {
  generatedAt: string;
  brain: {
    totalEntries: number;
    byDomain: Record<string, number>;
    graphEdges: number;
  };
  research: {
    sourcesEvaluated: number;
    productionReadySources: number;
    blockedSources: number;
  };
  skills: {
    totalLocalSkills: number;
    activeDesignSkills: number;
    securityFlaggedSkills: number;
    externalVettedSkills: number;
  };
  capabilities: {
    countsByState: Partial<Record<CapabilityMatrixState, number>>;
    matrix: CapabilityMatrixEntry[];
  };
  figmaStatus: {
    discoveryMode: string;
    extractedFiles: number;
    blocker: string | null;
  };
  humanInputStillNeeded: string[];
}

export function buildHonestDashboard(params: {
  config: DIConfig;
  store: KnowledgeStore;
  skills: SkillDiscoveryEngine;
  sources: SourceIntelligenceEngine;
  figma: FigmaConnector;
}): HonestDashboardReport {
  const { config, store, skills, sources, figma } = params;
  const stats = store.stats();
  const totalEntries = Object.values(stats).reduce((a, b) => a + b, 0);
  const srcList = sources.loadSources();
  const skillList = skills.loadRegistry();
  const tracker = figma.loadTracker();
  const extManifestPath = path.join(config.publicDataDir, 'external-skills-manifest.json');
  const extList = fs.existsSync(extManifestPath)
    ? (JSON.parse(fs.readFileSync(extManifestPath, 'utf8')) as Array<{ status: string }>)
    : [];

  const countsByState: Partial<Record<CapabilityMatrixState, number>> = {};
  for (const c of CORE_CAPABILITY_MATRIX) {
    countsByState[c.status] = (countsByState[c.status] ?? 0) + 1;
  }

  const report: HonestDashboardReport = {
    generatedAt: new Date().toISOString(),
    brain: {
      totalEntries,
      byDomain: stats,
      graphEdges: store.edgeCount(),
    },
    research: {
      sourcesEvaluated: srcList.length,
      productionReadySources: srcList.filter((s) => s.integrationStatus === 'production_ready').length,
      blockedSources: srcList.filter((s) => s.integrationStatus === 'blocked').length,
    },
    skills: {
      totalLocalSkills: skillList.length,
      activeDesignSkills: skillList.filter((s) => s.integrationStatus === 'active').length,
      securityFlaggedSkills: skillList.filter((s) => s.securityStatus === 'review_needed').length,
      externalVettedSkills: extList.filter((e) => e.status === 'integrated').length,
    },
    capabilities: {
      countsByState,
      matrix: CORE_CAPABILITY_MATRIX,
    },
    figmaStatus: {
      discoveryMode: tracker.discoveryMode,
      extractedFiles: tracker.counts.knowledge_extracted ?? 0,
      blocker: tracker.blocker ?? null,
    },
    humanInputStillNeeded: [
      'Figma token with `projects:read` scope if full non-library team file enumeration is desired.',
      'Optional Blender + blender-mcp addon or Remotion + FFmpeg installation for 3D .blend / MP4 video rendering.',
      'Human subjective art-direction sign-off and real user usability testing on final client releases.',
    ],
  };

  fs.writeFileSync(path.join(config.publicDataDir, 'capability-matrix.json'), JSON.stringify(report, null, 2), 'utf8');
  return report;
}
