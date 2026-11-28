import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from '../knowledge/store.js';
import { seedGlobalKnowledge } from '../knowledge/seed-global.js';
import { seedPersonalAndProjectKnowledge } from '../knowledge/seed-personal.js';
import type { FigmaConnector } from '../connectors/figma-connector.js';
import type { SkillDiscoveryEngine } from '../ingestion/skill-discovery.js';
import { importExternalSkills } from '../ingestion/external-skills.js';
import { importUupmCsvIntelligence } from '../ingestion/uupm-importer.js';
import { SourceIntelligenceEngine } from '../research/source-registry.js';
import { seedBrandSystemsKnowledge } from '../research/brand-systems.js';
import { buildHonestDashboard } from '../capabilities/capability-matrix.js';
import type { KnowledgeDomain } from '../types.js';

export interface BrainSyncSummary {
  syncedAt: string;
  globalAndTechnicalSeeded: number;
  personalAndProjectSeeded: number;
  researchSourcesTotal: number;
  researchSourcesUpdated: number;
  brandSystemsSeeded: number;
  skillsTotal: number;
  skillsIngestedToBrain: number;
  skillsSecurityReviewNeeded: number;
  externalSkillsIntegrated: number;
  graphEdgesCount: number;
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
  syncExternalOnline?: boolean;
}): Promise<BrainSyncSummary> {
  const { config, store, skills, figma, syncFigmaOnline, syncExternalOnline } = params;

  const globalAndTechnicalSeeded = seedGlobalKnowledge(store) + importUupmCsvIntelligence(config, store);
  const personalAndProjectSeeded = seedPersonalAndProjectKnowledge(config, store);
  const sourcesEngine = new SourceIntelligenceEngine(config);
  const sourceSync = sourcesEngine.syncSources(store);
  const brandSystemsSeeded = seedBrandSystemsKnowledge(config, store);
  const indexedSkills = skills.syncRegistry(store);

  let externalSkillsIntegrated = 0;
  if (syncExternalOnline) {
    const ext = await importExternalSkills(config, store);
    externalSkillsIntegrated = ext.filter((r) => r.status === 'integrated').length;
  }

  // Build Knowledge Graph relationships connecting personal, projects, and skills
  store.addEdge('personal-profile-core', 'derived_from', 'proj-minimsam', 1.0);
  store.addEdge('personal-profile-core', 'derived_from', 'proj-leadpure', 1.0);
  store.addEdge('personal-profile-core', 'derived_from', 'proj-nexora', 1.0);
  if (store.getById('figma-file-g4oG7218x0sE41QHFmqwyx')) {
    store.addEdge('personal-profile-core', 'derived_from', 'figma-file-g4oG7218x0sE41QHFmqwyx', 1.0);
  }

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
    researchSourcesTotal: sourceSync.total,
    researchSourcesUpdated: sourceSync.updated,
    brandSystemsSeeded,
    skillsTotal: indexedSkills.length,
    skillsIngestedToBrain: indexedSkills.filter((s) => s.integrationStatus === 'active').length,
    skillsSecurityReviewNeeded: indexedSkills.filter((s) => s.securityStatus === 'review_needed').length,
    externalSkillsIntegrated,
    graphEdgesCount: store.edgeCount(),
    figmaDiscoveryMode: tracker.discoveryMode,
    figmaFilesExtracted: tracker.counts.knowledge_extracted ?? 0,
    figmaBlocker: tracker.blocker ?? null,
    knowledgeStats: stats,
    totalBrainEntries,
  };

  buildHonestDashboard({ config, store, skills, sources: sourcesEngine, figma });

  fs.writeFileSync(
    path.join(config.privateDataDir, 'brain-manifest.json'),
    JSON.stringify(summary, null, 2),
    'utf8'
  );

  return summary;
}
