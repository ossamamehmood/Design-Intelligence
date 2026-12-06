'use client';
/**
 * Browser-only persistence. Keys never leave this device except inside a generation request to DI's
 * stateless API (which forwards them to the provider and forgets them).
 */
import type { KeyConfig } from '../providers';

const K = { keys: 'di.keys.v1', cooldown: 'di.cooldown.v1', projects: 'di.projects.v1', settings: 'di.settings.v1' };

function read<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

export const loadKeys = () => read<KeyConfig[]>(K.keys, []);
export const saveKeys = (keys: KeyConfig[]) => write(K.keys, keys);
export const loadCooldown = () => read<Record<string, number>>(K.cooldown, {});
export function coolDown(keyId: string, ms: number) {
  if (!ms) return;
  const c = loadCooldown();
  c[keyId] = Date.now() + ms;
  write(K.cooldown, c);
}

export interface Version {
  id: string;
  at: number;
  html: string;
  note: string;
  model?: string;
  score?: number;
  /** Composed designs keep their content JSON so refines can edit words, not markup. */
  content?: unknown;
  /** The server's id for this design, so the critic, exports and ratings are matched to it. */
  did?: string;
}
export interface Project {
  id: string;
  title: string;
  brief: string;
  kind: string;
  concept: number;
  brandColor?: string;
  theme: 'auto' | 'light' | 'dark';
  plan?: PlanInfo;
  versions: Version[];
  updatedAt: number;
}
export interface PlanInfo {
  brandName: string;
  kind: string;
  width: number;
  height: number | null;
  css: string;
  skills: string[];
  concept: { id: string; title: string; archetype: string; tagline: string; fonts: { display: string; body: string; url: string }; palette: Record<string, string>; mode: string; archetypeId: string; fontPairingId: string; accentHue: number };
  concepts: Array<{ id: string; title: string; archetype: string; accent: string; canvas: string; display: string }>;
  arm?: string | null;
}

export const loadProjects = () => read<Project[]>(K.projects, []).sort((a, b) => b.updatedAt - a.updatedAt);
export function saveProject(p: Project) {
  const all = loadProjects().filter((x) => x.id !== p.id);
  const trimmed = { ...p, versions: p.versions.slice(-12), updatedAt: Date.now() };
  let list = [trimmed, ...all].slice(0, 24);
  // Stay under the browser's storage quota: drop old versions of old projects first.
  while (JSON.stringify(list).length > 4_000_000 && list.length > 1) list = list.slice(0, -1);
  write(K.projects, list);
}
export const deleteProject = (id: string) => write(K.projects, loadProjects().filter((p) => p.id !== id));

export interface Settings {
  shareFeedback: boolean;
  useFree?: boolean;
  /** DI's visual critic: a screenshot of each new design goes to a free vision model for an honest critique. */
  critique?: boolean;
  autoCritic?: boolean; // apply the critic's fix automatically when it rates a design 6/10 or lower
  /** A short sound when a design is ready (on by default). */
  sound?: boolean;
}
/** shareFeedback = anonymous learning, on by default (no brief text, names or keys are ever sent). */
export const loadSettings = () => ({ shareFeedback: true, useFree: true, critique: true, ...read<Partial<Settings>>(K.settings, {}) }) as Settings;
export const saveSettings = (s: Settings) => write(K.settings, s);

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
