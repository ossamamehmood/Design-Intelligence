/**
 * The creative director: before the designer starts, a short brief ("pricing page for Tidewell") is thought through
 * the way a senior designer would: who it is for, the one idea the page is built around, the order of sections and
 * what each one shows, the headline angle and the details that make it feel finished. The designer then works from
 * that plan instead of guessing. A brief that is already detailed is left alone, and so is a refine.
 *
 * Facts stay the user's: the plan never adds prices, numbers, names or claims the brief does not give.
 */
import { streamChat } from './llm';
import type { Candidate } from './providers';

const PAGE_KINDS = new Set(['landing', 'app', 'dashboard', 'mobile', 'email', 'deck', 'system']);
/** Briefs longer than this already carry their own direction. */
const RICH_BRIEF = 600;

/** Pages tell a story across sections, which is where planning pays; a poster or post is one idea the designer sees whole. */
export const needsDirection = (brief: string, kind = 'landing') => PAGE_KINDS.has(kind) && brief.trim().length > 0 && brief.trim().length < RICH_BRIEF;


export function directorPrompt(kind: string, brief: string, ctx: { brand?: string; industry?: string; tone?: string; archetype?: string; mode?: string; grounded: boolean }): { system: string; user: string } {
  const page = PAGE_KINDS.has(kind);
  const system = [
    'You are the creative director at a top product design studio. A client gave a short brief. Before your designer starts, write the creative brief that turns it into work people remember.',
    'Think like the best designers do: who is this for and what do they need to feel or decide; the one big idea the design is built around; a signature moment that only this product could have (an interactive element, a product view built in HTML and CSS, a data visual, a striking type treatment), not a stock hero with a photo.',
    page
      ? 'Plan the page as a story: 6 to 10 sections in order. For each, one line: its job and exactly what it shows (real UI pieces, comparisons, steps, objections answered). Mix layouts: no two neighbouring sections in the same arrangement.'
      : 'Plan the composition: the focal point, the hierarchy from first to last glance, what fills the space and how type and image work together.',
    'Write two headline options in the brand\'s voice: specific, concrete, no clichés ("unlock", "elevate", "seamless", "revolutionize", "next level", "game changer").',
    'List four finishing details that make it feel crafted (micro-interactions, states, rhythm, texture, motion that respects reduced motion).',
    ctx.grounded
      ? 'Facts: use only what the brief states. Never add a price, number, statistic, customer, testimonial, date, award or contact detail it does not give. Where a page normally has one, plan the slot honestly (plan names with what each includes, "Talk to us" in place of a price).'
      : 'Facts: keep to what the brief states; where you need sample content, keep it plausible and modest.',
    `Do not choose colours or fonts: they are already set. Plain text, short lines, no preamble, no markdown headings, at most 230 words. Use exactly these labels, in order: AUDIENCE:, BIG IDEA:, SIGNATURE MOMENT:, ${page ? 'SECTIONS: (numbered lines)' : 'COMPOSITION:'}, HEADLINES:, DETAILS:.`,
  ].join('\n');
  const known = [ctx.brand && `Brand: ${ctx.brand}`, ctx.industry && `Industry: ${ctx.industry}`, ctx.tone && `Tone: ${ctx.tone}`, ctx.archetype && `Visual direction: ${ctx.archetype}`, ctx.mode && `Page: ${ctx.mode}`].filter(Boolean).join('\n');
  return { system, user: `Format: ${kind}\n${known}\n\nCLIENT BRIEF:\n${brief.trim()}` };
}

/** The plan text if it looks like a usable creative brief, else null. */
export function readDirection(text: string): string | null {
  const t = text.replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/^[\s\S]*?(?=AUDIENCE:)/i, '').replace(/```\w*/g, '').trim();
  if (t.length < 250 || !/AUDIENCE:/i.test(t) || !/BIG IDEA:/i.test(t)) return null;
  const lines = t.split('\n').filter((l) => l.trim()).length;
  if (lines < 6) return null;
  return t.slice(0, 2200);
}

/**
 * Ask a few fast models at once and keep the first good plan. Returns null when none answers in time, so the design
 * goes ahead from the plain brief: the director can only add, never hold a design up for long.
 */
export async function direct(candidates: Candidate[], prompt: { system: string; user: string }, opts: { signal?: AbortSignal; timeoutMs?: number; parallel?: number } = {}): Promise<{ text: string; model: string } | null> {
  const pool = candidates.slice(0, opts.parallel ?? 3);
  if (!pool.length) return null;
  const ctrl = new AbortController();
  const signal = AbortSignal.any([ctrl.signal, AbortSignal.timeout(opts.timeoutMs ?? 22_000), ...(opts.signal ? [opts.signal] : [])]);
  const one = async (c: Candidate) => {
    let text = '';
    for await (const d of streamChat(c, prompt.system, [{ role: 'user', content: prompt.user }], { signal, maxTokens: 900, temperature: 0.7, firstTokenMs: 12_000, stallMs: 8000, maxThinking: 2000 })) text += d;
    const plan = readDirection(text);
    if (!plan) throw new Error('no plan');
    return { text: plan, model: c.model };
  };
  try {
    return await Promise.any(pool.map(one));
  } catch {
    return null;
  } finally {
    ctrl.abort();
  }
}

/** The plan as the designer reads it, after the client's brief. */
export const directionBlock = (plan: string) =>
  `\n\nCREATIVE DIRECTION (from DI's creative director; build the design around it, and keep every fact to the client's brief):\n${plan}\n\nGo beyond this plan where it makes the work better. Never print these notes or the brief itself on the page.`;
