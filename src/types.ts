/**
 * Core domain types for DESIGN INTELLIGENCE (DI).
 */

export type KnowledgeDomain =
  | 'personal'
  | 'previous_projects'
  | 'global'
  | 'technical'
  | 'client'
  | 'project_specific'
  | 'experimental';

export type ImplementationState =
  | 'implemented_and_tested'
  | 'implemented_not_tested'
  | 'partially_implemented'
  | 'blocked_by_permissions'
  | 'planned';

export interface KnowledgeEntry {
  id: string;
  domain: KnowledgeDomain;
  category: string;
  title: string;
  summary: string;
  content: string;
  tags: string[];
  source: {
    type: 'figma' | 'github' | 'local_project' | 'skill' | 'research' | 'evaluation' | 'user_feedback';
    ref: string;
    confidence: 'confirmed' | 'inferred' | 'experimental';
  };
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SearchResult {
  entry: KnowledgeEntry;
  score: number;
  matchedTerms: string[];
}

export type FigmaReviewStatus =
  | 'discovered'
  | 'pending'
  | 'in_progress'
  | 'reviewed'
  | 'knowledge_extracted'
  | 'access_restricted'
  | 'failed';

export interface FigmaFileRecord {
  fileKey: string;
  name: string;
  teamId: string;
  teamName: string;
  projectId: string;
  projectName: string;
  lastModified?: string;
  thumbnailUrl?: string;
  status: FigmaReviewStatus;
  pagesCount?: number;
  extractedTokensCount?: number;
  notes?: string;
  updatedAt: string;
}

export interface FigmaPortfolioTracker {
  account: {
    userId: string;
    handle: string;
    email?: string;
    teams: Array<{ id: string; name: string; role?: string; tier?: string }>;
  };
  discoveryMode: 'rest_api' | 'mcp_only_blocked';
  blocker?: string;
  counts: Record<FigmaReviewStatus, number>;
  files: FigmaFileRecord[];
  lastSyncedAt: string;
}

export interface ProjectInventoryItem {
  id: string;
  name: string;
  repoUrl?: string;
  localPath?: string;
  techStack: string[];
  designSystem: {
    colors: Record<string, string>;
    fonts: string[];
    aesthetics: string[];
    motionStack: string[];
  };
  reusableComponents: string[];
  workflows: string[];
  skills: string[];
  technicalStrengths: string[];
  designStrengths: string[];
  limitations: string[];
  diApplications: string[];
}

export interface PersonalDesignProfile {
  owner: string;
  updatedAt: string;
  confirmedPreferences: {
    visualLanguage: string[];
    colorSystems: Array<{ name: string; tokens: Record<string, string>; context: string }>;
    typography: Array<{ role: string; families: string[]; evidence: string }>;
    layoutAndComposition: string[];
    uiUxPhilosophy: string[];
    motionAndInteraction: string[];
    engineeringStack: string[];
  };
  inferredPatterns: string[];
  recurringStrengths: string[];
  growthOpportunities: string[];
  evolutionNotes: string[];
}

export type CapabilityMatrixState =
  | 'discovered'
  | 'researching'
  | 'knowledge_extracted'
  | 'evaluated'
  | 'approved'
  | 'implemented'
  | 'integrated'
  | 'tested'
  | 'production_ready'
  | 'blocked'
  | 'rejected';

export type CapabilityLifecycleStatus =
  | 'discovered'
  | 'downloaded'
  | 'inspected'
  | 'security_reviewed'
  | 'parsed'
  | 'knowledge_extracted'
  | 'integrated'
  | 'executable'
  | 'tested'
  | 'rejected';

export interface ResearchSourceRecord {
  id: string;
  name: string;
  url: string;
  author: string;
  category:
    | 'ai_design_skills'
    | 'design_systems'
    | 'motion_animation'
    | '3d_webgl_creative'
    | 'tokens_theming'
    | 'accessibility_qa'
    | 'ux_hci_research'
    | 'vector_illustration'
    | 'video_multimedia'
    | 'design_tools_mcp';
  license: string;
  maintenanceStatus: 'active' | 'stable' | 'archived';
  dependencies: string[];
  compatibilityStatus: 'compatible' | 'partial' | 'external_service_required';
  securityAssessment: 'clean' | 'review_needed' | 'untrusted_rejected';
  capabilities: string[];
  extractedKnowledgeSummary: string;
  implementedFeatures: string[];
  testResults: string;
  integrationStatus: CapabilityMatrixState;
  knownLimitations: string[];
  attribution: string;
  lastReviewedAt: string;
  contentHash?: string;
}

export interface BrandSystemProfile {
  id: string;
  brand: string;
  systemName: string;
  publicUrl: string;
  philosophy: string;
  visualHierarchy: string;
  typography: { families: string[]; principles: string };
  colorSystem: { mode: string; paletteTraits: string };
  spacingAndGrid: string;
  motionLanguage: string;
  accessibilityApproach: string;
  bestUseCases: string[];
}

export interface CapabilityMatrixEntry {
  id: string;
  name: string;
  discipline: string;
  status: CapabilityMatrixState;
  whatItDoes: string;
  howDIInvokesIt: string;
  dependencies: string[];
  tested: boolean;
  deliverables: string[];
  knownLimitations: string[];
  evidence: string;
}

export interface KnowledgeEdge {
  sourceId: string;
  relation: 'uses_skill' | 'derived_from' | 'supports_discipline' | 'evaluated_by' | 'related_to';
  targetId: string;
  weight: number;
}

export interface SkillRecord {
  name: string;
  description: string;
  path: string;
  category:
    | 'graphic_brand'
    | 'ui_ux_hci'
    | 'motion_3d'
    | 'frontend_engineering'
    | 'accessibility_qa'
    | 'research_strategy'
    | 'other';
  securityStatus: 'clean' | 'review_needed';
  securityFindings?: string[];
  hasScripts?: boolean;
  /** Deterministic 0–100 quality score (description, structure, examples, resources, security). */
  quality?: number;
  integrationStatus: 'indexed' | 'active' | 'deprecated';
  lifecycleStatus?: CapabilityLifecycleStatus;
  sourceRepo?: string;
  license?: string;
}

export interface SpecialistAgent {
  id: string;
  name: string;
  discipline:
    | 'strategy_direction'
    | 'graphic_brand'
    | 'ui_ux_hci'
    | 'motion_3d'
    | 'engineering'
    | 'qa_evaluation'
    | 'research';
  mission: string;
  inputs: string[];
  outputs: string[];
  preferredSkills: string[];
  tools: string[];
}

export interface TaskBrief {
  title: string;
  description: string;
  audience?: string;
  platform?: 'web' | 'mobile' | 'desktop' | 'brand' | 'motion' | '3d';
  brandTone?: string;
  constraints?: string[];
  deliverables?: string[];
}

export interface OrchestrationPlan {
  taskId: string;
  brief: TaskBrief;
  selectedSpecialists: SpecialistAgent[];
  matchedSkills: SkillRecord[];
  appliedSkillRules: Array<{ skill: string; rules: string[] }>;
  retrievedKnowledge: SearchResult[];
  creativeDirection: {
    recommendedStyle: string;
    rationale: string;
    colorStrategy: string;
    typographyStrategy: string;
    motionStrategy: string;
    hciConsiderations: string[];
  };
  steps: string[];
  successCriteria: string[];
}

export interface EvaluationReport {
  target: string;
  timestamp: string;
  passed: boolean;
  overallScore: number;
  categories: {
    visual: { score: number; findings: string[] };
    uxAndHci: { score: number; findings: string[] };
    accessibility: { score: number; contrastChecks: ContrastCheckResult[]; findings: string[] };
    technical: { score: number; findings: string[] };
    motion: { score: number; findings: string[] };
  };
  recommendations: string[];
}

export interface ContrastCheckResult {
  name: string;
  foreground: string;
  background: string;
  ratio: number;
  passesAA: boolean;
  passesAALarge: boolean;
  passesAAA: boolean;
}
