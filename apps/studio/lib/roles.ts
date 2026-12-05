/**
 * Who does what. DI gives each job to the free models that suit it:
 *
 *   design   writing whole pages (posts, stories, posters, landing pages): lib/freePool ranks every free text model
 *            per format by measured quality, speed and whether it can finish in time
 *   refine   editing an existing design: the same pool, judged on context size and speed
 *   vision   the visual critic and reading reference images: lib/vision
 *   photo    pictures inside designs: lib/images (real photos first, then generators)
 *
 * roleMap() is what /api/free?roles=1 returns: the models on each job right now, best first, and the free tiers this
 * site could still switch on (with where to get each key). It never contains a key.
 */
import { expectedChars, houseCandidates, houseKeys, type Task } from './freePool';
import { PROVIDERS } from './providers';
import { visionCandidates } from './vision';
import { availableSources, SOURCES } from './images';
import { spaces } from './images/sources/hfSpaces';

const task = (kind: string, mode: 'generate' | 'refine' = 'generate'): Task => ({ kind, mode, promptChars: 9000, expectChars: expectedChars(kind, mode, mode === 'refine' ? 20000 : 0), budgetMs: 285_000 });
const top = async (t: Task, n = 6) => (await houseCandidates(() => 0, t)).slice(0, n).map((c) => `${c.provider.id}:${c.model}`);

export async function roleMap() {
  const have = new Set(houseKeys().map((h) => h.provider.id));
  const [social, landing, refine, vision] = await Promise.all([top(task('social')), top(task('landing')), top(task('landing', 'refine')), visionCandidates()]);
  const photo = availableSources();
  return {
    design: { social, landing },
    refine,
    vision: vision.map((v) => `${v.provider}:${v.model}`),
    photo: [
      ...photo.map((p) => ({ id: p.id, name: p.name, keys: p.keys, coolingFor: p.coolingFor })),
      { id: 'browser-spaces', name: "The same Spaces from the visitor's browser, on their own free GPU allowance", keys: 0, coolingFor: 0 },
      { id: 'pollinations-open', name: 'Pollinations without a key (watermarked, last resort)', keys: 0, coolingFor: 0 },
    ],
    // Free Hugging Face Spaces that paint photos, best first (add more with DI_IMAGE_SPACES).
    spaces: spaces().map((s) => s.id),
    // Free tiers this site hasn't switched on yet: add the variable in Vercel and they join on the next deploy.
    unlock: [
      ...SOURCES.filter((s) => !photo.some((p) => p.id === s.id)).map((s) => ({ role: 'photo', name: s.name, env: s.env.map((e) => e.split('|')[0]), free: s.free, keyUrl: s.keyUrl })),
      ...PROVIDERS.filter((p) => p.env?.length && p.free && !have.has(p.id)).map((p) => ({ role: 'design, vision', name: p.name, env: [p.env![0]], free: p.free!, keyUrl: p.keyUrl })),
    ],
  };
}
