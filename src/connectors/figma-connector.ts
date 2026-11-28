import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { FigmaFileRecord, FigmaPortfolioTracker, FigmaReviewStatus } from '../types.js';
import type { KnowledgeStore } from '../knowledge/store.js';

const FIGMA_API = 'https://api.figma.com/v1';

/**
 * Initial account for a fresh tracker. Personal account data is never hardcoded: the Figma REST API
 * has no "list my teams" endpoint, so team IDs come from FIGMA_TEAM_IDS ("id:Name,id:Name") and the
 * handle/user id are filled from /me on the first sync. Existing trackers in data/private are kept.
 */
function initialAccount(): FigmaPortfolioTracker['account'] {
  const teams = (process.env.FIGMA_TEAM_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const [id, ...name] = entry.split(':');
      return { id: id.trim(), name: name.join(':').trim() || id.trim() };
    });
  return { userId: '', handle: '', teams };
}

interface FigmaNode {
  id: string;
  name: string;
  type: string;
  children?: FigmaNode[];
  layoutMode?: string;
  itemSpacing?: number;
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  fills?: Array<{ type?: string; visible?: boolean; color?: { r: number; g: number; b: number; a?: number } }>;
  style?: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    letterSpacing?: number;
    lineHeightPx?: number;
  };
  transitionNodeID?: string;
  transitionDuration?: number;
  transitionEasing?: string;
  absoluteBoundingBox?: { width: number; height: number };
}

function rgbaToHex(c: { r: number; g: number; b: number }): string {
  const toHex = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(c.r)}${toHex(c.g)}${toHex(c.b)}`;
}

function computeCounts(files: FigmaFileRecord[]): Record<FigmaReviewStatus, number> {
  const counts: Record<FigmaReviewStatus, number> = {
    discovered: 0,
    pending: 0,
    in_progress: 0,
    reviewed: 0,
    knowledge_extracted: 0,
    access_restricted: 0,
    failed: 0,
  };
  for (const f of files) {
    counts[f.status] = (counts[f.status] ?? 0) + 1;
  }
  return counts;
}

export interface DeepFigmaAnalysis {
  fileKey: string;
  name: string;
  lastModified: string;
  versionCount: number;
  pages: Array<{ id: string; name: string; frameCount: number; sampleFrames: string[] }>;
  colors: string[];
  typography: Array<{ fontFamily: string; fontSize: number; fontWeight?: number }>;
  autoLayoutCount: number;
  spacingValues: number[];
  componentsCount: number;
  componentSetsCount: number;
  prototypeTransitionsCount: number;
  stylesCount: number;
}

export class FigmaConnector {
  private trackerPath: string;
  private config: DIConfig;

  constructor(config: DIConfig) {
    this.config = config;
    this.trackerPath = path.join(config.privateDataDir, 'figma-review-tracker.json');
  }

  loadTracker(): FigmaPortfolioTracker {
    if (fs.existsSync(this.trackerPath)) {
      return JSON.parse(fs.readFileSync(this.trackerPath, 'utf8')) as FigmaPortfolioTracker;
    }
    const initial: FigmaPortfolioTracker = {
      account: initialAccount(),
      discoveryMode: this.config.figmaAccessToken ? 'rest_api' : 'mcp_only_blocked',
      blocker: this.config.figmaAccessToken
        ? undefined
        : 'Account-wide file listing requires FIGMA_ACCESS_TOKEN in .env.',
      counts: computeCounts([]),
      files: [],
      lastSyncedAt: new Date().toISOString(),
    };
    this.saveTracker(initial);
    return initial;
  }

  saveTracker(tracker: FigmaPortfolioTracker): void {
    tracker.counts = computeCounts(tracker.files);
    tracker.lastSyncedAt = new Date().toISOString();
    fs.writeFileSync(this.trackerPath, JSON.stringify(tracker, null, 2), 'utf8');
  }

  private async figmaFetch<T>(endpoint: string, retries = 3): Promise<T> {
    if (!this.config.figmaAccessToken) {
      throw new Error('FIGMA_ACCESS_TOKEN is not configured.');
    }
    for (let attempt = 0; attempt <= retries; attempt++) {
      const res = await fetch(`${FIGMA_API}${endpoint}`, {
        headers: { 'X-Figma-Token': this.config.figmaAccessToken },
      });
      if (res.status === 429 && attempt < retries) {
        const retryAfter = Number(res.headers.get('retry-after') || 2);
        await new Promise((r) => setTimeout(r, Math.min(retryAfter, 10) * 1000));
        continue;
      }
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Figma API ${endpoint} failed (${res.status}): ${body}`);
      }
      return (await res.json()) as T;
    }
    throw new Error(`Figma API ${endpoint} exhausted retries.`);
  }

  private async discoverLibraryFileKeys(teamId: string): Promise<Set<string>> {
    const keys = new Set<string>();
    for (const ep of ['components', 'component_sets', 'styles'] as const) {
      let after = '';
      while (true) {
        const query = `?page_size=100${after ? `&after=${encodeURIComponent(after)}` : ''}`;
        const res = await this.figmaFetch<{ meta?: Record<string, unknown> }>(`/teams/${teamId}/${ep}${query}`);
        const items = (res.meta?.[ep] as Array<{ file_key?: string }> | undefined) ?? [];
        for (const item of items) {
          if (item.file_key) keys.add(item.file_key);
        }
        const cursor = res.meta?.cursor as { after?: string } | undefined;
        if (!cursor?.after || items.length === 0) break;
        after = cursor.after;
      }
    }
    return keys;
  }

  /**
   * Discovers accessible projects/files across teams.
   * Uses /teams/:id/projects when projects:read is granted, and falls back to
   * /teams/:id/{components,component_sets,styles} when projects:read is restricted.
   */
  async syncPortfolio(): Promise<FigmaPortfolioTracker> {
    const tracker = this.loadTracker();
    if (!this.config.figmaAccessToken) {
      tracker.discoveryMode = 'mcp_only_blocked';
      tracker.blocker = 'FIGMA_ACCESS_TOKEN missing.';
      this.saveTracker(tracker);
      return tracker;
    }

    tracker.discoveryMode = 'rest_api';
    const restrictions: string[] = [];

    const me = await this.figmaFetch<{ id: string; handle: string; email?: string }>('/me');
    tracker.account.userId = me.id;
    tracker.account.handle = me.handle;
    if (me.email) tracker.account.email = me.email;

    const existingByKey = new Map(tracker.files.map((f) => [f.fileKey, f]));
    const nextByKey = new Map<string, FigmaFileRecord>();

    // Preserve any manually ingested real files
    for (const prev of tracker.files) {
      if (!prev.fileKey.startsWith('team-error-') && !prev.fileKey.startsWith('project-error-')) {
        nextByKey.set(prev.fileKey, prev);
      }
    }

    for (const team of tracker.account.teams) {
      try {
        const projectsRes = await this.figmaFetch<{ projects: Array<{ id: string; name: string }> }>(
          `/teams/${team.id}/projects`
        );
        for (const project of projectsRes.projects) {
          try {
            const filesRes = await this.figmaFetch<{
              files: Array<{ key: string; name: string; last_modified?: string; thumbnail_url?: string }>;
            }>(`/projects/${project.id}/files`);

            for (const file of filesRes.files) {
              const prev = existingByKey.get(file.key);
              nextByKey.set(file.key, {
                fileKey: file.key,
                name: file.name,
                teamId: team.id,
                teamName: team.name,
                projectId: project.id,
                projectName: project.name,
                lastModified: file.last_modified,
                thumbnailUrl: file.thumbnail_url,
                status: prev?.status ?? 'pending',
                pagesCount: prev?.pagesCount,
                extractedTokensCount: prev?.extractedTokensCount,
                notes: prev?.notes,
                updatedAt: new Date().toISOString(),
              });
            }
          } catch (err) {
            restrictions.push(`Project ${project.name}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        restrictions.push(`Team ${team.name} (/projects): ${msg.includes('403') ? '403 Missing projects:read scope' : msg}`);

        // Fallback: discover published library files via team_library_content:read
        try {
          const libKeys = await this.discoverLibraryFileKeys(team.id);
          for (const fk of libKeys) {
            const prev = existingByKey.get(fk);
            nextByKey.set(fk, {
              fileKey: fk,
              name: prev?.name ?? `Library File (${fk})`,
              teamId: team.id,
              teamName: team.name,
              projectId: prev?.projectId ?? 'team-library',
              projectName: prev?.projectName ?? 'Published Team Library',
              lastModified: prev?.lastModified,
              status: prev?.status ?? 'pending',
              pagesCount: prev?.pagesCount,
              extractedTokensCount: prev?.extractedTokensCount,
              notes: prev?.notes ?? 'Discovered via team_library_content:read fallback',
              updatedAt: new Date().toISOString(),
            });
          }
        } catch (libErr) {
          restrictions.push(`Team ${team.name} (library fallback): ${libErr instanceof Error ? libErr.message : String(libErr)}`);
        }
      }
    }

    tracker.blocker = restrictions.length > 0 ? restrictions.join(' | ') : undefined;
    tracker.files = Array.from(nextByKey.values());
    this.saveTracker(tracker);
    return tracker;
  }

  private analyzeDocument(
    fileKey: string,
    doc: {
      name: string;
      lastModified: string;
      document: FigmaNode;
      components?: Record<string, unknown>;
      componentSets?: Record<string, unknown>;
      styles?: Record<string, { name: string; styleType: string }>;
    },
    versionCount: number
  ): DeepFigmaAnalysis {
    const pages = (doc.document.children ?? []).map((page) => {
      const frames = (page.children ?? []).filter((c) => c.type === 'FRAME' || c.type === 'SECTION' || c.type === 'COMPONENT_SET');
      return {
        id: page.id,
        name: page.name,
        frameCount: frames.length,
        sampleFrames: frames.slice(0, 12).map((f) => f.name),
      };
    });

    const colorSet = new Set<string>();
    const typoMap = new Map<string, { fontFamily: string; fontSize: number; fontWeight?: number }>();
    const spacingSet = new Set<number>();
    let autoLayoutCount = 0;
    let prototypeTransitionsCount = 0;

    const walk = (node: FigmaNode) => {
      if (node.layoutMode && node.layoutMode !== 'NONE') {
        autoLayoutCount++;
        if (typeof node.itemSpacing === 'number' && node.itemSpacing > 0) spacingSet.add(Math.round(node.itemSpacing));
      }
      if (node.transitionNodeID) prototypeTransitionsCount++;
      if (Array.isArray(node.fills)) {
        for (const fill of node.fills) {
          if (fill.type === 'SOLID' && fill.visible !== false && fill.color) {
            colorSet.add(rgbaToHex(fill.color));
          }
        }
      }
      if (node.style?.fontFamily && node.style.fontSize) {
        const key = `${node.style.fontFamily}:${Math.round(node.style.fontSize)}:${node.style.fontWeight ?? 400}`;
        if (!typoMap.has(key)) {
          typoMap.set(key, {
            fontFamily: node.style.fontFamily,
            fontSize: Math.round(node.style.fontSize),
            fontWeight: node.style.fontWeight,
          });
        }
      }
      if (Array.isArray(node.children)) {
        for (const child of node.children) walk(child);
      }
    };

    walk(doc.document);

    return {
      fileKey,
      name: doc.name,
      lastModified: doc.lastModified,
      versionCount,
      pages,
      colors: Array.from(colorSet).slice(0, 30),
      typography: Array.from(typoMap.values()).slice(0, 20),
      autoLayoutCount,
      spacingValues: Array.from(spacingSet).sort((a, b) => a - b).slice(0, 20),
      componentsCount: Object.keys(doc.components ?? {}).length,
      componentSetsCount: Object.keys(doc.componentSets ?? {}).length,
      prototypeTransitionsCount,
      stylesCount: Object.keys(doc.styles ?? {}).length,
    };
  }

  /**
   * Deeply ingests a Figma file by fileKey, preserving validated knowledge
   * and avoiding overwriting a `knowledge_extracted` record if a later request fails.
   */
  async ingestFile(fileKey: string, store: KnowledgeStore): Promise<{ record: FigmaFileRecord; analysis?: DeepFigmaAnalysis }> {
    const tracker = this.loadTracker();
    const existing = tracker.files.find((f) => f.fileKey === fileKey);
    const wasExtracted = existing?.status === 'knowledge_extracted';

    const record: FigmaFileRecord = existing
      ? { ...existing }
      : {
          fileKey,
          name: fileKey,
          teamId: 'manual',
          teamName: 'Manual',
          projectId: 'manual',
          projectName: 'Manual',
          status: 'in_progress',
          updatedAt: new Date().toISOString(),
        };

    record.status = 'in_progress';
    try {
      const doc = await this.figmaFetch<{
        name: string;
        lastModified: string;
        document: FigmaNode;
        components?: Record<string, unknown>;
        componentSets?: Record<string, unknown>;
        styles?: Record<string, { name: string; styleType: string }>;
      }>(`/files/${fileKey}?depth=4`);

      let versionCount = 0;
      try {
        const ver = await this.figmaFetch<{ versions?: unknown[] }>(`/files/${fileKey}/versions`);
        versionCount = ver.versions?.length ?? 0;
      } catch {
        // Non-fatal if versions endpoint is unavailable
      }

      const analysis = this.analyzeDocument(fileKey, doc, versionCount);
      record.name = analysis.name;
      record.lastModified = analysis.lastModified;
      record.pagesCount = analysis.pages.length;
      record.extractedTokensCount = analysis.colors.length + analysis.typography.length + analysis.stylesCount;
      record.status = 'knowledge_extracted';
      record.notes = `Reviewed ${analysis.pages.length} pages, ${analysis.componentsCount} components, ${analysis.colors.length} colors, ${analysis.typography.length} type styles.`;
      record.updatedAt = new Date().toISOString();

      const fontFamilies = Array.from(new Set(analysis.typography.map((t) => t.fontFamily)));
      store.upsert({
        id: `figma-file-${fileKey}`,
        domain: 'personal',
        category: 'figma_portfolio',
        title: `Figma Portfolio File: ${analysis.name}`,
        summary: `${analysis.pages.length} pages, ${analysis.componentsCount} components, ${analysis.stylesCount} styles, fonts: ${fontFamilies.join(', ') || 'none'}`,
        content: JSON.stringify(analysis, null, 2),
        tags: [
          'figma',
          'portfolio',
          record.teamName.toLowerCase(),
          ...fontFamilies.map((f) => f.toLowerCase().replace(/\s+/g, '-')),
        ],
        source: { type: 'figma', ref: `https://www.figma.com/design/${fileKey}`, confidence: 'confirmed' },
      });

      const idx = tracker.files.findIndex((f) => f.fileKey === fileKey);
      if (idx >= 0) tracker.files[idx] = record;
      else tracker.files.push(record);
      this.saveTracker(tracker);
      return { record, analysis };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Do not overwrite previously validated knowledge status if transient failure occurs
      record.status = wasExtracted ? 'knowledge_extracted' : msg.includes('403') ? 'access_restricted' : 'failed';
      record.notes = msg;
      record.updatedAt = new Date().toISOString();

      const idx = tracker.files.findIndex((f) => f.fileKey === fileKey);
      if (idx >= 0) tracker.files[idx] = record;
      else tracker.files.push(record);
      this.saveTracker(tracker);
      return { record };
    }
  }

  /**
   * Resumable batch processor for pending or failed files.
   */
  async ingestPendingBatch(store: KnowledgeStore, batchSize = 5): Promise<FigmaFileRecord[]> {
    const tracker = this.loadTracker();
    const queue = tracker.files
      .filter((f) => f.status === 'pending' || f.status === 'discovered' || f.status === 'failed')
      .slice(0, batchSize);

    const results: FigmaFileRecord[] = [];
    for (const item of queue) {
      const { record } = await this.ingestFile(item.fileKey, store);
      results.push(record);
    }
    return results;
  }
}
