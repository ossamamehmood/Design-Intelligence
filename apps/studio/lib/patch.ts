/**
 * Patch edits for refining a design. Rewriting a whole page to change one heading is slow on free models and can
 * stop halfway, so a refine may answer with SEARCH/REPLACE blocks that DI applies to the page the model was shown.
 * A block whose SEARCH text is not found exactly is retried ignoring whitespace, then skipped.
 */

export const PATCH_RULES = [
  'HOW TO REPLY: for changes to a few parts of the page, reply with edit blocks only, no other text:',
  '<<<<<<< SEARCH',
  '(exact lines copied from the current HTML, enough to be unique)',
  '=======',
  '(the new lines)',
  '>>>>>>> REPLACE',
  'Use as many blocks as you need, each SEARCH copied character for character. Keep each SEARCH to 1 to 5 lines:',
  'never copy a whole section into SEARCH. To add something new, SEARCH one nearby line (like the opening tag of',
  'the next section) and REPLACE it with the new part followed by that same line. If the change rebuilds most of',
  'the page, reply with the complete updated HTML document instead.',
].join('\n');

const BLOCK = /<{5,9} ?SEARCH[^\n]*\n([\s\S]*?)\n?={5,9}[^\n]*\n([\s\S]*?)\n?>{5,9} ?REPLACE/g;

/** Whether a model reply is made of edit blocks (complete or still arriving). */
export const isPatchReply = (text: string) => /<{5,9} ?SEARCH/.test(text) && !/<!doctype html|<html[\s>]/i.test(text.slice(0, 400));

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Applies the reply's edit blocks to `base`. Null when the reply holds no complete block. */
export function applyPatches(base: string, reply: string): { html: string; applied: number; failed: number } | null {
  const blocks = [...reply.matchAll(BLOCK)].map((m) => ({ find: m[1], put: m[2] }));
  if (!blocks.length) return null;
  let html = base;
  let applied = 0;
  let failed = 0;
  for (const { find, put } of blocks) {
    if (!find.trim()) { failed++; continue; }
    const at = html.indexOf(find);
    if (at >= 0 && html.indexOf(find, at + 1) < 0) {
      html = html.slice(0, at) + put + html.slice(at + find.length);
      applied++;
      continue;
    }
    // Models often re-indent what they copy: match the same tokens with any whitespace between them.
    const loose = new RegExp(find.trim().split(/\s+/).map(esc).join('\\s+'), 'g');
    const hits = [...html.matchAll(loose)];
    if (hits.length === 1 && hits[0].index != null) {
      html = html.slice(0, hits[0].index) + put + html.slice(hits[0].index + hits[0][0].length);
      applied++;
    } else failed++;
  }
  return { html, applied, failed };
}
