/**
 * The .di file: DI's own design file. One JSON document with the design, its version history and its direction, so it
 * can be saved, sent to someone and opened again in DI Studio on any machine. It never holds keys.
 */
import type { PlanInfo, Project, Version } from './store';

export const DI_EXT = '.di';
export const DI_MIME = 'application/vnd.di+json';
const FORMAT = 'di-design';
export const DI_MAX_BYTES = 12_000_000;

export interface DiDesign {
  title: string;
  kind: string;
  brief: string;
  concept: number;
  theme: Project['theme'];
  brandColor?: string;
  plan?: PlanInfo;
  versions: Array<Omit<Version, 'id' | 'did'>>;
}

export function toDiFile(p: Project, plan?: PlanInfo | null): string {
  const versions = p.versions.map(({ at, html, note, model, score, content }) => ({ at, html, note, model, score, content }));
  const design: DiDesign = { title: p.title, kind: p.kind, brief: p.brief, concept: p.concept, theme: p.theme, brandColor: p.brandColor, plan: plan ?? p.plan, versions };
  return JSON.stringify({ format: FORMAT, version: 1, app: 'DI Studio', savedAt: new Date().toISOString(), design });
}

const text = (v: unknown, max: number, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** A direction is only restored when it has everything the panel and the theme controls read. */
function planOf(v: unknown): PlanInfo | undefined {
  if (!obj(v) || !obj(v.concept) || typeof v.css !== 'string' || !Array.isArray(v.skills)) return undefined;
  const c = v.concept;
  const strings = (o: unknown) => obj(o) && Object.values(o).every((x) => typeof x === 'string');
  if (!strings(c.palette) || !strings(c.fonts) || typeof c.title !== 'string') return undefined;
  return v as unknown as PlanInfo;
}

/** Reads a .di file. The HTML inside only ever runs in DI's sandboxed preview, like any generated design. */
export function parseDiFile(raw: string): { design: DiDesign } | { error: string } {
  if (raw.length > DI_MAX_BYTES) return { error: 'That .di file is too large to open.' };
  let doc: unknown;
  try {
    doc = JSON.parse(raw);
  } catch {
    return { error: 'That is not a .di design file.' };
  }
  if (!obj(doc) || doc.format !== FORMAT || !obj(doc.design)) return { error: 'That is not a .di design file.' };
  if (doc.version !== 1) return { error: 'That .di file comes from a newer DI Studio. Reload the page and try again.' };
  const d = doc.design;
  const versions = (Array.isArray(d.versions) ? d.versions : [])
    .filter((v): v is Record<string, unknown> => obj(v) && typeof v.html === 'string' && v.html.includes('<'))
    .slice(-12)
    .map((v) => ({
      at: typeof v.at === 'number' ? v.at : Date.now(),
      html: v.html as string,
      note: text(v.note, 120, 'Design'),
      model: typeof v.model === 'string' ? v.model.slice(0, 120) : undefined,
      score: typeof v.score === 'number' ? v.score : undefined,
      content: obj(v.content) ? v.content : undefined,
    }));
  if (!versions.length) return { error: 'That .di file holds no design.' };
  return {
    design: {
      title: text(d.title, 80) || 'Design',
      kind: text(d.kind, 40, 'landing'),
      brief: text(d.brief, 8000),
      concept: typeof d.concept === 'number' && d.concept >= 0 && d.concept < 3 ? Math.floor(d.concept) : 0,
      theme: d.theme === 'light' || d.theme === 'dark' ? d.theme : 'auto',
      brandColor: typeof d.brandColor === 'string' && /^#[0-9a-f]{3,8}$/i.test(d.brandColor) ? d.brandColor : undefined,
      plan: planOf(d.plan),
      versions,
    },
  };
}
