'use client';
/** Client side of DI's collective learning loop (mirrors src/learning/collective.ts in the main package). */

export const TAGS: Array<{ id: string; label: string; good: boolean }> = [
  { id: 'great-type', label: 'Great type', good: true },
  { id: 'great-color', label: 'Great colour', good: true },
  { id: 'great-layout', label: 'Great layout', good: true },
  { id: 'great-motion', label: 'Great motion', good: true },
  { id: 'on-brand', label: 'On brand', good: true },
  { id: 'too-generic', label: 'Too generic', good: false },
  { id: 'weak-type', label: 'Weak type', good: false },
  { id: 'bad-color', label: 'Off colours', good: false },
  { id: 'cramped', label: 'Cramped', good: false },
  { id: 'too-empty', label: 'Too empty', good: false },
  { id: 'repetitive', label: 'Repetitive', good: false },
  { id: 'too-much-motion', label: 'Too much motion', good: false },
  { id: 'broken-mobile', label: 'Breaks on mobile', good: false },
  { id: 'low-contrast', label: 'Hard to read', good: false },
  { id: 'ignored-brief', label: 'Ignored my brief', good: false },
  { id: 'bad-copy', label: 'Generic copy', good: false },
];

export interface StudioFeedback {
  rating: number;
  job: string;
  archetype?: string;
  fontPairing?: string;
  hue?: number;
  skills?: string[];
  model?: string;
  qa?: number;
  tags?: string[];
  note?: string;
}

const REPO = 'ossamamehmood/Design-Intelligence';

export function feedbackEvent(f: StudioFeedback) {
  const note = f.note
    ?.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]')
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/\b(sk|gsk|xai|nvapi|hf|csk|fw|pplx)[-_][A-Za-z0-9_-]{8,}/g, '[key]')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[key]')
    .slice(0, 280);
  return {
    v: 1,
    ts: new Date().toISOString().slice(0, 10),
    source: 'studio',
    rating: f.rating,
    job: f.job,
    archetype: f.archetype,
    fontPairing: f.fontPairing,
    hue: f.hue,
    skills: f.skills?.slice(0, 12),
    model: f.model?.toLowerCase().replace(/[^a-z0-9._/-]/g, '-').slice(0, 79),
    qa: f.qa,
    tags: f.tags,
    ...(note ? { note } : {}),
  };
}

export function feedbackIssueUrl(f: StudioFeedback) {
  const ev = feedbackEvent(f);
  const body = ['Thanks for helping DI learn. This issue only contains the anonymous data below. Edit or delete anything before submitting.', '', '```di-feedback', JSON.stringify(ev), '```'].join('\n');
  const q = new URLSearchParams({ title: `[feedback] ${ev.rating}/5 ${ev.job}`, body, labels: 'di-feedback' });
  return `https://github.com/${REPO}/issues/new?${q.toString()}`;
}
