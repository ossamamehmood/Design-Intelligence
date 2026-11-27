import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import { seedGlobalKnowledge } from '../knowledge/seed-global.js';
import { seedPersonalAndProjectKnowledge } from '../knowledge/seed-personal.js';
import type { FigmaConnector } from '../connectors/figma-connector.js';
import type { SkillDiscoveryEngine } from '../ingestion/skill-discovery.js';
import type { KnowledgeDomain } from '../types.js';

export interface BrainSyncSummary {
  syncedAt: string;
  globalAndTechnicalSeeded: number;
  personalAndProjectSeeded: number;
  skillsTotal: number;
  skillsIngestedToBrain: number;
  skillsSecurityReviewNeeded: number;
  figmaDiscoveryMode: string;
  figmaFilesExtracted: number;
  figmaBlocker: string | null;
  knowledgeStats: Record<KnowledgeDomain, number>;
  totalBrainEntries: number;
}

/**
 * Unified Brain Sync:
 * Consolidates Global Design Knowledge, Personal Design Profile, Previous Projects,
 * Figma Portfolio Knowledge, and all active Antigravity Skills into one searchable
 * dual-partition SQLite Brain (`knowledge.sqlite`).
 */
export async function syncUnifiedBrain(params: {
  config: DIConfig;
  store: KnowledgeStore;
  skills: SkillDiscoveryEngine;
  figma: FigmaConnector;
  syncFigmaOnline?: boolean;
}): Promise<BrainSyncSummary> {
  const { config, store, skills, figma, syncFigmaOnline } = params;

  const globalAndTechnicalSeeded = seedGlobalKnowledge(store);
  const personalAndProjectSeeded = seedPersonalAndProjectKnowledge(config, store);
  const indexedSkills = skills.syncRegistry(store);

  if (syncFigmaOnline && config.figmaAccessToken) {
    await figma.syncPortfolio();
    await figma.ingestPendingBatch(store, 10);
  }

  const tracker = figma.loadTracker();
  const stats = store.stats();
  const totalBrainEntries = Object.values(stats).reduce((a, b) => a + b, 0);

  const summary: BrainSyncSummary = {
    syncedAt: new Date().toISOString(),
    globalAndTechnicalSeeded,
    personalAndProjectSeeded,
    skillsTotal: indexedSkills.length,
    skillsIngestedToBrain: indexedSkills.filter((s) => s.integrationStatus === 'active').length,
    skillsSecurityReviewNeeded: indexedSkills.filter((s) => s.securityStatus === 'review_needed').length,
    figmaDiscoveryMode: tracker.discoveryMode,
    figmaFilesExtracted: tracker.counts.knowledge_extracted ?? 0,
    figmaBlocker: tracker.blocker ?? null,
    knowledgeStats: stats,
    totalBrainEntries,
  };

  fs.writeFileSync(
    path.join(config.privateDataDir, 'brain-manifest.json'),
    JSON.stringify(summary, null, 2),
    'utf8'
  );

  return summary;
}
