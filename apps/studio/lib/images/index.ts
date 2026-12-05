/**
 * DI's image sources, best first. Each is one file in ./sources; a source is used only when the site has its key.
 * To add a free image model: write ./sources/<name>.ts exporting an ImageSource, then add it to SOURCES.
 *
 * Order: real photos first (they never look generated), then generators by picture quality, then free Hugging Face
 * Spaces (with the site's token, then anonymously). When a source runs out
 * of free quota it is skipped for a while (Busy), so the next photo goes straight to the next source. Several keys
 * for one source (comma-separated) take turns, so each key's free allowance adds up.
 */
import { Busy, type ImageSource, type Photo, type PhotoAsk } from './types';
import { pexels } from './sources/pexels';
import { pollinations } from './sources/pollinations';
import { cloudflare } from './sources/cloudflare';
import { together } from './sources/together';
import { hfSpaces, hfSpacesOpen } from './sources/hfSpaces';

export * from './types';
export { parsePhotoUrl } from './parse';

export const SOURCES: ImageSource[] = [pexels, pollinations, cloudflare, together, hfSpaces, hfSpacesOpen];

type Env = Record<string, string | undefined>;
const values = (env: Env, spec: string) =>
  spec
    .split('|')
    .flatMap((name) => (env[name] ?? '').split(','))
    .map((v) => v.trim())
    .filter(Boolean);

/** Every credential set this source can use: one list per key, in turn. Empty when a needed variable is missing. */
export function credsFor(source: ImageSource, env: Env = process.env): string[][] {
  if (!source.env.length) return [[]]; // keyless
  const per = source.env.map((spec) => values(env, spec));
  if (per.some((v) => !v.length)) return [];
  const n = Math.max(...per.map((v) => v.length));
  return Array.from({ length: n }, (_, i) => per.map((v) => v[i % v.length]));
}

/** Sources this deployment can use right now (no keys in the answer). */
export function availableSources(env: Env = process.env) {
  return SOURCES.filter((s) => credsFor(s, env).length).map((s) => ({ id: s.id, name: s.name, kind: s.kind, keys: credsFor(s, env).length, coolingFor: Math.max(0, Math.round(((resting.get(s.id) ?? 0) - Date.now()) / 1000)) }));
}

const resting = new Map<string, number>(); // source id or source#key → until
let turn = 0;

/** The first source (in order) that returns a picture. Busy sources and keys rest; other failures just move on. */
export async function findPhoto(ask: PhotoAsk, env: Env = process.env, signal?: AbortSignal): Promise<Photo | null> {
  turn++;
  for (const source of SOURCES) {
    const sets = credsFor(source, env);
    if (!sets.length || (resting.get(source.id) ?? 0) > Date.now()) continue;
    let allBusy = true;
    for (let i = 0; i < sets.length; i++) {
      const creds = sets[(turn + i) % sets.length];
      const slot = `${source.id}#${(turn + i) % sets.length}`;
      if ((resting.get(slot) ?? 0) > Date.now()) continue;
      try {
        const photo = await source.run(ask, creds, signal);
        allBusy = false;
        if (photo) return photo;
        break; // a plain miss: another key won't find it either
      } catch (e) {
        if ((e as Error).name === 'AbortError' || signal?.aborted) return null;
        if (e instanceof Busy) {
          resting.set(slot, Date.now() + e.ms);
          continue;
        }
        allBusy = false;
        console.warn(`[di-photo] ${source.id}: ${(e as Error).message.slice(0, 160)}`);
        break;
      }
    }
    if (allBusy) resting.set(source.id, Date.now() + 60_000);
  }
  return null;
}

/** For tests: forget which sources are resting. */
export function resetSources() {
  resting.clear();
  turn = 0;
}
