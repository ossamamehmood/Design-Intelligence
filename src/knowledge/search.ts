import type { KnowledgeDomain, KnowledgeEntry, SearchResult } from '../types.js';
import type { KnowledgeStore } from './store.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'as', 'that', 'this',
  'it', 'its', 'into', 'how', 'use', 'using', 'when', 'where', 'what', 'which',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9#_-]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function termFreq(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const t of tokens) {
    map.set(t, (map.get(t) ?? 0) + 1);
  }
  return map;
}

/**
 * Selective TF-IDF + metadata-boosted retrieval over the dual-partition knowledge store.
 * Avoids loading entire portfolios or repos into context; returns only top-k relevant items.
 */
export function searchKnowledge(
  store: KnowledgeStore,
  query: string,
  options?: {
    domains?: KnowledgeDomain[];
    limit?: number;
    excludeClient?: boolean;
  }
): SearchResult[] {
  const limit = options?.limit ?? 8;
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  let entries = store.list({ domains: options?.domains });
  if (options?.excludeClient) {
    entries = entries.filter((e) => e.domain !== 'client');
  }
  if (entries.length === 0) return [];

  // Document frequency across corpus
  const docFreq = new Map<string, number>();
  const docTokensList: Array<{ entry: KnowledgeEntry; tokens: string[]; titleTokens: Set<string>; tagSet: Set<string> }> = [];

  for (const entry of entries) {
    const combined = `${entry.title} ${entry.title} ${entry.category} ${entry.tags.join(' ')} ${entry.summary} ${entry.content}`;
    const tokens = tokenize(combined);
    const unique = new Set(tokens);
    for (const u of unique) {
      docFreq.set(u, (docFreq.get(u) ?? 0) + 1);
    }
    docTokensList.push({
      entry,
      tokens,
      titleTokens: new Set(tokenize(entry.title)),
      tagSet: new Set(entry.tags.map((t) => t.toLowerCase())),
    });
  }

  const N = entries.length;
  const results: SearchResult[] = [];

  for (const doc of docTokensList) {
    const tf = termFreq(doc.tokens);
    const docLen = Math.max(doc.tokens.length, 1);
    let score = 0;
    const matchedTerms: string[] = [];

    for (const qt of new Set(queryTokens)) {
      const f = tf.get(qt) ?? 0;
      if (f > 0) {
        matchedTerms.push(qt);
        const idf = Math.log(1 + (N - (docFreq.get(qt) ?? 0) + 0.5) / ((docFreq.get(qt) ?? 0) + 0.5));
        const normTf = (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * (docLen / 120)));
        score += normTf * idf;
      }
      if (doc.titleTokens.has(qt)) score += 1.25;
      if (doc.tagSet.has(qt)) score += 1.0;
    }

    if (score > 0) {
      // Boost confirmed personal/previous project evidence slightly when relevant
      if (doc.entry.source.confidence === 'confirmed') score *= 1.1;
      results.push({
        entry: doc.entry,
        score: Number(score.toFixed(4)),
        matchedTerms,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
