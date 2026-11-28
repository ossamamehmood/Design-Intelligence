/**
 * Preference memory: turns explicit user feedback (ratings on produced work) into weights that
 * steer future concept selection. Stored only in the private data directory.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { DIConfig } from '../config.js';
import type { KnowledgeStore } from './store.js';
import type { PreferenceWeights } from '../design/direction/concepts.js';

interface FeedbackRecord {
  taskId: string;
  rating: number; // 1..5
  note?: string;
  archetypeId?: string;
  fontPairingId?: string;
  hue?: number;
  at: string;
}

interface PreferenceFile {
  weights: PreferenceWeights;
  feedback: FeedbackRecord[];
}

const empty = (): PreferenceFile => ({ weights: { archetypes: {}, fontPairings: {}, hues: [] }, feedback: [] });

function filePath(config: DIConfig): string {
  return path.join(config.privateDataDir, 'preference-weights.json');
}

export function loadPreferences(config: DIConfig): PreferenceFile {
  const p = filePath(config);
  if (!fs.existsSync(p)) return empty();
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8')) as PreferenceFile;
  } catch {
    return empty();
  }
}

/** Exponential moving average toward +1 (loved) / -1 (rejected) per decision. */
export function recordFeedback(
  config: DIConfig,
  store: KnowledgeStore | undefined,
  fb: { taskId: string; rating: number; note?: string; archetypeId?: string; fontPairingId?: string; hue?: number }
): { weights: PreferenceWeights; entryId?: string } {
  const prefs = loadPreferences(config);
  const rating = Math.min(5, Math.max(1, Math.round(fb.rating)));
  const signal = (rating - 3) / 2; // -1 .. +1
  const alpha = 0.35;
  const ema = (prev: number | undefined) => Number(((prev ?? 0) * (1 - alpha) + signal * alpha).toFixed(3));
  if (fb.archetypeId) prefs.weights.archetypes[fb.archetypeId] = ema(prefs.weights.archetypes[fb.archetypeId]);
  if (fb.fontPairingId) prefs.weights.fontPairings[fb.fontPairingId] = ema(prefs.weights.fontPairings[fb.fontPairingId]);
  if (typeof fb.hue === 'number') {
    const existing = prefs.weights.hues.find((h) => Math.abs(h.hue - fb.hue!) < 20);
    if (existing) existing.weight = ema(existing.weight);
    else prefs.weights.hues.push({ hue: Math.round(fb.hue), weight: Number((signal * alpha).toFixed(3)) });
  }
  prefs.feedback.push({ ...fb, rating, at: new Date().toISOString() });
  fs.writeFileSync(filePath(config), JSON.stringify(prefs, null, 2), 'utf8');

  let entryId: string | undefined;
  if (store) {
    const entry = store.upsert({
      id: `feedback-${fb.taskId}`,
      domain: 'personal',
      category: 'production_feedback',
      title: `Feedback on ${fb.taskId}: ${rating}/5`,
      summary: fb.note ?? `Rated ${rating}/5`,
      content: JSON.stringify({ ...fb, rating }, null, 2),
      tags: ['feedback', fb.archetypeId ?? 'unknown', `rating-${rating}`],
      source: { type: 'user_feedback', ref: fb.taskId, confidence: 'confirmed' },
    });
    entryId = entry.id;
  }
  return { weights: prefs.weights, entryId };
}
