/**
 * Runs the skill builder on the server: gathers references (DI's library, then GitHub), scans them, drafts the skill on
 * free models, checks the draft, and gives it one fix pass when the checker or the scan finds problems. Used by
 * /api/skills/build and the hosted MCP tool build_skill.
 */
import { getLearning } from './learned';
import { modelBonus } from './engine/learning';
import { houseCandidates, type Task } from './freePool';
import { buildCandidates, type KeyConfig } from './providers';
import { raceContent } from './compose/race';
import { rankForDesign, recordRun } from './modelRank';
import { repairText } from './engine/skillRepair';
import { draftMessages, fixMessages, getText, lintSkill, loadRef, rawSkillUrl, readSkillReply, searchGitHub, searchLibrary, SKILL_SYSTEM, type SkillRef, type SkillReport } from './skillBuilder';

export interface BuildArgs {
  goal?: string; // what the skill should teach
  skill?: string; // a SKILL.md to improve
  url?: string; // a GitHub link to a skill to improve
  references?: string[]; // extra GitHub links to learn from
  github?: boolean; // search GitHub for references (default true)
  keys?: KeyConfig[];
  useFree?: boolean;
}

export interface BuildResult {
  skill: string;
  report: SkillReport;
  before?: SkillReport; // the skill that was improved, as it was
  refs: Array<Omit<SkillRef, 'text' | 'raw'> & { used: boolean }>;
  /** Unsafe lines DI rewrote or took out of the skill to improve, or of the draft. */
  repaired?: number;
  model: string;
  seconds: number;
}

export class BuildError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly report?: SkillReport
  ) {
    super(message);
  }
}

const MAX_SKILL = 60_000;

export async function runSkillBuild(args: BuildArgs, signal: AbortSignal, progress: (m: string) => void = () => {}): Promise<BuildResult> {
  const t0 = Date.now();
  const goal = (args.goal ?? '').trim().slice(0, 2000);
  let existing = typeof args.skill === 'string' ? args.skill.slice(0, MAX_SKILL) : '';
  let before: SkillReport | undefined;

  if (!existing && args.url) {
    const raw = rawSkillUrl(args.url);
    if (!raw) throw new BuildError('Give a GitHub link to a SKILL.md file, its folder, or its repository.');
    progress('Reading the skill');
    const text = await getText(raw, fetch, 10_000);
    if (!text) throw new BuildError("Couldn't fetch a SKILL.md from that link. Check it's public, or paste the file instead.", 404);
    existing = text.slice(0, MAX_SKILL);
  }
  let repaired = 0;
  if (existing) {
    before = lintSkill(existing);
    if (!before.safe) {
      // Keep the good parts: rewrite or take out the flagged lines, scan again, and only go on if it is clean.
      const fix = repairText('SKILL.md', existing);
      if (!fix.clean) throw new BuildError("DI's security scan flagged this skill and couldn't repair it, so no model will read it. Remove the flagged lines first.", 422, before);
      progress(`Repaired ${fix.repairs.length} unsafe line${fix.repairs.length === 1 ? '' : 's'} before reading the skill`);
      existing = fix.text;
      repaired += fix.repairs.length;
    }
  } else if (goal.length < 8) throw new BuildError('Say what the skill should teach, in a sentence or two.');

  // References: DI's own scanned library first, then GitHub, then any links the caller gave.
  progress("Searching DI's skill library");
  const topic = goal || `${before?.name ?? ''} ${before?.description ?? ''}`;
  const lib = searchLibrary(topic, 3);
  const gh = args.github === false ? [] : await (progress('Searching GitHub for open-source skills'), searchGitHub(topic, 2).catch(() => []));
  const given = (args.references ?? []).slice(0, 3).map((u) => rawSkillUrl(u)).filter((r): r is string => !!r).map((raw): SkillRef => ({ name: raw.split('/').slice(-2, -1)[0] || 'reference', description: '', source: 'github', url: raw, raw, license: 'your link' }));
  const picked = [...given, ...lib, ...gh].filter((r, i, a) => a.findIndex((x) => x.raw === r.raw) === i).slice(0, 5);
  progress(`Scanning ${picked.length} reference skill${picked.length === 1 ? '' : 's'} before any model reads them`);
  const refs = await Promise.all(picked.map((r) => loadRef(r, fetch, 4500)));

  // Draft on free models (or the caller's keys).
  const keys = Array.isArray(args.keys) ? args.keys : [];
  const hasOwnKeys = keys.some((k) => !k.disabled && (k.key || k.sealed || k.provider === 'custom'));
  if (!hasOwnKeys && args.useFree === false) throw new BuildError('Add an AI key in Settings, or turn on DI free models.');
  const messages = draftMessages({ goal, existing: existing || undefined, existingReport: before, refs });
  const { model: learned } = await getLearning();
  const bonus = (p: string, m: string) => modelBonus(learned, `${p}:${m}`, 'skill');
  const promptChars = SKILL_SYSTEM.length + messages[0].content.length;
  const task: Task = { kind: 'skill', mode: existing ? 'refine' : 'generate', promptChars, expectChars: 9000, budgetMs: 100_000, oneCall: true };
  const own = buildCandidates(keys, undefined, Date.now(), bonus);
  const house = args.useFree === false ? [] : rankForDesign(await houseCandidates(bonus, task, 0), 'skill', bonus);
  const candidates = [...own, ...house].filter((c) => !(c.provider.maxPrompt && promptChars > c.provider.maxPrompt));
  if (!candidates.length) throw new BuildError('No model is available right now. Try again in a minute.', 503);
  const sig = (c: { provider: { id: string }; model: string }) => `${c.provider.id}:${c.model}`;
  const hooks = {
    fail: (c: (typeof candidates)[number], err: { kind: string }, ms: number) => { if (err.kind !== 'auth') recordRun(sig(c), 'skill', { ok: false, ms }); },
    ok: (c: (typeof candidates)[number], _cov: number, ms: number) => recordRun(sig(c), 'skill', { ok: true, ms }),
  };
  const race = (msgs: typeof messages, deadlineMs: number) =>
    raceContent(candidates, 'skill', SKILL_SYSTEM, msgs, { signal, deadlineMs, parallel: 2, maxParallel: 3, widenMs: 15_000, maxTokens: 7000, good: 0.95, firstTokenMs: 30_000, read: readSkillReply }, hooks);

  progress('Writing the skill');
  const r = await race(messages, 75_000);
  let md = (r.raw as { md?: string } | null)?.md ?? '';
  if (!md) throw new BuildError(r.tried ? `Tried ${r.tried} model${r.tried > 1 ? 's' : ''} and none wrote a usable skill. Try again.` : 'The models are busy. Try again in a minute.', 503);
  let report = lintSkill(md);
  let winner = r.winner;

  // One fix pass when the checker or the scan found something, if there's time left.
  const left = 110_000 - (Date.now() - t0);
  if ((!report.safe || report.score < 85 || report.checks.some((c) => c.level === 'must' && !c.ok)) && left > 25_000) {
    progress('Fixing what the checker found');
    const f = await race(fixMessages(messages, md, report), left - 5000).catch(() => null);
    const fixed = (f?.raw as { md?: string } | null)?.md;
    if (fixed) {
      const fr = lintSkill(fixed);
      const better = (fr.safe && !report.safe) || (fr.safe === report.safe && fr.score >= report.score);
      if (better) {
        md = fixed;
        report = fr;
        winner = f!.winner ?? winner;
      }
    }
  }
  if (!report.safe) {
    const fix = repairText('SKILL.md', md);
    if (!fix.clean) throw new BuildError("The draft didn't pass DI's security scan and couldn't be repaired, so it was dropped. Try again.", 502, report);
    md = fix.text;
    report = lintSkill(md);
    repaired += fix.repairs.length;
  }

  return {
    skill: md,
    report,
    ...(before ? { before } : {}),
    refs: refs.map(({ text, raw: _raw, ...rest }) => ({ ...rest, used: !!text })),
    ...(repaired ? { repaired } : {}),
    model: winner ? (winner.keyId.startsWith('house:') ? `DI free · ${winner.model}` : winner.model) : 'DI',
    seconds: Math.round((Date.now() - t0) / 1000),
  };
}
