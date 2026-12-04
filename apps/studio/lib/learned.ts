/**
 * The live learned model and prompt strategies for DI Studio. Read from the repo's `di-learning` branch (written
 * every 2 hours by the DI evolve workflow) and cached for 10 minutes, so improvements go live without a deploy.
 * Falls back to the copy bundled at build time. The same branch carries the latest free-model measurements
 * (data/public/free-models.json, written daily by the "DI measure free models" workflow), which rank the free pool.
 */
import brain from './brain.json';
import type { LearnedModel, Strategy } from './engine/learning';
import { validStrategyText } from './engine/learning';
import { useCatalog, type Catalog } from './freePool';

const REPO = process.env.DI_LEARN_REPO ?? 'ossamamehmood/Design-Intelligence';
const BRANCH = process.env.DI_LEARN_BRANCH ?? 'di-learning';
const raw = (p: string) => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${p}`;

let memo: { at: number; model: LearnedModel | null; strategies: Strategy[] } | null = null;

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(2500) } as RequestInit);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function getLearning(): Promise<{ model: LearnedModel | null; strategies: Strategy[] }> {
  if (memo && Date.now() - memo.at < 600_000) return memo;
  const bundledModel = (brain as unknown as { learned: LearnedModel | null }).learned;
  const bundledStrategies = (brain as unknown as { strategies: Strategy[] }).strategies;
  const [m, s, c] =
    process.env.DI_LEARNING === 'off'
      ? [null, null, null]
      : await Promise.all([fetchJson<LearnedModel>(raw('data/public/learned.json')), fetchJson<{ strategies: Strategy[] }>(raw('data/public/strategies.json')), fetchJson<Catalog>(raw('data/public/free-models.json'))]);
  useCatalog(c);
  const model = m?.version === 1 && (!bundledModel || m.updatedAt >= bundledModel.updatedAt) ? m : bundledModel;
  const strategies = (s?.strategies?.length ? s.strategies : bundledStrategies).filter((x) => x?.id && validStrategyText(x.text));
  memo = { at: Date.now(), model, strategies };
  return memo;
}
