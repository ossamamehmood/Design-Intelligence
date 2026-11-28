/**
 * Pipeline contracts shared by the deterministic engine and the optional AI "creative brain".
 * Keeping these in one place avoids circular imports between pipeline/ and ai/.
 */
import type { DeliverableKind, DesignSpec } from '../design/direction/brief.js';
import type { CreativeConcept } from '../design/direction/concepts.js';
import type { PageContent } from '../design/compose/content.js';

export interface CritiqueResult {
  scores: Record<string, number>;
  summary: string;
  issues: Array<{ severity: 'high' | 'medium' | 'low'; area: string; description: string }>;
  cssPatches: Array<{ selector: string; declarations: string; reason: string }>;
}

/** Optional LLM-backed creative brain. Every method may return undefined to fall back to DI's deterministic engine. */
export interface CreativeBrain {
  readonly label: string; // e.g. "anthropic:claude-opus-5-5"
  refineSpec(spec: DesignSpec, context: string): Promise<Partial<DesignSpec> | undefined>;
  artDirect(spec: DesignSpec, concepts: CreativeConcept[], context: string): Promise<{ chosenIndex: number; rationale: string[] } | undefined>;
  writeCopy(spec: DesignSpec, concept: CreativeConcept, draft: PageContent): Promise<Partial<PageContent> | undefined>;
  critique(input: { brief: string; conceptTitle: string; screenshots: Array<{ label: string; path: string }>; classNames: string[] }): Promise<CritiqueResult | undefined>;
}

export interface ProjectRequest {
  brief: string;
  deliverables?: DeliverableKind[];
  brandName?: string;
  conceptIndex?: number;
  conceptOverride?: { archetypeId?: string; seedHex?: string; fontPairingId?: string; mode?: 'light' | 'dark' };
  brain?: CreativeBrain;
  critique?: boolean;
  render?: boolean;
  maxFixIterations?: number;
  outputDir?: string;
  includePrivateContext?: boolean;
  /** Copy written by the calling agent (any LLM): merged over DI's draft, then rendered and QA'd. */
  content?: Partial<import('../design/compose/content.js').PageContent>;
  /** Motion intensity for web deliverables ('auto' picks per archetype; 'none' ships static pages). */
  motion?: 'auto' | 'none' | 'subtle' | 'expressive';
  /** Hero visual strategy: crisp UI mockup, generative art, live WebGL shader, or a real-time 3D scene. */
  heroVisual?: 'auto' | 'mockup' | 'art' | 'shader' | '3d';
  /** Motion-graphics videos to export as MP4 when the 'motion' deliverable is requested (default: all five). */
  motionTemplates?: Array<import('../design/compose/motion-graphics.js').MotionTemplate>;
  onProgress?: (message: string) => void;
}

export interface QaSummary {
  file: string;
  initialScore: number;
  finalScore: number;
  passed: boolean;
  scores: Record<string, number>;
  fixesApplied: string[];
  manualFollowUps: string[];
  remainingIssues: Array<{ severity: string; rule: string; message: string }>;
  screenshots: string[];
}

export interface DeliverableRecord {
  kind: DeliverableKind | 'design-tokens' | 'favicon-set' | 'review-board';
  title: string;
  files: string[];
  previews: string[];
  notes: string[];
  qa?: QaSummary;
}

export interface ProjectResult {
  taskId: string;
  outputDir: string;
  spec: DesignSpec;
  concepts: Array<{ id: string; title: string; archetypeId: string; score: number; tagline: string; accent: string; fonts: string; mode: string }>;
  chosen: { id: string; title: string; archetypeId: string; rationale: string[] };
  system: { accent: string; fonts: string; mode: string; contrastAllPass: boolean; cvdWarnings: string[] };
  deliverables: DeliverableRecord[];
  critique?: CritiqueResult & { appliedPatches: string[]; rejectedPatches: string[] };
  warnings: string[];
  llm: { used: boolean; label?: string; steps: string[] };
  manifestPath: string;
  reviewBoard: string;
  /** Above-the-fold JPEG of the primary deliverable, for agents that can view images. */
  preview?: string;
  learningEntryId?: string;
  durationMs: number;
}
