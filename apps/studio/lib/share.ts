/**
 * Share links and published pages. The browser encrypts the design (AES-GCM, 256-bit key) before it leaves, and the
 * key travels only in the link's #fragment, which browsers never send to a server. DI stores ciphertext alone, so a
 * shared design stays private to whoever holds the link, and deleting it really hides it.
 */
export const SHARE_ID = /^[A-Za-z0-9]{12}$/;
export const COMMENT_ID = /^[0-9]{13}-[a-f0-9]{8}$/;
export const MAX_DESIGN_CHARS = 1_200_000; // base64 of ~880 KB of ciphertext
export const MAX_COMMENT_CHARS = 4_000;
export const MAX_COMMENTS = 200;

/** What the server keeps in the clear: enough to size the preview and expire old shares, nothing about content. */
export interface ShareMeta {
  v: 1;
  id: string;
  at: number;
  width: number;
  height: number | null;
  /** sha256 of the owner key, so only the person who shared can delete it. */
  owner: string;
  comments: boolean;
}

export const isCipher = (s: unknown, max: number): s is string => typeof s === 'string' && s.length > 20 && s.length <= max && /^[A-Za-z0-9_-]+$/.test(s);
