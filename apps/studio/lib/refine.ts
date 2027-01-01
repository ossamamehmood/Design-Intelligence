/**
 * Refining edits the page the user already has. It never redesigns it: the model works as an editor, DI keeps the
 * page's own theme, and a reply that throws most of the page away is refused.
 */

export const EDITOR_SYSTEM = [
  'You are a precise design editor. The user already has a finished page and likes it. Make the change they ask for and nothing else.',
  '- Keep every section, sentence, image, class name and style that the request does not mention.',
  '- Never redesign, reorder, rename or restyle parts the user did not ask about. Never start the page again.',
  '- Colours, fonts and spacing come from the CSS variables the page already uses. The <!-- DI:TOKENS --> placeholder stands for them: keep it. To change a token, override the variable in the page CSS after it.',
  '- New parts must look like they were always there: reuse the existing classes, grid, type scale and spacing.',
  '- Add no offer, price, date, statistic, testimonial or contact detail that neither the page nor the user gave.',
].join('\n');

const TOKEN_BLOCK = /(?:<link rel="preconnect"[^>]*>)*<link rel="stylesheet" href="[^"]*">\s*<style id="di-tokens">[\s\S]*?<\/style>|<style id="di-tokens">[\s\S]*?<\/style>/;

/** The theme (fonts and tokens) the page has now. */
export const tokenBlockOf = (html: string): string | null => TOKEN_BLOCK.exec(html)?.[0] ?? null;

/** Puts the page's own theme back where the edited page has its placeholder (or a token block). */
export function keepTheme(edited: string, block: string): string {
  if (edited.includes('<!-- DI:TOKENS -->')) return edited.replace('<!-- DI:TOKENS -->', () => block);
  if (TOKEN_BLOCK.test(edited)) return edited.replace(TOKEN_BLOCK, () => block);
  return /<head[^>]*>/i.test(edited) ? edited.replace(/<head[^>]*>/i, (h) => `${h}${block}`) : `${block}${edited}`;
}

/** Requests that may fairly remove or replace much of the page. */
export const wantsRebuild = (instruction: string) =>
  /\b(redesign|rebuild|re-?do|start (?:over|again)|from scratch|completely|entire(?:ly)?|whole (?:page|design)|different (?:design|layout|direction)|new (?:design|layout|direction)|translate|rewrite|remove|delete|drop|shorten|shorter|simplify|minimal|strip)\b/i.test(instruction);

const words = (html: string) =>
  html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase()
    .match(/[\p{L}\p{N}]{3,}/gu) ?? [];

/** Share (0 to 1) of the original page's visible words still on the edited page. */
export function kept(before: string, after: string): number {
  const old = words(before);
  if (old.length < 12) return 1;
  const now = new Map<string, number>();
  for (const w of words(after)) now.set(w, (now.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of old) {
    const n = now.get(w) ?? 0;
    if (n > 0) {
      hit++;
      now.set(w, n - 1);
    }
  }
  return hit / old.length;
}

export const MIN_KEPT = 0.6;
