/**
 * The latest free-model measurements, for pages that show them (the landing numbers, /status). The "DI measure free
 * models" workflow writes them to the `di-learning` branch twice a day; this reads that copy, cached for an hour, so
 * the numbers move without a deploy. Falls back to the copy bundled at build time.
 */
import bundled from './free-models.json';
import type { Catalog } from './freePool';

const REPO = process.env.DI_LEARN_REPO ?? 'ossamamehmood/Design-Intelligence';
const BRANCH = process.env.DI_LEARN_BRANCH ?? 'di-learning';

export async function liveCatalog(): Promise<Catalog> {
  const local = bundled as Catalog;
  if (process.env.DI_LEARNING === 'off') return local;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${BRANCH}/data/public/free-models.json`, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(2500) } as RequestInit);
    if (!res.ok) return local;
    const c = (await res.json()) as Catalog;
    return c?.models && typeof c.models === 'object' && (c.updatedAt ?? '') >= (local.updatedAt ?? '') ? c : local;
  } catch {
    return local;
  }
}

export const workingCount = (c: Catalog) => Object.values(c.models).filter((m) => m.ok).length;
