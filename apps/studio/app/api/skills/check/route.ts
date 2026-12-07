/**
 * POST /api/skills/check: check a SKILL.md (pasted, or a GitHub link) against the skill-authoring rules and DI's
 * security scan. No model is involved, so it is instant and has no daily limit.
 */
import { getText, lintSkill, rawSkillUrl } from '@/lib/skillBuilder';
import { limiter, overLimit } from '@/lib/rateLimit';

const perMinute = limiter(20, 60_000);

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const limited = overLimit(req, perMinute);
  if (limited) return limited;
  let body: { skill?: unknown; url?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  let md = typeof body.skill === 'string' ? body.skill : '';
  if (!md && typeof body.url === 'string') {
    const raw = rawSkillUrl(body.url);
    if (!raw) return Response.json({ error: 'Give a GitHub link to a SKILL.md file, its folder, or its repository.' }, { status: 400 });
    md = (await getText(raw, fetch, 10_000)) ?? '';
    if (!md) return Response.json({ error: "Couldn't fetch a SKILL.md from that link. Check it's public, or paste the file instead." }, { status: 404 });
  }
  if (!md.trim()) return Response.json({ error: 'Paste a SKILL.md or give a GitHub link to one.' }, { status: 400 });
  if (md.length > 200_000) return Response.json({ error: 'That file is over 200 KB. A skill should be far shorter.' }, { status: 413 });
  return Response.json(lintSkill(md));
}
