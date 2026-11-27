import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { DIConfig } from '../config.js';
import type { KnowledgeDomain, KnowledgeEntry } from '../types.js';

const PUBLIC_DOMAINS = new Set<KnowledgeDomain>(['global', 'technical']);

function createSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS knowledge_entries (
      id TEXT PRIMARY KEY,
      domain TEXT NOT NULL,
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      content TEXT NOT NULL,
      tags TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_ref TEXT NOT NULL,
      source_confidence TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_knowledge_domain ON knowledge_entries(domain);
    CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge_entries(category);

    CREATE TABLE IF NOT EXISTS knowledge_history (
      history_id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      content TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS knowledge_edges (
      source_id TEXT NOT NULL,
      relation TEXT NOT NULL,
      target_id TEXT NOT NULL,
      weight REAL NOT NULL DEFAULT 1.0,
      PRIMARY KEY (source_id, relation, target_id)
    );
    CREATE INDEX IF NOT EXISTS idx_edges_source ON knowledge_edges(source_id);
    CREATE INDEX IF NOT EXISTS idx_edges_target ON knowledge_edges(target_id);
  `);
}

interface RawRow {
  id: string;
  domain: KnowledgeDomain;
  category: string;
  title: string;
  summary: string;
  content: string;
  tags: string;
  source_type: KnowledgeEntry['source']['type'];
  source_ref: string;
  source_confidence: KnowledgeEntry['source']['confidence'];
  version: number;
  created_at: string;
  updated_at: string;
}

function rowToEntry(row: RawRow): KnowledgeEntry {
  return {
    id: row.id,
    domain: row.domain,
    category: row.category,
    title: row.title,
    summary: row.summary,
    content: row.content,
    tags: JSON.parse(row.tags) as string[],
    source: {
      type: row.source_type,
      ref: row.source_ref,
      confidence: row.source_confidence,
    },
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Dual-partition SQLite Knowledge Store.
 * Keeps `global` and `technical` knowledge in `data/public/knowledge.sqlite`
 * and `personal`, `previous_projects`, `client`, `project_specific`, `experimental`
 * in `data/private/knowledge.sqlite` (gitignored).
 */
export class KnowledgeStore {
  private publicDb: DatabaseSync;
  private privateDb: DatabaseSync;

  constructor(config: DIConfig) {
    this.publicDb = new DatabaseSync(path.join(config.publicDataDir, 'knowledge.sqlite'));
    this.privateDb = new DatabaseSync(path.join(config.privateDataDir, 'knowledge.sqlite'));
    createSchema(this.publicDb);
    createSchema(this.privateDb);
  }

  private dbFor(domain: KnowledgeDomain): DatabaseSync {
    return PUBLIC_DOMAINS.has(domain) ? this.publicDb : this.privateDb;
  }

  upsert(entry: Omit<KnowledgeEntry, 'version' | 'createdAt' | 'updatedAt'> & { version?: number }): KnowledgeEntry {
    const db = this.dbFor(entry.domain);
    const now = new Date().toISOString();
    const existing = db
      .prepare('SELECT * FROM knowledge_entries WHERE id = ?')
      .get(entry.id) as RawRow | undefined;

    if (existing) {
      // Preserve previous version in history before updating
      db.prepare(
        'INSERT INTO knowledge_history (entry_id, version, content, updated_at) VALUES (?, ?, ?, ?)'
      ).run(existing.id, existing.version, existing.content, existing.updated_at);

      const nextVersion = existing.version + 1;
      db.prepare(`
        UPDATE knowledge_entries
        SET domain = ?, category = ?, title = ?, summary = ?, content = ?, tags = ?,
            source_type = ?, source_ref = ?, source_confidence = ?, version = ?, updated_at = ?
        WHERE id = ?
      `).run(
        entry.domain,
        entry.category,
        entry.title,
        entry.summary,
        entry.content,
        JSON.stringify(entry.tags),
        entry.source.type,
        entry.source.ref,
        entry.source.confidence,
        nextVersion,
        now,
        entry.id
      );

      return this.getById(entry.id)!;
    }

    db.prepare(`
      INSERT INTO knowledge_entries
      (id, domain, category, title, summary, content, tags, source_type, source_ref, source_confidence, version, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      entry.id,
      entry.domain,
      entry.category,
      entry.title,
      entry.summary,
      entry.content,
      JSON.stringify(entry.tags),
      entry.source.type,
      entry.source.ref,
      entry.source.confidence,
      entry.version ?? 1,
      now,
      now
    );

    return this.getById(entry.id)!;
  }

  getById(id: string): KnowledgeEntry | undefined {
    const pub = this.publicDb.prepare('SELECT * FROM knowledge_entries WHERE id = ?').get(id) as RawRow | undefined;
    if (pub) return rowToEntry(pub);
    const priv = this.privateDb.prepare('SELECT * FROM knowledge_entries WHERE id = ?').get(id) as RawRow | undefined;
    return priv ? rowToEntry(priv) : undefined;
  }

  list(options?: { domains?: KnowledgeDomain[]; category?: string }): KnowledgeEntry[] {
    const results: KnowledgeEntry[] = [];
    const targetDbs: DatabaseSync[] = [];
    if (!options?.domains || options.domains.some((d) => PUBLIC_DOMAINS.has(d))) {
      targetDbs.push(this.publicDb);
    }
    if (!options?.domains || options.domains.some((d) => !PUBLIC_DOMAINS.has(d))) {
      targetDbs.push(this.privateDb);
    }

    for (const db of targetDbs) {
      const rows = db.prepare('SELECT * FROM knowledge_entries ORDER BY updated_at DESC').all() as unknown as RawRow[];
      for (const row of rows) {
        if (options?.domains && !options.domains.includes(row.domain)) continue;
        if (options?.category && row.category !== options.category) continue;
        results.push(rowToEntry(row));
      }
    }
    return results;
  }

  stats(): Record<KnowledgeDomain, number> {
    const counts: Record<KnowledgeDomain, number> = {
      personal: 0,
      previous_projects: 0,
      global: 0,
      technical: 0,
      client: 0,
      project_specific: 0,
      experimental: 0,
    };
    for (const entry of this.list()) {
      counts[entry.domain] = (counts[entry.domain] || 0) + 1;
    }
    return counts;
  }

  addEdge(sourceId: string, relation: string, targetId: string, weight = 1.0): void {
    this.publicDb
      .prepare('INSERT OR REPLACE INTO knowledge_edges (source_id, relation, target_id, weight) VALUES (?, ?, ?, ?)')
      .run(sourceId, relation, targetId, weight);
  }

  getNeighbors(nodeId: string): Array<{ sourceId: string; relation: string; targetId: string; weight: number }> {
    return this.publicDb
      .prepare('SELECT source_id as sourceId, relation, target_id as targetId, weight FROM knowledge_edges WHERE source_id = ? OR target_id = ?')
      .all(nodeId, nodeId) as Array<{ sourceId: string; relation: string; targetId: string; weight: number }>;
  }

  edgeCount(): number {
    const row = this.publicDb.prepare('SELECT COUNT(*) as cnt FROM knowledge_edges').get() as { cnt: number };
    return row.cnt;
  }

  close(): void {
    this.publicDb.close();
    this.privateDb.close();
  }
}
