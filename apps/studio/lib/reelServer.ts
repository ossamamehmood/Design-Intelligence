/**
 * The server side of reels: the storyboard (a free model writes it, DI's critic checks and fixes it) and the
 * soundtrack pieces (voice and music from free Hugging Face Spaces, through the site's HF_TOKEN first).
 * Shared by /api/reel, /api/reel/audio and the MCP plan_reel tool.
 */
import { callSpace, fetchSpaceFile, firstFileUrl, SpaceBusy, type Param, type Space } from './images/gradio';
import { houseCandidates, type Task } from './freePool';
import { raceContent } from './compose/race';
import { rankForDesign } from './modelRank';
import { checkReel, fallbackReel, fixReel, isCliche, parseReel, reelPrompt, REEL_SYSTEM, type DesignFacts, type ReelAspect, type ReelIssue, type ReelPlan } from './reel';

export interface ReelResult {
  plan: ReelPlan;
  /** The critic on the model's own storyboard, then on DI's fixed one. */
  before: { score: number; issues: ReelIssue[] };
  after: { score: number; issues: ReelIssue[] };
  model: string;
}

/** A storyboard for the design; DI's own when every free model is busy, so this never fails. */
export async function planReel(facts: DesignFacts, brief: string, aspect: ReelAspect, seconds: number, voice: boolean, signal: AbortSignal): Promise<ReelResult> {
  const prompt = reelPrompt(facts, brief, seconds, voice);
  let plan: ReelPlan | null = null;
  let model = 'DI storyboard';
  try {
    const task: Task = { kind: 'motion', mode: 'refine', promptChars: REEL_SYSTEM.length + prompt.length, expectChars: 2500, budgetMs: 50_000, oneCall: true };
    const candidates = rankForDesign(await houseCandidates(() => 0, task, 0), 'motion', () => 0);
    if (candidates.length) {
      const read = (text: string) => {
        const p = parseReel(text, facts, aspect);
        // A storyboard full of stock phrases counts as weaker, so the race waits a little for a cleaner one.
        const stock = p ? p.scenes.filter((s) => isCliche(`${s.head} ${s.sub} ${s.voice}`)).length : 0;
        return { raw: p ? (p as unknown as Record<string, unknown>) : null, cov: p ? Math.max(0.5, 1 - stock * 0.12) : 0 };
      };
      const r = await raceContent(candidates, 'motion', REEL_SYSTEM, [{ role: 'user', content: prompt }], { signal, deadlineMs: 50_000, parallel: 2, maxParallel: 3, widenMs: 10_000, maxTokens: 1800, good: 0.5, full: 1, graceMs: 9000, firstTokenMs: 20_000, read });
      if (r.raw) {
        plan = r.raw as unknown as ReelPlan;
        if (r.winner) model = `${r.winner.provider.id}:${r.winner.model}`;
      }
    }
  } catch {
    /* DI writes it below */
  }
  if (!plan) plan = fallbackReel(facts, aspect, voice);
  if (!voice) plan = { ...plan, scenes: plan.scenes.map((s) => ({ ...s, voice: '' })) };
  const before = checkReel(plan);
  const fixed = fixReel(plan);
  const after = checkReel(fixed);
  return { plan: fixed, before: { score: before.score, issues: before.issues }, after: { score: after.score, issues: after.issues }, model };
}

// ---------- voice and music ----------

/** Text to speech, best first. Chatterbox is MIT licensed and speaks in a clear, natural voice. */
export const VOICE_SPACES: Space[] = [{ id: 'ResembleAI/Chatterbox', api: 'generate_tts_audio' }];
/**
 * Music, best first. ACE-Step is Apache-2.0 (its music may be used commercially). MusicGen is left out on purpose:
 * its weights are for non-commercial use only, and reels are mostly made to promote something.
 */
export const MUSIC_SPACES: Space[] = [{ id: 'ACE-Music/ACE-Step', api: '__call__' }];

const fromEnv = (name: string, fallback: Space[]): Space[] => {
  const v = process.env[name];
  return v ? v.split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    const [id, api] = s.split('#');
    return { id, api };
  }) : fallback;
};

export type AudioAsk = { text: string; seconds: number; seed: number };

/** Fills a voice or music Space's inputs by what each one is called; anything unknown keeps its default. */
export function audioInputs(params: Param[], ask: AudioAsk): unknown[] {
  return params.map((p) => {
    const name = `${p.parameter_name ?? ''} ${p.label ?? ''}`.toLowerCase();
    const def = p.parameter_default;
    const isText = p.type?.type === 'string' && !p.type.enum;
    if (/duration|length|seconds/.test(name) && !/interval|decay/.test(name)) return Math.round(ask.seconds);
    if (/lyric/.test(name)) return '[instrumental]';
    if (/seed/.test(name)) return isText ? String(ask.seed) : ask.seed;
    if (/audio|wav|melody|reference|ref_|upload|lora/.test(name)) return def ?? null; // a voice or style sample: the Space's own
    if (/text|prompt|tags|caption|description/.test(name) && (isText || def == null || typeof def === 'string')) return ask.text;
    if (/step/.test(name) && typeof def === 'number' && def > 30) return 30;
    if (/vad|enable/.test(name) && typeof def === 'boolean') return false;
    return def ?? null;
  });
}

export interface AudioResult {
  bytes: ArrayBuffer;
  type: string;
  source: string;
}

/**
 * One voice line or one music bed from the free Spaces: with the site's token first, then anonymously.
 * Null when every Space is busy or out of free GPU time; `trace` says why.
 */
export async function makeAudio(kind: 'voice' | 'music', ask: AudioAsk, signal: AbortSignal, trace: string[] = []): Promise<AudioResult | null> {
  const token = process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || undefined;
  const tries = token ? [token, undefined] : [undefined];
  const spaces = kind === 'voice' ? fromEnv('DI_VOICE_SPACES', VOICE_SPACES) : fromEnv('DI_MUSIC_SPACES', MUSIC_SPACES);
  const note = (m: string) => trace.push(m.slice(0, 200));
  for (const space of spaces) {
    for (const t of tries) {
      try {
        const out = await callSpace(space, (params) => audioInputs(params, ask), { token: t, signal, trace: note });
        const file = out ? firstFileUrl(out) : undefined;
        // No file: often the token's free GPU time is spent for the day ("error, data: null"), so the next try
        // goes anonymously, on the server's own allowance.
        if (!file) {
          note(`${space.id}${t ? ' (token)' : ''}: no audio file`);
          continue;
        }
        const r = await fetchSpaceFile(space, file, { token: t, signal }, /^audio\/|octet-stream/);
        if (!r) {
          note(`${space.id}: the audio file could not be fetched`);
          continue;
        }
        return { bytes: await r.arrayBuffer(), type: r.headers.get('content-type') ?? 'audio/wav', source: space.id.split('/')[1] };
      } catch (e) {
        note(`${space.id}: ${(e as Error).message}`);
        if (!(e instanceof SpaceBusy)) break;
      }
    }
  }
  return null;
}
