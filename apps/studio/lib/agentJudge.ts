/** How DI ranks free models for whole-page design, and what it checks in the words of a finished design. */

// Free models that design whole pages well, best first (DI's own agent runs); anything small goes last.
// Re-measured 2026-12-05: Particle 1 joins the top tier; Nemotron Ultra is good but takes over a minute, so it waits.
const DESIGNERS = [/ernie-5\.5/i, /nemotron-3\.5-super/i, /particle-1/i, /deepseek-v4/i, /nemotron-3-ultra/i, /kimi-k2/i, /glm-(5|4\.6)/i, /qwen3\.[68]-27b/i, /openrouter\/free/i, /gpt-oss-120b/i, /openai-fast/i];
const SMALL = /\b(xs|mini|nano|lightning|tiny|small|flash-lite)\b|[^\d.](1|2|3|4|7|8|9|12|14|20|26|30)b\b/i;
export const designRank = (model: string) => {
  const i = DESIGNERS.findIndex((r) => r.test(model));
  return i >= 0 ? i : SMALL.test(model) ? 100 : 50;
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
  return { penalty, issues };
}

