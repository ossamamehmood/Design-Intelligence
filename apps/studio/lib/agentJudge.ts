/** How DI ranks free models for whole-page design, and what it checks in the words of a finished design. */

// Free models that design whole pages well, best first (DI's own agent runs); anything small goes last.
// Re-measured 2026-12-05: Particle 1 joins the top tier; Nemotron Ultra is good but takes over a minute, so it waits.
// 2026-12-06: Nemotron 3.5 Super VL is a vision model that won races on speed with plainer layouts than ERNIE or
// DeepSeek V4 in production, so it no longer starts every race.
import { briefEcho } from './contentMend';

const DESIGNERS = [/ernie-5\.5/i, /deepseek-v4/i, /particle-1/i, /nemotron-3\.5-super/i, /nemotron-3-ultra/i, /kimi-k2/i, /glm-(5|4\.6)/i, /qwen3\.[68]-27b/i, /openrouter\/free/i, /gpt-oss-120b/i, /openai-fast/i];
const SMALL = /\b(xs|mini|nano|lightning|tiny|small|flash-lite)\b|[^\d.](1|2|3|4|7|8|9|12|14|20|26|30)b\b/i;
// 2026-12-07: Nemotron 3.5 Bolt and Lightning answer fast but draw thin, half-empty canvases (vision critic 3 to 5 of 10
// on the bench), so they rank below unknown models and only win when nothing better answers.
const PLAIN = /nemotron-3\.5-(bolt|lightning)/i;
export const designRank = (model: string) => {
  const i = DESIGNERS.findIndex((r) => r.test(model));
  return i >= 0 ? i : SMALL.test(model) ? 100 : PLAIN.test(model) ? 80 : 50;
};

/**
 * What the structural score can't see: a design that misspells the brand the user named, or ships placeholder text
 * ("DATE | PLACE", "Your Company"), loses to one that doesn't.
 */
export function judgeWords(html: string, brief: string, brand: string | undefined): { penalty: number; issues: string[] } {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ');
  const issues: string[] = [];
  let penalty = 0;
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (brand && brand.length > 2 && new RegExp(esc(brand), 'i').test(brief) && !new RegExp(esc(brand).replace(/\s+/g, '\\s*'), 'i').test(text)) {
    penalty += 25;
    issues.push(`The brand name "${brand}" is missing or misspelled. Use it exactly.`);
  }
  if (/lorem ipsum|\b(date|time)\s*[|·]\s*(place|venue|location)\b|\byour (company|brand|logo|name here)\b|\bcompany name\b|\[[a-z ]{3,}\]|\bhashtag\b|\bplaceholder\b/i.test(text)) {
    penalty += 20;
    issues.push('Placeholder text left in the design. Write the real words from the brief.');
  }
  if (briefEcho(html, brief)) {
    penalty += 20;
    issues.push('A sentence of the brief is printed word for word. The brief describes the job; write the design\'s own copy instead.');
  }
  const echoed = toneEcho(text, brief);
  if (echoed) {
    penalty += 12;
    issues.push(`The brief's style words ("${echoed}") are printed as copy. They describe the look; write real copy instead.`);
  }
  return { penalty, issues };
}

/** Words a brief uses to describe the look, not the product. */
const TONE = new Set('clear moody warm playful energetic calm premium tactile loud graphic intelligent editorial minimal minimalist bold clean confident corporate elegant luxurious luxury fun friendly modern sleek edgy quirky vibrant cozy cosy professional serious retro futuristic risograph refined understated punchy gritty dreamy soft dark light airy organic earthy rustic polished techy trustworthy approachable sophisticated whimsical cheeky vintage brutalist feel vibe look little bit slightly very not but and a'.split(' '));
const FILLER = new Set(['feel', 'vibe', 'look', 'little', 'bit', 'slightly', 'very', 'not', 'but', 'and', 'a']);

/** A tone note from the brief ("Moody, warm, a little playful.") printed in the design, or undefined. */
export function toneEcho(text: string, brief: string): string | undefined {
  const norm = (x: string) => x.toLowerCase().replace(/[^a-z\s-]/g, ' ').replace(/\s+/g, ' ').trim();
  const page = ` ${norm(text)} `;
  for (const sentence of brief.split(/[.!?\n]+/)) {
    const words = norm(sentence).split(' ').filter(Boolean);
    const tone = words.filter((w) => TONE.has(w) && !FILLER.has(w));
    if (tone.length < 2 || words.some((w) => !TONE.has(w))) continue;
    const phrase = words.join(' ');
    if (page.includes(` ${phrase} `)) return sentence.trim();
  }
  return undefined;
}

