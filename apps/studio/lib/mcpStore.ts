/**
 * Designs made through the connector, kept so any AI app can show, open and change them without carrying the whole
 * page in the chat. Stored like a share link: encrypted with a fresh key that is only ever part of the id the app
 * gets back, so what sits in the store can't be read without it.
 */
import { links, newKey, open, seal, type SharedDesign } from './client/share';
import { isCipher, MAX_DESIGN_CHARS, SHARE_ID } from './share';
import { createShare, readShare, shareEnabled } from './shareStore';
import crypto from 'node:crypto';

const DESIGN_ID = /^([A-Za-z0-9]{12})\.([A-Za-z0-9_-]{43})$/;

export interface Saved {
  design_id: string;
  preview_url: string;
  edit_url: string;
}

/** The link parts of a saved design. The key sits after #, which browsers never send to a server. */
export function savedLinks(site: string, id: string, key: string): Saved {
  return { design_id: `${id}.${key}`, preview_url: links(site, id, key).live, edit_url: `${site}/studio?open=${id}#k=${key}` };
}

/** Null when there is nowhere to keep it or it is too large: the caller then sends the HTML itself. */
export async function saveDesign(site: string, d: Omit<SharedDesign, 'v'>, size: { width: number; height: number | null }): Promise<Saved | null> {
  if (!shareEnabled()) return null;
  try {
    const key = newKey();
    const cipher = await seal({ v: 1, ...d }, key);
    if (!isCipher(cipher, MAX_DESIGN_CHARS)) return null;
    const owner = crypto.randomBytes(18).toString('base64url');
    const m = await createShare({ width: size.width, height: size.height, comments: false }, cipher, owner);
    return m ? savedLinks(site, m.id, key) : null;
  } catch {
    return null;
  }
}

/** The design behind a design_id, a preview link or an edit link. */
export async function loadDesign(ref: string): Promise<SharedDesign | null> {
  const url = /\/(?:p|s)\/([A-Za-z0-9]{12})#k=([A-Za-z0-9_-]{43})|[?&]open=([A-Za-z0-9]{12})[^#]*#k=([A-Za-z0-9_-]{43})/.exec(ref);
  const m = url ? [ref, url[1] ?? url[3], url[2] ?? url[4]] : DESIGN_ID.exec(ref.trim());
  if (!m || !SHARE_ID.test(m[1])) return null;
  const got = await readShare(m[1]);
  if (!got) return null;
  try {
    return await open<SharedDesign>(got.design, m[2]);
  } catch {
    return null;
  }
}
