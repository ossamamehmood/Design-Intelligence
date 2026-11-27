import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { FigmaFileRecord, FigmaPortfolioTracker, FigmaReviewStatus } from '../types.js';
import type { KnowledgeStore } from '../knowledge/store.js';

const FIGMA_API = 'https://api.figma.com/v1';

/**
 * Verified account metadata from figma_figma:whoami MCP call.
 */
const VERIFIED_ACCOUNT: FigmaPortfolioTracker['account'] = {
  userId: '705559113801682428',
  handle: 'Ossama Mehmood',
  email: 'ossamamehmood110@gmail.com',
  teams: [
    { id: '738403886801142605', name: 'Minimsam', role: 'admin', tier: 'starter' },
    { id: '1558488704265693851', name: "Ossama's Starter team", role: 'admin', tier: 'starter' },
  ],
};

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
      account: VERIFIED_ACCOUNT,
      discoveryMode: this.config.figmaAccessToken ? 'rest_api' : 'mcp_only_blocked',
      blocker: this.config.figmaAccessToken
        ? undefined
        : 'Account-wide file listing requires FIGMA_ACCESS_TOKEN (Personal Access Token with projects:read and file_content:read). The connected figma_figma MCP server only supports file-scoped tools when a fileKey is already known.',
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

  private async figmaFetch<T>(endpoint: string): Promise<T> {
    if (!this.config.figmaAccessToken) {
      throw new Error(
        'FIGMA_ACCESS_TOKEN is not configured. Set it in .env to enable account-wide Figma REST API discovery.'
      );
    }
    const res = await fetch(`${FIGMA_API}${endpoint}`, {
      headers: {
        'X-Figma-Token': this.config.figmaAccessToken,
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Figma API ${endpoint} failed (${res.status}): ${body}`);
    }
    return (await res.json()) as T;
  }

  /**
   * Discovers all projects and files across all known teams using the official Figma REST API.
   * Preserves existing review statuses for already-known files.
   */
  async syncPortfolio(): Promise<FigmaPortfolioTracker> {
    const tracker = this.loadTracker();
    if (!this.config.figmaAccessToken) {
      tracker.discoveryMode = 'mcp_only_blocked';
      tracker.blocker =
        'FIGMA_ACCESS_TOKEN missing. Set FIGMA_ACCESS_TOKEN in .env (with projects:read & file_content:read scopes) and run `di figma sync`.';
      this.saveTracker(tracker);
      return tracker;
    }

    tracker.discoveryMode = 'rest_api';
    tracker.blocker = undefined;

    const me = await this.figmaFetch<{ id: string; handle: string; email?: string }>('/me');
    tracker.account.userId = me.id;
    tracker.account.handle = me.handle;
    if (me.email) tracker.account.email = me.email;

    const existingByKey = new Map(tracker.files.map((f) => [f.fileKey, f]));
    const discoveredFiles: FigmaFileRecord[] = [];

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
              discoveredFiles.push({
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
            discoveredFiles.push({
              fileKey: `project-error-${project.id}`,
              name: `Project ${project.name} (Access Restricted)`,
              teamId: team.id,
              teamName: team.name,
              projectId: project.id,
              projectName: project.name,
              status: 'access_restricted',
              notes: err instanceof Error ? err.message : String(err),
              updatedAt: new Date().toISOString(),
            });
          }
        }
      } catch (err) {
        // Record team-level restriction without crashing batch
        discoveredFiles.push({
          fileKey: `team-error-${team.id}`,
          name: `Team ${team.name} (Access Restricted)`,
          teamId: team.id,
          teamName: team.name,
          projectId: 'unknown',
          projectName: 'unknown',
          status: 'access_restricted',
          notes: err instanceof Error ? err.message : String(err),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    tracker.files = discoveredFiles;
    this.saveTracker(tracker);
    return tracker;
  }

  /**
   * Ingests a specific Figma file by fileKey, extracts pages, styles, and design tokens,
   * stores them in the private KnowledgeStore, and updates the tracker.
   */
  async ingestFile(fileKey: string, store: KnowledgeStore): Promise<FigmaFileRecord> {
    const tracker = this.loadTracker();
    const record = tracker.files.find((f) => f.fileKey === fileKey) ?? {
      fileKey,
      name: fileKey,
      teamId: 'manual',
      teamName: 'Manual',
      projectId: 'manual',
      projectName: 'Manual',
      status: 'in_progress' as FigmaReviewStatus,
      updatedAt: new Date().toISOString(),
    };

    record.status = 'in_progress';
    try {
      const doc = await this.figmaFetch<{
        name: string;
        lastModified: string;
        document: { children?: Array<{ id: string; name: string; type: string; children?: unknown[] }> };
        styles?: Record<string, { name: string; styleType: string; description?: string }>;
      }>(`/files/${fileKey}?depth=2`);

      const pages = doc.document.children ?? [];
      const styles = Object.values(doc.styles ?? {});

      record.name = doc.name;
      record.lastModified = doc.lastModified;
      record.pagesCount = pages.length;
      record.extractedTokensCount = styles.length;
      record.status = 'knowledge_extracted';
      record.updatedAt = new Date().toISOString();

      store.upsert({
        id: `figma-file-${fileKey}`,
        domain: 'personal',
        category: 'figma_portfolio',
        title: `Figma File: ${doc.name}`,
        summary: `${pages.length} pages, ${styles.length} styles extracted from ${record.teamName}/${record.projectName}`,
        content: JSON.stringify(
          {
            fileKey,
            name: doc.name,
            lastModified: doc.lastModified,
            pages: pages.map((p) => ({ id: p.id, name: p.name, childCount: p.children?.length ?? 0 })),
            styles: styles.slice(0, 100),
          },
          null,
          2
        ),
        tags: ['figma', 'portfolio', record.teamName.toLowerCase(), ...styles.slice(0, 10).map((s) => s.styleType.toLowerCase())],
        source: { type: 'figma', ref: `https://www.figma.com/design/${fileKey}`, confidence: 'confirmed' },
      });
    } catch (err) {
      record.status = String(err).includes('403') ? 'access_restricted' : 'failed';
      record.notes = err instanceof Error ? err.message : String(err);
      record.updatedAt = new Date().toISOString();
    }

    const idx = tracker.files.findIndex((f) => f.fileKey === fileKey);
    if (idx >= 0) tracker.files[idx] = record;
    else tracker.files.push(record);
    this.saveTracker(tracker);
    return record;
  }
}
