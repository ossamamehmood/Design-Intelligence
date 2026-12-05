/**
 * Pictures that live inside a design as data URLs (background cut-outs, uploads) are kept out of model prompts:
 * each becomes a short `di-asset:N` token before a refine and goes back in after it. A model never has to copy
 * hundreds of kilobytes of base64 (it can't, and the request would be too large), and the picture survives the edit.
 */
const DATA_URL = /data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]{200,}/g;

export function stashAssets(html: string): { html: string; assets: string[] } {
  const assets: string[] = [];
  const out = html.replace(DATA_URL, (m) => {
    let i = assets.indexOf(m);
    if (i < 0) i = assets.push(m) - 1;
    return `di-asset:${i}`;
  });
  return { html: out, assets };
}

export function restoreAssets(html: string, assets: string[]): string {
  if (!assets.length) return html;
  return html.replace(/di-asset:(\d+)/g, (m, n: string) => assets[Number(n)] ?? m);
}
