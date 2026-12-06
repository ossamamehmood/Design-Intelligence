/**
 * Names for DI's skill library. Every skill in skill-library/ goes by a plain, descriptive DI name in a folder named
 * for what it does (interface, motion, brand, quality, engineering), never by the name of the project it was first
 * published in. The licence text each skill came with stays in its folder (LICENSE, NOTICE) because the MIT and
 * Apache-2.0 licences require it; provenance for security re-scans lives in SOURCE.json and skill-library/catalog.json.
 *
 * Used by scripts/vendor-skills.ts for new skills.
 */

export type LibraryCategory = 'ui_ux_hci' | 'motion_3d' | 'accessibility_qa' | 'graphic_brand' | 'frontend_engineering';

/** The folder each category lives in. */
export const COLLECTIONS: Record<LibraryCategory, string> = {
  ui_ux_hci: 'interface',
  motion_3d: 'motion',
  graphic_brand: 'brand',
  accessibility_qa: 'quality',
  frontend_engineering: 'engineering',
};


/** Words that name a project, company or person rather than describe the skill. Dropped from generated names. */
const SOURCE_WORDS = new Set(['claude', 'anthropic', 'stitch', 'uizze', 'genjutsu', 'jutsu', 'emil', 'kowalski', 'vercel', 'nexuio', 'omd', 'skill', 'skills']);
/** Owner-name words that are also ordinary words, so they stay in a name. */
const ORDINARY = new Set(['ai', 'code', 'to', 'x', 'io', 'team', 'model', 'py', 'files', 'lottie', 'labs', 'access', 'community', 'design', 'ui', 'ux', 'the', 'a', 'and', 'of', 'oil', 'motion', 'web', 'data']);
const STOP = new Set(['use', 'when', 'with', 'that', 'this', 'your', 'from', 'into', 'for', 'and', 'the', 'any', 'user', 'users', 'asks', 'skill', 'build', 'builds', 'make', 'makes', 'design', 'designs', 'about', 'more', 'than', 'each', 'every', 'what', 'which', 'their', 'them', 'also', 'like', 'only', 'over', 'under']);

const words = (s: string) =>
  s
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/** The words of an owner's name that identify them. */
export function ownerWords(owner: string): Set<string> {
  return new Set([...words(owner), owner.toLowerCase().replace(/[^a-z0-9]/g, '')].filter((w) => !ORDINARY.has(w) && w.length > 1));
}

/**
 * A DI name for a skill: a hand-picked one (`named`) when its id was a project or person's name, otherwise its id without the
 * owner's name, the publishing project's name or a leading number. Names are unique across the library: a clash takes
 * a word from the description, then a number.
 */
export function libraryName(spec: { id: string; owner: string; description?: string }, taken: Set<string>, named: Record<string, string> = {}): string {
  const owner = ownerWords(spec.owner);
  let base = named[spec.id];
  if (!base) {
    const kept = words(spec.id).filter((w) => !owner.has(w) && !SOURCE_WORDS.has(w));
    while (kept.length && /^\d+$/.test(kept[0])) kept.shift();
    base = kept.join('-') || 'design-skill';
  }
  base = base.slice(0, 60).replace(/-+$/, '');
  if (!taken.has(base)) return base;
  const extra = words(spec.description ?? '').filter((w) => w.length >= 4 && /^[a-z]+$/.test(w) && !STOP.has(w) && !owner.has(w) && !SOURCE_WORDS.has(w) && !base.split('-').includes(w));
  for (const w of extra.slice(0, 6)) {
    const n = `${base}-${w}`;
    if (!taken.has(n)) return n;
  }
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
}

/** "ui-craft-system" → "UI Craft System". */
export function titleOf(name: string): string {
  const UPPER = new Set(['ui', 'ux', 'ai', 'css', 'html', 'svg', 'seo', 'qa', 'kb', 'wcag', 'aria', 'cro', 'glsl', 'mjml', 'pptx', 'gsap', 'webgl', 'r3f', 'i18n', 'a11y', 'md', 'dna', 'kpi']);
  return name
    .split('-')
    .map((w) => (UPPER.has(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
